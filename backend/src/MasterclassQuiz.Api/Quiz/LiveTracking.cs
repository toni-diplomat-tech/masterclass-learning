using System.Text.Json.Serialization;

namespace MasterclassQuiz.Api.Quiz;

/// <summary>
/// Live tracking of a Masterclass, for the Host control screen only: how every Participant is doing in its
/// latest <see cref="Session"/> (null before the first one; an ended Session stays until the next starts).
/// <see cref="Participants"/> are in join order, each with one cell per Question of the Session.
/// </summary>
public sealed record LiveTracking(
    int MasterclassId,
    MasterclassStatus MasterclassStatus,
    TrackedSession? Session,
    IReadOnlyList<TrackedParticipant> Participants);

/// <summary>
/// The latest Session: its Workshop, whether it <see cref="Ended"/>, its Questions in the order they run,
/// and its overall <see cref="Accuracy"/> over every Participant's Answers to its revealed Questions.
/// </summary>
public sealed record TrackedSession(
    int SessionId,
    int WorkshopId,
    int WorkshopNumber,
    string WorkshopTitle,
    bool Ended,
    IReadOnlyList<TrackedQuestion> Questions,
    Accuracy? Accuracy);

/// <summary>A Question of the latest Session, by its place in it (<see cref="Number"/>, from 1).</summary>
public sealed record TrackedQuestion(int Number, TrackedQuestionState State);

[JsonConverter(typeof(JsonStringEnumConverter<TrackedQuestionState>))]
public enum TrackedQuestionState
{
    NotStarted,
    Running,
    Revealed,
}

/// <summary>
/// A Participant in live tracking: their place in join order (from 1), their Points over the Session's
/// revealed Questions, one <see cref="Cells"/> entry per Question of the Session, and their Accuracy in it
/// and in the Session that ran just before it (<see cref="PreviousAccuracy"/>). <see cref="Connected"/>:
/// whether they have the app open on a device now (false: Offline); the live Masterclass module adds it, as
/// it is kept only in memory.
/// </summary>
public sealed record TrackedParticipant(
    int ParticipantId,
    string Nickname,
    int JoinOrder,
    int Points,
    IReadOnlyList<AnswerCell> Cells,
    Accuracy? Accuracy,
    Accuracy? PreviousAccuracy,
    bool Connected = false);

/// <summary>A Participant's Answer state for the Question at <see cref="Number"/> in the Session.</summary>
public sealed record AnswerCell(int Number, AnswerState State);

/// <summary>
/// The seven Answer states. Before the Question Reveal a cell is only <see cref="Waiting"/> or
/// <see cref="Answered"/>: it never tells the option chosen or whether it is Correct.
/// <see cref="JoinedLater"/>: the Question started before the Participant joined, so it has no Answer and
/// counts nowhere.
/// </summary>
[JsonConverter(typeof(JsonStringEnumConverter<AnswerState>))]
public enum AnswerState
{
    NotAsked,
    Waiting,
    Answered,
    Correct,
    Incorrect,
    TimedOut,
    JoinedLater,
}

/// <summary>
/// Accuracy: <see cref="Correct"/> Answers out of <see cref="Total"/> Answers to revealed Questions (Timed
/// out counts in the total), and that share as a whole <see cref="Percent"/>. Absent (null), never 0 of 0,
/// when there is no Answer to count.
/// </summary>
public sealed record Accuracy(int Correct, int Total, int Percent);
