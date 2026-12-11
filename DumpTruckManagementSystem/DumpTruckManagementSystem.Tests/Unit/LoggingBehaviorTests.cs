using DumpTruckManagementSystem.Application.Behaviors;
using DumpTruckManagementSystem.Shared.Exceptions;
using MediatR;
using Microsoft.Extensions.Logging;
using Xunit;

namespace DumpTruckManagementSystem.Tests.Unit
{
    public class LoggingBehaviorTests
    {
        public record SampleCommand(string Password) : IRequest<int>;

        private sealed class CapturingLogger<T> : ILogger<T>
        {
            public List<(LogLevel Level, string Message, Exception? Exception)> Entries { get; } = new();

            public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
            public bool IsEnabled(LogLevel logLevel) => true;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
                => Entries.Add((logLevel, formatter(state, exception), exception));
        }

        private static (LoggingBehavior<SampleCommand, int> Behavior, CapturingLogger<LoggingBehavior<SampleCommand, int>> Logger) Create()
        {
            var logger = new CapturingLogger<LoggingBehavior<SampleCommand, int>>();
            return (new LoggingBehavior<SampleCommand, int>(logger), logger);
        }

        [Fact]
        public async Task Success_IsLoggedAsInformation_AndReturnsResponse()
        {
            var (behavior, logger) = Create();

            var result = await behavior.Handle(new SampleCommand("secret"), _ => Task.FromResult(42), CancellationToken.None);

            Assert.Equal(42, result);
            Assert.Contains(logger.Entries, e => e.Level == LogLevel.Information && e.Message.Contains("Handled SampleCommand"));
        }

        [Fact]
        public async Task RequestBody_IsNeverLogged()
        {
            var (behavior, logger) = Create();

            await behavior.Handle(new SampleCommand("secret-password"), _ => Task.FromResult(1), CancellationToken.None);

            Assert.DoesNotContain(logger.Entries, e => e.Message.Contains("secret-password"));
        }

        [Fact]
        public async Task BusinessRuleException_IsWarning_AndRethrown()
        {
            var (behavior, logger) = Create();

            await Assert.ThrowsAsync<BusinessRuleException>(() =>
                behavior.Handle(new SampleCommand("x"), _ => throw new BusinessRuleException("رقم القلاب مستخدم"), CancellationToken.None));

            var entry = Assert.Single(logger.Entries, e => e.Level >= LogLevel.Information);
            Assert.Equal(LogLevel.Warning, entry.Level);
            Assert.Contains("رقم القلاب مستخدم", entry.Message);
        }

        [Fact]
        public async Task NotFoundException_IsWarning_AndRethrown()
        {
            var (behavior, logger) = Create();

            await Assert.ThrowsAsync<NotFoundException>(() =>
                behavior.Handle(new SampleCommand("x"), _ => throw new NotFoundException("غير موجود"), CancellationToken.None));

            Assert.Contains(logger.Entries, e => e.Level == LogLevel.Warning);
            Assert.DoesNotContain(logger.Entries, e => e.Level == LogLevel.Error);
        }

        [Fact]
        public async Task UnexpectedException_IsErrorWithException_AndRethrown()
        {
            var (behavior, logger) = Create();
            var boom = new InvalidOperationException("db down");

            var thrown = await Assert.ThrowsAsync<InvalidOperationException>(() =>
                behavior.Handle(new SampleCommand("x"), _ => throw boom, CancellationToken.None));

            Assert.Same(boom, thrown);
            var entry = Assert.Single(logger.Entries, e => e.Level == LogLevel.Error);
            Assert.Same(boom, entry.Exception);
        }
    }
}
