using Dapper;

namespace MasterclassQuiz.Api.Quiz;

// Results: the Host's view of how a Masterclass went, per Workshop and per Participant.
public sealed partial class QuizEngine
{
    /// <summary>
    /// The Masterclass's Results for the Host, whatever its status; null if there is no such Masterclass. A
    /// snapshot of its ended Sessions, as of the server's time now: a running Session's Answers count nowhere yet.
    /// </summary>
    public async Task<MasterclassResults?> GetMasterclassResultsAsync(int masterclassId, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("MasterclassId", masterclassId);
        var asOf = UtcNow;
        return ProcedureJson.Read<MasterclassResults>(await QueryJsonAsync("dbo.GetMasterclassResults", parameters, cancellationToken)) is { } results
            ? results with { AsOf = asOf }
            : null;
    }
}
