using System.Data;
using Dapper;

namespace MasterclassQuiz.Api.Quiz;

// Masterclasses: creating, listing, opening, closing and deleting them.
public sealed partial class QuizEngine
{
    /// <summary>Creates a Draft Masterclass named <paramref name="name"/> for a Course.</summary>
    public async Task<MasterclassCreateResult> CreateMasterclassAsync(int courseId, string name, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("CourseId", courseId);
        parameters.Add("Name", name, DbType.String, size: -1);

        var (problems, id) = await QueryUnlessProblemsAsync(
            "dbo.CreateMasterclass", WithNow(parameters), results => results.ReadSingleAsync<int>(), cancellationToken);
        return problems.Count > 0
            ? new MasterclassCreateResult(null, problems)
            : new MasterclassCreateResult(await GetMasterclassAsync(id, cancellationToken), []);
    }

    /// <summary>
    /// Opens a Draft Masterclass with a 6-digit Join code. Only one Masterclass can be Open at a time, so a
    /// Draft can't open while another Masterclass is Open, and a Closed one can't open again. Opening the
    /// Open one again keeps its code. <see cref="MasterclassOpenResult.Masterclass"/> is the Masterclass as
    /// it now is (null if there is none).
    /// </summary>
    public async Task<MasterclassOpenResult> OpenMasterclassAsync(int masterclassId, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("MasterclassId", masterclassId);
        var problems = await QueryListAsync<string>("dbo.OpenMasterclass", WithNow(WithSeed(parameters)), cancellationToken);
        return new MasterclassOpenResult(await GetMasterclassAsync(masterclassId, cancellationToken), problems);
    }

    /// <summary>
    /// Closes an Open Masterclass when the meeting ends: no more joining or Sessions, and its Join code is
    /// free for other Open Masterclasses; Recaps stay readable. A Draft can't be closed, nor an Open one while
    /// a Session runs. Closing a Closed one again changes nothing. <see cref="MasterclassCloseResult.Masterclass"/>
    /// is the Masterclass as it now is (null if there is none).
    /// </summary>
    public async Task<MasterclassCloseResult> CloseMasterclassAsync(int masterclassId, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("MasterclassId", masterclassId);
        var problems = await QueryListAsync<string>("dbo.CloseMasterclass", WithNow(parameters), cancellationToken);
        return new MasterclassCloseResult(await GetMasterclassAsync(masterclassId, cancellationToken), problems);
    }

    /// <summary>
    /// Deletes a Draft or Closed Masterclass for good, with its Participants, Sessions and Answers, so its
    /// Results and Recap links are gone; the Course stays. An Open one is refused: close it first.
    /// <see cref="MasterclassDeleteResult.Found"/> is false when there was no such Masterclass.
    /// </summary>
    public async Task<MasterclassDeleteResult> DeleteMasterclassAsync(int masterclassId, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("MasterclassId", masterclassId);
        var (problems, deleted) = await QueryUnlessProblemsAsync(
            "dbo.DeleteMasterclass", parameters, results => results.ReadSingleAsync<bool>(), cancellationToken);
        return new MasterclassDeleteResult(problems.Count > 0 || deleted, problems);
    }

    /// <summary>Every Masterclass, newest first.</summary>
    public async Task<IReadOnlyList<MasterclassOverview>> ListMasterclassesAsync(CancellationToken cancellationToken = default) =>
        await QueryMasterclassesAsync(null, cancellationToken);

    /// <summary>One Masterclass; null if there is no such Masterclass.</summary>
    public async Task<MasterclassOverview?> GetMasterclassAsync(int masterclassId, CancellationToken cancellationToken = default) =>
        (await QueryMasterclassesAsync(masterclassId, cancellationToken)).SingleOrDefault();

    private async Task<IReadOnlyList<MasterclassOverview>> QueryMasterclassesAsync(int? masterclassId, CancellationToken cancellationToken)
    {
        var parameters = new DynamicParameters();
        parameters.Add("MasterclassId", masterclassId);
        return await QueryResultSetsAsync("dbo.ListMasterclasses", parameters, async results =>
        {
            var rows = (await results.ReadAsync<MasterclassRow>()).ToList();
            var workshopIdsWithSession = (await results.ReadAsync<MasterclassWorkshopRow>())
                .ToLookup(row => row.MasterclassId, row => row.WorkshopId);
            var workshops = (await results.ReadAsync<WorkshopRow>())
                .ToLookup(row => row.MasterclassId, row => row.ToWorkshop());
            return rows.Select(row => row.ToOverview(workshopIdsWithSession[row.Id].ToList(), workshops[row.Id].ToList())).ToList();
        }, cancellationToken);
    }

    private sealed class MasterclassRow
    {
        public int Id { get; init; }
        public string Name { get; init; } = "";
        public int CourseId { get; init; }
        public string CourseTitle { get; init; } = "";
        public int Status { get; init; }
        public string? JoinCode { get; init; }
        public int Participants { get; init; }
        public DateTime CreatedAt { get; init; }
        public DateTime? OpenedAt { get; init; }
        public DateTime? ClosedAt { get; init; }
        public int? NextWorkshopId { get; init; }
        public int? RunningWorkshopId { get; init; }
        public int? AccuracyCorrect { get; init; }
        public int? AccuracyTotal { get; init; }
        public int? AccuracyPercent { get; init; }
        public int? LastMixEasy { get; init; }
        public int? LastMixMedium { get; init; }
        public int? LastMixHard { get; init; }

        public MasterclassOverview ToOverview(IReadOnlyList<int> workshopIdsWithSession, IReadOnlyList<MasterclassWorkshop> workshops) => new(
            Id, Name, CourseId, CourseTitle, (MasterclassStatus)Status, JoinCode, Participants,
            Utc(CreatedAt), OpenedAt is { } opened ? Utc(opened) : null, ClosedAt is { } closed ? Utc(closed) : null,
            NextWorkshopId, workshopIdsWithSession, RunningWorkshopId, workshops,
            AccuracyOf(AccuracyCorrect, AccuracyTotal, AccuracyPercent),
            LastMixEasy is { } easy ? new DifficultyCounts(easy, LastMixMedium ?? 0, LastMixHard ?? 0) : null);
    }

    private sealed class WorkshopRow
    {
        public int MasterclassId { get; init; }
        public int Id { get; init; }
        public int Number { get; init; }
        public string Title { get; init; } = "";
        public int? AccuracyCorrect { get; init; }
        public int? AccuracyTotal { get; init; }
        public int? AccuracyPercent { get; init; }

        public MasterclassWorkshop ToWorkshop() => new(Id, Number, Title, AccuracyOf(AccuracyCorrect, AccuracyTotal, AccuracyPercent));
    }

    // Accuracy from summed counts; null, never 0 of 0, with nothing to count.
    private static Accuracy? AccuracyOf(int? correct, int? total, int? percent) =>
        total is > 0 ? new Accuracy(correct ?? 0, total.Value, percent ?? 0) : null;

    private sealed record MasterclassWorkshopRow(int MasterclassId, int WorkshopId);
}
