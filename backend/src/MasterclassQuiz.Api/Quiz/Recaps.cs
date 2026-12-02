using System.Text.Json.Serialization;

namespace MasterclassQuiz.Api.Quiz;

/// <summary>
/// A Participant's Recap of a Masterclass: one entry per Workshop whose Session has ended, in Course order;
/// a Session still running is left out. While it is Masterclass Open, Workshops with no Session
/// are left out too; once it is Masterclass Closed, each Workshop that was current when it closed and whose
/// Session never ran is Not attended.
/// </summary>
public sealed record Recap(
    string Nickname,
    int MasterclassId,
    string MasterclassName,
    MasterclassStatus MasterclassStatus,
    string CourseTitle,
    IReadOnlyList<RecapWorkshop> Workshops);

/// <summary>
/// How a Workshop's Session went for the Participant. <see cref="Lessons"/> is empty for a Perfect score
/// and for <see cref="RecapOutcome.JoinedLate"/>,
/// holds the Lessons of the missed Questions for <see cref="RecapOutcome.MissedQuestions"/>, and every
/// Lesson of the Workshop (without Questions) when Not attended. Lessons are in Course order.
/// </summary>
public sealed record RecapWorkshop(int Number, string Slug, string Title,RecapOutcome Outcome, IReadOnlyList<RecapLesson> Lessons);

/// <summary>
/// Perfect score: a Correct Answer to every Question of the Session. Missed questions: at least one Incorrect
/// or Timed out Answer. Not attended: no Answer at all in the Session (joined after it), or the Masterclass
/// closed before it ran. Joined late: joined during the Session and every Answer given was Correct, but the
/// Questions that started before they joined have none, so it is not a Perfect score.
/// </summary>
[JsonConverter(typeof(JsonStringEnumConverter<RecapOutcome>))]
public enum RecapOutcome
{
    PerfectScore,
    MissedQuestions,
    NotAttended,
    JoinedLate,
}

/// <summary>A Lesson to revisit, at its stored <see cref="Url"/>, with the Questions on it the Participant missed (in Session order).</summary>
public sealed record RecapLesson(int Number, string Title, string Url, IReadOnlyList<MissedQuestion> Questions);

/// <summary>A Question answered Incorrect (<see cref="Answer"/> is the chosen option's text) or Timed out (<see cref="Answer"/> is null).</summary>
public sealed record MissedQuestion(string Text, string? Answer, bool TimedOut, string CorrectOption);
