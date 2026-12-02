using System.Text.Json.Serialization;

namespace MasterclassQuiz.Api.Quiz;

/// <summary>Draft: set up in the back office. Open: the Join code works. Closed: no more joining or Sessions.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<MasterclassStatus>))]
public enum MasterclassStatus
{
    Draft = 1,
    Open = 2,
    Closed = 3,
}

/// <summary>
/// A Masterclass as the Host sees it. Times are UTC; <see cref="JoinCode"/> is null until it opens.
/// <see cref="NextWorkshopId"/> is the Next Workshop, the only one whose Session can start; null once every
/// current Workshop of the Course has had its Session. <see cref="WorkshopIdsWithSession"/> are the Workshops
/// that have had their Session in it (a started Session counts), whatever their place in Course order now.
/// <see cref="RunningWorkshopId"/> is the Workshop whose Session is running; null between Sessions.
/// <see cref="Workshops"/> are the Workshops of the Masterclass in Course order: those with a Session in it plus the
/// current ones, or once Closed the ones current when it closed (their count is the "7" of "5 / 7"), each with the
/// group Accuracy of its ended Session. <see cref="Accuracy"/> is over every Participant's Answers in its ended
/// Sessions; null when there is none to count. <see cref="LastMix"/> is the Difficulty mix the Host asked for in its
/// latest Session; null before its first Session.
/// </summary>
public sealed record MasterclassOverview(
    int Id,
    string Name,
    int CourseId,
    string CourseTitle,
    MasterclassStatus Status,
    string? JoinCode,
    int Participants,
    DateTime CreatedAt,
    DateTime? OpenedAt,
    DateTime? ClosedAt,
    int? NextWorkshopId,
    IReadOnlyList<int> WorkshopIdsWithSession,
    int? RunningWorkshopId,
    IReadOnlyList<MasterclassWorkshop> Workshops,
    Accuracy? Accuracy,
    DifficultyCounts? LastMix);

/// <summary>
/// A Workshop of a Masterclass (dbo.MasterclassWorkshops), with the group <see cref="Accuracy"/> of its Session once
/// that has ended; null before then, or when nobody attended it ("–", never 0%).
/// </summary>
public sealed record MasterclassWorkshop(int Id, int Number, string Title, Accuracy? Accuracy);

/// <summary>The created Masterclass, or every reason it wasn't created (then <see cref="Masterclass"/> is null).</summary>
public sealed record MasterclassCreateResult(MasterclassOverview? Masterclass, IReadOnlyList<string> Problems)
{
    public bool Succeeded => Problems.Count == 0;
}

/// <summary>
/// The Masterclass after an open (null if there is none), and every reason it wasn't opened (empty: it is Open).
/// </summary>
public sealed record MasterclassOpenResult(MasterclassOverview? Masterclass, IReadOnlyList<string> Problems)
{
    public bool Succeeded => Problems.Count == 0 && Masterclass is { Status: MasterclassStatus.Open };
}

/// <summary>
/// The Masterclass after a close (null if there is none), and every reason it wasn't closed (empty: it is Closed).
/// </summary>
public sealed record MasterclassCloseResult(MasterclassOverview? Masterclass, IReadOnlyList<string> Problems)
{
    public bool Succeeded => Problems.Count == 0 && Masterclass is { Status: MasterclassStatus.Closed };
}

/// <summary>
/// Whether there was such a Masterclass, and every reason it wasn't deleted (empty when found: it is gone).
/// </summary>
public sealed record MasterclassDeleteResult(bool Found, IReadOnlyList<string> Problems)
{
    public bool Succeeded => Found && Problems.Count == 0;
}

/// <summary>A person in a Masterclass, known by their assigned Nickname. <see cref="JoinedAt"/> is UTC.</summary>
public sealed record Participant(
    int Id,
    int MasterclassId,
    string MasterclassName,
    MasterclassStatus MasterclassStatus,
    string Nickname,
    DateTime JoinedAt);

/// <summary>
/// A joined Participant and the secret token that identifies them from now on (kept in their browser's cookie).
/// </summary>
public sealed record ParticipantJoin(Participant Participant, string Token);
