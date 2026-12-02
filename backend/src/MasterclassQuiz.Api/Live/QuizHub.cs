using MasterclassQuiz.Api.Participants;
using MasterclassQuiz.Api.Quiz;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace MasterclassQuiz.Api.Live;

/// <summary>
/// A live Masterclass's SignalR transport, at <see cref="Path"/>. The hub translates SignalR calls into calls
/// on the live Masterclass module (<see cref="LiveMasterclass"/>), which makes every change and sends its
/// broadcasts; reads that change nothing go straight to the Quiz engine. The hub owns only Host
/// authorisation, the participant cookie, adding connections to the Masterclass's group
/// (<see cref="MasterclassGroup"/>) or, for a Host control screen, its tracking group
/// (<see cref="TrackingGroup"/>), telling the module which connections are a Participant's screens (never a
/// Host screen's) and when they close, and shaping replies. The message names below are the wire contract;
/// <see cref="SignalRBroadcasts"/> sends them to the group.
/// </summary>
public sealed partial class QuizHub(QuizEngine engine, LiveMasterclass live) : Hub
{
    public const string Path = "/hubs/quiz";

    /// <summary>Server → clients: <c>{ masterclassId, participants }</c> whenever someone joins.</summary>
    public const string ParticipantCountUpdated = nameof(ParticipantCountUpdated);

    /// <summary>
    /// Server → clients: a <see cref="Quiz.QuestionStarted"/> (text, options, UTC start and deadline, never the
    /// correct option) when a Question starts.
    /// </summary>
    public const string QuestionStarted = nameof(QuestionStarted);

    /// <summary>
    /// Server → clients: an <see cref="Quiz.AnswerCount"/> (<c>{ masterclassId, sessionId, questionId, answered,
    /// participants }</c>) after each accepted Answer.
    /// </summary>
    public const string AnswerCountUpdated = nameof(AnswerCountUpdated);

    /// <summary>
    /// Server → clients: a <see cref="Quiz.QuestionRevealed"/> (correct option, answers per option, answered and
    /// Timed out counts) when the running Question is revealed.
    /// </summary>
    public const string QuestionRevealed = nameof(QuestionRevealed);

    /// <summary>Server → clients: a <see cref="Quiz.SessionEnded"/> after the pause following the last reveal.</summary>
    public const string SessionEnded = nameof(SessionEnded);

    /// <summary>
    /// Server → clients: a <see cref="Quiz.SessionLeaderboard"/> after each reveal, and once more (final, with
    /// <c>ended</c> true) when the Session ends.
    /// </summary>
    public const string LeaderboardUpdated = nameof(LeaderboardUpdated);

    /// <summary>Server → clients: <c>{ masterclassId }</c> once the Host has closed the Masterclass.</summary>
    public const string MasterclassClosed = nameof(MasterclassClosed);

    /// <summary>
    /// Server → the Host control screens watching (<see cref="WatchTracking"/>) only: the Masterclass's
    /// <see cref="Quiz.LiveTracking"/>, a whole snapshot to replace the last one, after every change and at
    /// most every 250 ms. Before a Question Reveal it tells only who has answered, never the option or outcome.
    /// </summary>
    public const string TrackingUpdated = nameof(TrackingUpdated);

    public static string MasterclassGroup(int masterclassId) => $"masterclass-{masterclassId}";

    /// <summary>The Host-only group that hears <see cref="TrackingUpdated"/>; phones and the projector never join it.</summary>
    public static string TrackingGroup(int masterclassId) => $"masterclass-{masterclassId}-tracking";

    /// <summary>
    /// Host only (the projector): follow a Masterclass's broadcasts. Returns the Masterclass as it is now,
    /// so the projector has the current count before any update; null if there is no such Masterclass.
    /// </summary>
    [Authorize]
    public async Task<MasterclassOverview?> WatchMasterclass(int masterclassId)
    {
        MarkAsHostScreen();
        var masterclass = await engine.GetMasterclassAsync(masterclassId, Context.ConnectionAborted);
        if (masterclass is not null)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, MasterclassGroup(masterclassId), Context.ConnectionAborted);
        }
        return masterclass;
    }

    /// <summary>
    /// Host only (the Host control screen), on every connect and reconnect: follow the Masterclass's Live
    /// tracking. Returns whether the Masterclass exists (false: following nothing). The snapshot is not in
    /// the reply: it comes as <see cref="TrackingUpdated"/>, as every later one does. This joins only the
    /// tracking group; the screen also calls <see cref="WatchMasterclass"/> or <c>GetCurrentState</c> for
    /// the shared broadcasts.
    /// </summary>
    [Authorize]
    public async Task<bool> WatchTracking(int masterclassId)
    {
        MarkAsHostScreen();
        if (await engine.GetMasterclassAsync(masterclassId, Context.ConnectionAborted) is null)
        {
            return false;
        }
        await Groups.AddToGroupAsync(Context.ConnectionId, TrackingGroup(masterclassId), Context.ConnectionAborted);
        live.WatchTracking(masterclassId, Context.ConnectionId);
        return true;
    }

    /// <summary>
    /// A connection closed: the live Masterclass module forgets what it watched and, after a grace, the
    /// Participant whose screen it was is Offline unless another of theirs is open.
    /// </summary>
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        live.ConnectionClosed(Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>
    /// A Participant's phone: follow their Masterclass's broadcasts, found by the browser's participant
    /// cookie. Returns the Participant; null (and following nothing) without a known cookie.
    /// </summary>
    public async Task<Participant?> WatchAsParticipant()
    {
        if (ParticipantToken() is not { } token)
        {
            return null;
        }
        var participant = await engine.GetParticipantAsync(token, Context.ConnectionAborted);
        if (participant is not null)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, MasterclassGroup(participant.MasterclassId), Context.ConnectionAborted);
        }
        return participant;
    }

    /// <summary>
    /// Host only: start a Workshop's Session with a Difficulty mix. Its first Question goes out to the
    /// Masterclass as <see cref="QuestionStarted"/>. Replies with every reason it was refused (empty: started).
    /// </summary>
    [Authorize]
    public async Task<SessionStartReply> StartSession(int masterclassId, int workshopId, DifficultyCounts mix) =>
        new(await live.StartSessionAsync(masterclassId, workshopId, mix, Context.ConnectionAborted));

    /// <summary>
    /// A Participant's phone (known by the participant cookie): answer a running Question with the option at
    /// <paramref name="option"/>. An accepted Answer updates the projector's count; the Question is
    /// revealed only when its time runs out, even once everyone has answered. Replies with the result only, never whether it is correct.
    /// </summary>
    public async Task<AnswerReply> SubmitAnswer(int questionId, int option)
    {
        if (ParticipantToken() is not { } token)
        {
            return new AnswerReply(AnswerResult.UnknownParticipant);
        }
        return new AnswerReply(await live.SubmitAnswerAsync(token, questionId, option, Context.ConnectionAborted));
    }

    // A Host screen calls WatchMasterclass or WatchTracking before GetCurrentState: from then on the
    // connection never makes a Participant Connected, even when the browser also holds a participant cookie.
    private void MarkAsHostScreen() => Context.Items[HostScreen] = true;

    private bool IsHostScreen => Context.Items.ContainsKey(HostScreen);

    private static readonly object HostScreen = new();

    // The caller's participant cookie (set when they joined); null without one.
    private string? ParticipantToken() =>
        Context.GetHttpContext()?.Request.Cookies[ParticipantEndpoints.CookieName] is { Length: > 0 } token ? token : null;
}

public sealed record SessionStartReply(IReadOnlyList<string> Problems);

public sealed record AnswerReply(AnswerResult Result);

public sealed record ParticipantCount(int MasterclassId, int Participants);
