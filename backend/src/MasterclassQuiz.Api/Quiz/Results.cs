using System.Text.Json.Serialization;

namespace MasterclassQuiz.Api.Quiz;

/// <summary>
/// The Host's Results of a Masterclass: a snapshot of its ended Sessions, taken at <see cref="AsOf"/> (the
/// server's UTC time). <see cref="Workshops"/> are the Workshops of the Masterclass (dbo.MasterclassWorkshops) in
/// Course order, each with the state of its Session and, once it has ended, its figures. <see cref="Participants"/>
/// are every Participant by Nickname. <see cref="Accuracy"/> is the group's over every ended Session; null with no
/// Answer to count. A running Session is only named: its Answers count nowhere until it ends.
/// </summary>
public sealed record MasterclassResults(
    int MasterclassId,
    string MasterclassName,
    MasterclassStatus MasterclassStatus,
    string CourseTitle,
    Accuracy? Accuracy,
    IReadOnlyList<ResultsWorkshop> Workshops,
    IReadOnlyList<ResultsParticipant> Participants)
{
    public DateTime AsOf { get; init; }
}

/// <summary>A Workshop of the Masterclass, the state of its Session, and the Session's figures once it has <see cref="SessionState.Ended"/>.</summary>
public sealed record ResultsWorkshop(int WorkshopId, int Number, string Title, SessionState State, SessionFigures? Session);

/// <summary>Whether a Workshop's Session has not run, is running, or has ended.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<SessionState>))]
public enum SessionState
{
    NotRun,
    Running,
    Ended,
}

/// <summary>
/// An ended Session: its <see cref="Questions"/>, how many Participants <see cref="Attended"/> (had an Answer in it,
/// Timed out included) and had a Perfect score (every Question Correct), its Answers by outcome, and its group
/// <see cref="Accuracy"/> (null when nobody attended: "–", never 0%).
/// </summary>
public sealed record SessionFigures(
    int SessionId,
    int Questions,
    int Attended,
    int PerfectScores,
    int Correct,
    int Incorrect,
    int TimedOut,
    Accuracy? Accuracy);

/// <summary>
/// A Participant's Results: their Recap token (<c>/recap/&lt;token&gt;</c>), their Points and <see cref="Accuracy"/>
/// over the ended Sessions, their Masterclass leaderboard <see cref="Rank"/> by those Points (equal Points share a
/// rank; null with no Answer in an ended Session), and one entry per ended Session they attended.
/// </summary>
public sealed record ResultsParticipant(
    int ParticipantId,
    string Nickname,
    string RecapToken,
    int Points,
    int? Rank,
    Accuracy? Accuracy,
    IReadOnlyList<ParticipantSession> Sessions);

/// <summary>
/// A Participant in an ended Session: <see cref="Correct"/> of <see cref="Total"/> (the Questions they could answer;
/// fewer than <see cref="Questions"/> when they joined during it), their Points, and whether it was a
/// <see cref="Perfect"/> score (every Question of the Session Correct, so never for a late joiner).
/// </summary>
public sealed record ParticipantSession(int WorkshopId, int Correct, int Total, int Questions, int Points, bool Perfect);
