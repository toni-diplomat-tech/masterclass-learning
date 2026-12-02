using Dapper;

namespace MasterclassQuiz.Api.Quiz;

// Live tracking: the Host control screen's view of how each Participant is doing, read whenever it changed.
public sealed partial class QuizEngine
{
    /// <summary>
    /// Live tracking of the Masterclass as it stands now; null if there is no such Masterclass. Before a
    /// Question's Question Reveal it tells only who has answered it, never the option or the outcome.
    /// </summary>
    public async Task<LiveTracking?> GetLiveTrackingAsync(int masterclassId, CancellationToken cancellationToken = default)
    {
        var parameters = new DynamicParameters();
        parameters.Add("MasterclassId", masterclassId);
        return ProcedureJson.Read<LiveTracking>(await QueryJsonAsync("dbo.GetLiveTracking", parameters, cancellationToken));
    }
}
