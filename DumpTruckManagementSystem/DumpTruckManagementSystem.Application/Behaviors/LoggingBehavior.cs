using System.Diagnostics;
using DumpTruckManagementSystem.Shared.Exceptions;
using MediatR;
using Microsoft.Extensions.Logging;

namespace DumpTruckManagementSystem.Application.Behaviors
{
    /// <summary>
    /// Logs every MediatR request (command/query): name, duration and outcome.
    /// Only the request type name is logged, never its body, so passwords and
    /// other sensitive fields are not written to the logs.
    ///
    /// Levels:
    ///  - Information: completed successfully
    ///  - Warning:     expected failures (business rule, not found, forbidden) or slow requests
    ///  - Error:       unexpected exceptions (with stack trace)
    /// </summary>
    public class LoggingBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
        where TRequest : notnull
    {
        /// <summary>Requests slower than this are logged as warnings.</summary>
        public const int SlowRequestMs = 1000;

        private readonly ILogger<LoggingBehavior<TRequest, TResponse>> _logger;

        public LoggingBehavior(ILogger<LoggingBehavior<TRequest, TResponse>> logger)
        {
            _logger = logger;
        }

        public async Task<TResponse> Handle(TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken cancellationToken)
        {
            var requestName = typeof(TRequest).Name;
            var stopwatch = Stopwatch.StartNew();

            _logger.LogDebug("Handling {RequestName}", requestName);

            try
            {
                var response = await next();
                stopwatch.Stop();

                if (stopwatch.ElapsedMilliseconds > SlowRequestMs)
                    _logger.LogWarning("Slow request {RequestName} took {ElapsedMs} ms", requestName, stopwatch.ElapsedMilliseconds);
                else
                    _logger.LogInformation("Handled {RequestName} in {ElapsedMs} ms", requestName, stopwatch.ElapsedMilliseconds);

                return response;
            }
            catch (BusinessRuleException ex)
            {
                _logger.LogWarning("Business rule rejected {RequestName} after {ElapsedMs} ms: {Reason}", requestName, stopwatch.ElapsedMilliseconds, ex.Message);
                throw;
            }
            catch (NotFoundException ex)
            {
                _logger.LogWarning("Not found in {RequestName} after {ElapsedMs} ms: {Reason}", requestName, stopwatch.ElapsedMilliseconds, ex.Message);
                throw;
            }
            catch (ForbiddenAccessException ex)
            {
                _logger.LogWarning("Forbidden {RequestName} after {ElapsedMs} ms: {Reason}", requestName, stopwatch.ElapsedMilliseconds, ex.Message);
                throw;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                _logger.LogInformation("{RequestName} was cancelled by the client after {ElapsedMs} ms", requestName, stopwatch.ElapsedMilliseconds);
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unhandled error in {RequestName} after {ElapsedMs} ms", requestName, stopwatch.ElapsedMilliseconds);
                throw;
            }
        }
    }
}
