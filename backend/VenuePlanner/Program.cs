using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using VenuePlanner.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<VenuePlannerContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("VenuePlanner")
            ?? throw new InvalidOperationException("Connection string 'VenuePlanner' is not configured."),
        sql => sql.EnableRetryOnFailure()));

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();

var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddPolicy("frontend", p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var feature = context.Features.Get<IExceptionHandlerFeature>();
    if (feature is not null)
        app.Logger.LogError(feature.Error, "Unhandled exception");
    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await Results.Problem($"An unexpected error occurred: {feature?.Error.Message ?? string.Empty}").ExecuteAsync(context);
}));

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
else
{
    app.UseHttpsRedirection();
}
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();
