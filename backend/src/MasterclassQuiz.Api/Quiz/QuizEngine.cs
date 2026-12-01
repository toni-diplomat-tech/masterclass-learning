using System.Data;
using Dapper;
using MasterclassQuiz.Api.Database;
using Microsoft.Data.SqlClient;

namespace MasterclassQuiz.Api.Quiz;

/// <summary>
/// The Quiz engine: the only code that calls stored procedures (ADR 0002).
/// Business rules live in the procedures; this class passes them the current UTC time as <c>@Now</c>
/// and, where a rule draws at random (Join codes, Nicknames), a <c>@Seed</c> from <paramref name="random"/>
/// (default <see cref="Random.Shared"/>), so a test can make the draws repeat. Time limits come from
/// <paramref name="settings"/> (configuration; default: the spec's values).
/// </summary>
public sealed partial class QuizEngine(DatabaseConnection database, TimeProvider timeProvider, Random? random = null, QuizSettings? settings = null)
{
    public async Task<DatabaseHealth> CheckHealthAsync(CancellationToken cancellationToken = default)
    {
        var checkedAt = await QuerySingleAsync<DateTime>("dbo.CheckHealth", WithNow(new DynamicParameters()), cancellationToken);
        return new DatabaseHealth(Utc(checkedAt));
    }

    /// <summary>
    /// Creates or updates a Course from an import file's contents (format: docs/import-file/README.md). The
    /// import is an upsert keyed on slugs and Question ids: Questions missing from the file are retired,
    /// never deleted. A file with any problem is rejected as a whole.
    /// </summary>
    public async Task<CourseImportResult> ImportCourseAsync(string fileContents, CancellationToken cancellationToken = default)
    {
        var (json, problem) = ImportFile.Normalize(fileContents);
        if (json is null)
        {
            return CourseImportResult.Rejected(problem!);
        }

        var parameters = new DynamicParameters();
        parameters.Add("File", json, DbType.String, size: -1);
        var (problems, outcome) = await QueryUnlessProblemsAsync(
            "dbo.ImportCourse", WithNow(parameters), results => results.ReadSingleAsync<CourseImportOutcome>(), cancellationToken);
        return problems.Count > 0 ? CourseImportResult.Rejected(problems) : new CourseImportResult(outcome, []);
    }

    /// <summary>Every Course with its current Workshops in order and their Question counts per Difficulty.</summary>
    public async Task<IReadOnlyList<CourseOverview>> ListCoursesAsync(CancellationToken cancellationToken = default)
    {
        var json = await QueryJsonAsync("dbo.ListCourses", new DynamicParameters(), cancellationToken);
        return ProcedureJson.Read<List<CourseOverview>>(json) ?? [];
    }

    /// <summary>A Course's current Workshops and Lessons in order, with their Questions; null if there is no such Course.</summary>
    public async Task<CourseDetail?> GetCourseAsync(string courseSlug, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("CourseSlug", courseSlug);
        return ProcedureJson.Read<CourseDetail>(await QueryJsonAsync("dbo.GetCourse", parameters, cancellationToken));
    }

    // Calling procedures: each call opens its own connection (pooled) and runs one stored procedure.
    // Rows are read into private row classes; a step a procedure names with a string (e.g. Step,
    // Advanced) is read straight into its enum, whose member names are the procedure's strings.

    // For procedures that return one nvarchar(max) built with FOR JSON (null when there is nothing).
    private Task<string?> QueryJsonAsync(string procedure, DynamicParameters parameters, CancellationToken cancellationToken) =>
        QuerySingleAsync<string?>(procedure, parameters, cancellationToken);

    private async Task<T> QuerySingleAsync<T>(string procedure, DynamicParameters parameters, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        return await connection.QuerySingleAsync<T>(Procedure(procedure, parameters, cancellationToken));
    }

    private async Task<T?> QuerySingleOrDefaultAsync<T>(string procedure, DynamicParameters parameters, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        return await connection.QuerySingleOrDefaultAsync<T>(Procedure(procedure, parameters, cancellationToken));
    }

    private async Task<List<T>> QueryListAsync<T>(string procedure, DynamicParameters parameters, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        return (await connection.QueryAsync<T>(Procedure(procedure, parameters, cancellationToken))).ToList();
    }

    private async Task ExecuteAsync(string procedure, DynamicParameters parameters, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        await connection.ExecuteAsync(Procedure(procedure, parameters, cancellationToken));
    }

    // For procedures that return more than one result set; <paramref name="read"/> reads them in order.
    private async Task<T> QueryResultSetsAsync<T>(
        string procedure, DynamicParameters parameters, Func<SqlMapper.GridReader, Task<T>> read, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        await using var results = await connection.QueryMultipleAsync(Procedure(procedure, parameters, cancellationToken));
        return await read(results);
    }

    // For procedures whose first result set lists every problem (one string each) and that return
    // nothing else when there is one; otherwise <paramref name="read"/> reads the result sets that follow.
    private async Task<(List<string> Problems, T? Value)> QueryUnlessProblemsAsync<T>(
        string procedure, DynamicParameters parameters, Func<SqlMapper.GridReader, Task<T>> read, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        await using var results = await connection.QueryMultipleAsync(Procedure(procedure, parameters, cancellationToken));
        var problems = (await results.ReadAsync<string>()).ToList();
        return problems.Count > 0 ? (problems, default) : (problems, await read(results));
    }

    private static CommandDefinition Procedure(string procedure, DynamicParameters parameters, CancellationToken cancellationToken) =>
        new(procedure, parameters, commandType: CommandType.StoredProcedure, cancellationToken: cancellationToken);

    private DynamicParameters WithSeed(DynamicParameters parameters)
    {
        parameters.Add("Seed", (random ?? Random.Shared).Next());
        return parameters;
    }

    private DynamicParameters WithNow(DynamicParameters parameters)
    {
        parameters.Add("Now", UtcNow, DbType.DateTime2);
        return parameters;
    }

    // The server's UTC time now: @Now for procedures, and ServerNow for clients correcting their clock.
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    // Procedures store and return UTC datetime2 values, which Dapper reads with an unspecified kind.
    private static DateTime Utc(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);
}

/// <summary>Proof that the engine reached the database; the time is the engine's <c>@Now</c>.</summary>
public sealed record DatabaseHealth(DateTime CheckedAtUtc);
