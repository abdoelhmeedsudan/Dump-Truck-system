using DumpTruckManagementSystem.Application.Behaviors;
using DumpTruckManagementSystem.Application.Features.DriverFeature.Queries.Query;
using DumpTruckManagementSystem.Application.Services;
using DumpTruckManagementSystem.Infrastructure.Extension;
using MediatR;
using Serilog;
using Serilog.Context;
using System.Security.Claims;

// Bootstrap logger: captures errors that happen before the host is built
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    Log.Information("Starting DumpTruckManagementSystem API");

    var builder = WebApplication.CreateBuilder(args);

    // Serilog: settings come from the "Serilog" section of appsettings.json
    builder.Host.UseSerilog((context, services, configuration) => configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext());

    builder.Services.AddControllers();

    builder.Services.AddDbContext(builder.Configuration);
    builder.Services.AddIdentityService(builder.Configuration);
    builder.Services.AddMediatRService();
    builder.Services.AddAutoMapperProfile();
    builder.Services.AddSwaggerOpenAPI();
    builder.Services.AddMediatRService((typeof(GetAllDriverQuery).Assembly));

    // Logs every command/query: name, duration, and failures
    builder.Services.AddTransient(typeof(IPipelineBehavior<,>), typeof(LoggingBehavior<,>));

    // تسجيل JWT Service
    builder.Services.AddScoped<IJwtService, JwtService>();


    var app = builder.Build();

    app.ConfigureSwagger();

    // One log line per HTTP request: method, path, status code, duration
    app.UseSerilogRequestLogging(options =>
    {
        options.MessageTemplate = "HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0} ms";
        options.EnrichDiagnosticContext = (diagnostic, http) =>
        {
            diagnostic.Set("ClientIp", http.Connection.RemoteIpAddress?.ToString() ?? "");
            diagnostic.Set("UserName", http.User.FindFirstValue(ClaimTypes.Name) ?? "anonymous");
            diagnostic.Set("UserId", http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? http.User.FindFirstValue("sub") ?? "anonymous");
        };
    });

    app.UseHttpsRedirection();

    app.UseCors(builder => builder
         .AllowAnyOrigin()
         .AllowAnyMethod()
         .AllowAnyHeader());

    app.UseRouting();
    app.UseHttpsRedirection();

    app.UseAuthentication();

    // Attach the current user to every log written while handling the request
    app.Use(async (http, next) =>
    {
        var userId = http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? http.User.FindFirstValue("sub");
        using (LogContext.PushProperty("UserId", userId ?? "anonymous"))
        {
            await next();
        }
    });

    app.UseAuthorization();

    app.MapControllers();

    app.Run();
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "API terminated unexpectedly");
}
finally
{
    Log.Information("API shutting down");
    Log.CloseAndFlush();
}
