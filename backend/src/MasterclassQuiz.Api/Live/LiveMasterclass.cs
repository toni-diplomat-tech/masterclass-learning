using MasterclassQuiz.Api.Quiz;

namespace MasterclassQuiz.Api.Live;

/// <summary>
/// The live Masterclass module: every change to a live Masterclass goes through it. Each operation makes
/// its Quiz engine call and sends the broadcasts that go with the change, through the broadcast port
/// (<see cref="IMasterclassBroadcasts"/>). It adds no business rules: the engine decides.
/// Once the engine has made a change, its broadcasts go out with the application's lifetime, not the
/// caller's cancellation, so a caller going away can't leave the screens behind. A broadcast that fails
/// after the change is logged, not thrown: the change stands, so the caller is told it was made, and the
/// backend timer follows and wakes Sessions whether or not the broadcast got through.
/// The backend timer that reveals and advances running Sessions is internal to it and shares the
/// engine's <see cref="TimeProvider"/>, so a fake clock moves both.
/// Live tracking goes only to the Host control screens watching a Masterclass
/// (<see cref="WatchTracking"/>): every change here, and every step of the backend timer, marks the
/// Masterclass as changed, and an internal loop sends them its latest snapshot
/// (<see cref="IMasterclassBroadcasts.TrackingUpdatedAsync"/>), at most every 250 ms. The snapshot says
/// which Participants are Connected: an internal map of open connections (<see cref="ParticipantConnected"/>,
/// <see cref="ConnectionClosed"/>), kept only in memory, with a 5 s grace before Offline.
/// </summary>
public sealed class LiveMasterclass
{
    private readonly QuizEngine _engine;
    private readonly IMasterclassBroadcasts _broadcasts;
    private readonly IHostApplicationLifetime _lifetime;
    private readonly ILogger<LiveMasterclass> _logger;
    private readonly TrackingLoop _tracking;
    private readonly ConnectionMap _connections;
    private readonly SessionRunner _timer;

    public LiveMasterclass(
        QuizEngine engine,
        IMasterclassBroadcasts broadcasts,
        TimeProvider timeProvider,
        IHostApplicationLifetime lifetime,
        ILogger<LiveMasterclass> logger)
    {
        _engine = engine;
        _broadcasts = broadcasts;
        _lifetime = lifetime;
        _logger = logger;
        _tracking = new TrackingLoop(engine, broadcasts, timeProvider, lifetime, logger, participantId => _connections!.IsConnected(participantId));
        _connections = new ConnectionMap(timeProvider, _tracking.Changed);
        _timer = new SessionRunner(engine, broadcasts, timeProvider, lifetime, logger, _tracking.Changed);
    }

    /// <summary>
    /// Starts a Workshop's Session with a Difficulty mix, broadcasts its first Question
    /// (<see cref="QuizHub.QuestionStarted"/>) and has the backend timer follow it. Returns every reason the
    /// start was refused; empty when the Session started. A refused start broadcasts nothing.
    /// </summary>
    public async Task<IReadOnlyList<string>> StartSessionAsync(int masterclassId, int workshopId, DifficultyCounts mix, CancellationToken cancellationToken = default)
    {
        var result = await _engine.StartSessionAsync(masterclassId, workshopId, mix, cancellationToken);
        if (result.Session is { } session)
        {
            _tracking.Changed(masterclassId);
            _timer.Follow(session.Id);
            await BroadcastAsync(QuizHub.QuestionStarted, masterclassId, () => _broadcasts.QuestionStartedAsync(session.FirstQuestion, _lifetime.ApplicationStopping));
        }
        return result.Problems;
    }

    /// <summary>
    /// Resumes the Masterclass's running Sessions (the projector's Resume button): the backend timer follows
    /// each one and checks it now, so an overdue Question is revealed and the Session carries on. A Session
    /// the timer already follows is only checked again, so resuming twice broadcasts nothing twice.
    /// Returns the Sessions resumed; none once they have ended.
    /// </summary>
    public Task<IReadOnlyList<int>> ResumeMasterclassAsync(int masterclassId, CancellationToken cancellationToken = default) =>
        ResumeAsync(masterclassId, cancellationToken);

    /// <summary>
    /// Resumes every running Session, of every Masterclass (on startup, after a restart), as
    /// <see cref="ResumeMasterclassAsync"/> does for one. Returns the Sessions resumed.
    /// </summary>
    public Task<IReadOnlyList<int>> ResumeAllSessionsAsync(CancellationToken cancellationToken = default) =>
        ResumeAsync(null, cancellationToken);

    private async Task<IReadOnlyList<int>> ResumeAsync(int? masterclassId, CancellationToken cancellationToken)
    {
        var sessions = await _engine.ListRunningSessionsAsync(masterclassId, cancellationToken);
        foreach (var sessionId in sessions)
        {
            _timer.Follow(sessionId);
            _timer.Wake(sessionId);
        }
        return sessions;
    }

    /// <summary>
    /// Closes the Masterclass and, when this call closed it, broadcasts <see cref="QuizHub.MasterclassClosed"/>
    /// to it. Returns the engine's result: no Masterclass when there is none, problems when the close was
    /// refused. Closing a Closed Masterclass again succeeds but changes nothing, so it broadcasts nothing.
    /// </summary>
    public async Task<MasterclassCloseResult> CloseMasterclassAsync(int masterclassId, CancellationToken cancellationToken = default)
    {
        var before = await _engine.GetMasterclassAsync(masterclassId, cancellationToken);
        var result = await _engine.CloseMasterclassAsync(masterclassId, cancellationToken);
        if (result.Succeeded && before is not { Status: MasterclassStatus.Closed })
        {
            _tracking.Changed(masterclassId);
            await BroadcastAsync(QuizHub.MasterclassClosed, masterclassId, () => _broadcasts.MasterclassClosedAsync(masterclassId, _lifetime.ApplicationStopping));
        }
        return result;
    }

    /// <summary>
    /// Joins the Open Masterclass with this Join code (or gives a browser whose
    /// <paramref name="currentToken"/> already joined it its Participant back) and broadcasts
    /// <see cref="QuizHub.ParticipantCountUpdated"/> with the Masterclass's new Participant count.
    /// Null, broadcasting nothing, when no Open Masterclass has this Join code.
    /// </summary>
    public async Task<ParticipantJoin?> JoinMasterclassAsync(string joinCode, string? currentToken, CancellationToken cancellationToken = default)
    {
        var joined = await _engine.JoinMasterclassAsync(joinCode, currentToken, cancellationToken);
        if (joined is null)
        {
            return null;
        }
        var masterclassId = joined.Participant.MasterclassId;
        _tracking.Changed(masterclassId);
        await BroadcastAsync(QuizHub.ParticipantCountUpdated, masterclassId, async () =>
        {
            if (await _engine.GetMasterclassAsync(masterclassId, _lifetime.ApplicationStopping) is { } masterclass)
            {
                await _broadcasts.ParticipantCountUpdatedAsync(new ParticipantCount(masterclassId, masterclass.Participants), _lifetime.ApplicationStopping);
            }
        });
        return joined;
    }

    /// <summary>
    /// The Participant whose token this is answers a running Question with the option at
    /// <paramref name="option"/>. An accepted Answer broadcasts <see cref="QuizHub.AnswerCountUpdated"/>;
    /// even the last Answer the Question was waiting for leaves its Reveal to the backend timer at its
    /// deadline plus grace. Returns the Answer result, never whether the Answer is correct; a refused Answer broadcasts nothing.
    /// </summary>
    public async Task<AnswerResult> SubmitAnswerAsync(string participantToken, int questionId, int option, CancellationToken cancellationToken = default)
    {
        var submitted = await _engine.SubmitAnswerAsync(participantToken, questionId, option, cancellationToken);
        if (submitted is { Result: AnswerResult.Accepted, Count: { } count })
        {
            _tracking.Changed(count.MasterclassId);
            await BroadcastAsync(QuizHub.AnswerCountUpdated, count.MasterclassId, () => _broadcasts.AnswerCountUpdatedAsync(count, _lifetime.ApplicationStopping));
        }
        return submitted.Result;
    }

    /// <summary>
    /// The connection is a Host control screen watching the Masterclass's Live tracking (call it on every
    /// connect and reconnect). Its snapshot comes through the loop, at once if none went out in the last
    /// 250 ms, and again after every change, until the connection closes. A Closed Masterclass sends its
    /// final snapshot once more and then nothing.
    /// </summary>
    public void WatchTracking(int masterclassId, string connectionId) => _tracking.Watch(masterclassId, connectionId);

    /// <summary>
    /// The connection is a screen of the Participant (their phone, or their own Recap while the Masterclass
    /// is Open; never a Host screen): they are Connected while it, or another of theirs, is open. Becoming
    /// Connected marks Live tracking as changed. <paramref name="connectionClosed"/> is cancelled when the
    /// connection closes: one that is already closed is not registered, and one whose close overtakes this
    /// call does not stay registered.
    /// </summary>
    public void ParticipantConnected(int masterclassId, int participantId, string connectionId, CancellationToken connectionClosed) =>
        _connections.Connected(masterclassId, participantId, connectionId, connectionClosed);

    /// <summary>
    /// A hub connection closed: whatever it watched, it watches no more, and a Participant left without an
    /// open connection turns Offline after a 5 s grace (so a reload never shows Offline), which marks Live
    /// tracking as changed. A Masterclass nobody watches any more is not read or sent again.
    /// </summary>
    public void ConnectionClosed(string connectionId)
    {
        _tracking.ConnectionClosed(connectionId);
        _connections.Closed(connectionId);
    }

    // Sends a broadcast that goes with a change the engine has already made; a failure is only logged.
    private async Task BroadcastAsync(string message, int masterclassId, Func<Task> send)
    {
        try
        {
            await send();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Broadcasting {Message} to Masterclass {MasterclassId} failed", message, masterclassId);
        }
    }
}
