using System.Text.Json;
using System.Text.Json.Nodes;
using MasterclassQuiz.Api.Quiz;
using Microsoft.Extensions.Time.Testing;
using static MasterclassQuiz.Api.Quiz.AnswerState;

namespace MasterclassQuiz.Tests;

/// <summary>
/// Live tracking as the Quiz engine reads it: every Participant in join order with one Answer state per
/// Question of the latest Session, their Points, and their Accuracy in it and in the Session before; the
/// Session's own Accuracy counts. Before a Question Reveal it tells only who has answered.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class LiveTrackingTests(SqlServerFixture sqlServer)
{
    private static readonly DateTimeOffset Now = new(2026, 3, 2, 10, 0, 0, TimeSpan.Zero);

    // Easy Questions have 3 seconds to answer (3.5 s with grace); no pause after a reveal.
    private readonly FakeTimeProvider _time = new(Now);
    private QuizEngine Engine => new(sqlServer.Connection, _time, settings: new QuizSettings
    {
        TimeLimitSeconds = new TimeLimitSeconds { Easy = 3 },
        RevealPauseSeconds = 0,
    });

    [Fact]
    public async Task Before_the_first_session_every_participant_is_listed_in_join_order_without_cells()
    {
        var meeting = await OpenMeetingAsync();
        var (first, second) = (await meeting.JoinAsync(), await meeting.JoinAsync());

        var tracking = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        Assert.Equal((meeting.MasterclassId, MasterclassStatus.Open, null), (tracking!.MasterclassId, tracking.MasterclassStatus, tracking.Session));
        Assert.Equal(
            [(first.Id, first.Nickname, 1), (second.Id, second.Nickname, 2)],
            tracking.Participants.Select(p => (p.ParticipantId, p.Nickname, p.JoinOrder)));
        Assert.All(tracking.Participants, p =>
        {
            Assert.Empty(p.Cells);
            Assert.Equal((0, null, null), (p.Points, p.Accuracy, p.PreviousAccuracy));
        });
    }

    [Fact]
    public async Task An_unknown_masterclass_has_no_live_tracking()
    {
        Assert.Null(await Engine.GetLiveTrackingAsync(-1));
    }

    [Fact]
    public async Task While_a_question_runs_a_cell_says_only_answered_or_waiting()
    {
        var meeting = await OpenMeetingAsync();
        var (right, wrong, silent) = (await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync());
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.AnswerAsync(right, session.Questions[0], 1);
        await meeting.AnswerAsync(wrong, session.Questions[0], 2);

        var tracking = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        var tracked = tracking!.Session!;
        Assert.Equal((session.Id, meeting.Workshops["unit-tests"].Id, 1, "Unit tests", false, null),
            (tracked.SessionId, tracked.WorkshopId, tracked.WorkshopNumber, tracked.WorkshopTitle, tracked.Ended, tracked.Accuracy));
        Assert.Equal([(1, TrackedQuestionState.Running), (2, TrackedQuestionState.NotStarted)], tracked.Questions.Select(q => (q.Number, q.State)));
        Assert.Equal([[Answered, NotAsked], [Answered, NotAsked], [Waiting, NotAsked]], Cells(tracking));
        Assert.All(tracking.Participants, p => Assert.Equal((0, null), (p.Points, p.Accuracy)));

        // What goes over the wire holds no option and no outcome: the Correct and the Incorrect Answer read the same.
        var json = JsonSerializer.Serialize(tracking, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.DoesNotContain("option", json, StringComparison.OrdinalIgnoreCase);
        foreach (var outcome in new[] { "Correct", "Incorrect", "TimedOut", "points\":500" })
        {
            Assert.DoesNotContain(outcome, json, StringComparison.OrdinalIgnoreCase);
        }
        var participants = JsonNode.Parse(json)!["participants"]!.AsArray();
        Assert.Equal(Without(participants[0]!, "participantId", "nickname", "joinOrder"), Without(participants[1]!, "participantId", "nickname", "joinOrder"));
    }

    [Fact]
    public async Task After_the_question_reveal_each_cell_shows_its_outcome_and_accuracy_counts_revealed_questions()
    {
        var meeting = await OpenMeetingAsync();
        var (right, wrong, silent) = (await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync());
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.AnswerAsync(right, session.Questions[0], 1);
        await meeting.AnswerAsync(wrong, session.Questions[0], 2);
        await meeting.RevealAsync(session.Id);

        var revealed = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);
        await Engine.AdvanceSessionAsync(session.Id);
        await meeting.AnswerAsync(right, session.Questions[1], 1);
        var nextRunning = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        Assert.Equal([TrackedQuestionState.Revealed, TrackedQuestionState.NotStarted], revealed!.Session!.Questions.Select(q => q.State));
        Assert.Equal([[Correct, NotAsked], [Incorrect, NotAsked], [TimedOut, NotAsked]], Cells(revealed));
        Assert.Equal([500, 0, 0], revealed.Participants.Select(p => p.Points));
        Assert.Equal([new Accuracy(1, 1, 100), new Accuracy(0, 1, 0), new Accuracy(0, 1, 0)], revealed.Participants.Select(p => p.Accuracy));
        Assert.Equal(new Accuracy(1, 3, 33), revealed.Session.Accuracy);

        // The second Question's Answer counts nowhere until its own Question Reveal.
        Assert.Equal([TrackedQuestionState.Revealed, TrackedQuestionState.Running], nextRunning!.Session!.Questions.Select(q => q.State));
        Assert.Equal([[Correct, Answered], [Incorrect, Waiting], [TimedOut, Waiting]], Cells(nextRunning));
        Assert.Equal(revealed.Participants.Select(p => (p.Points, p.Accuracy)), nextRunning.Participants.Select(p => (p.Points, p.Accuracy)));
        Assert.Equal(new Accuracy(1, 3, 33), nextRunning.Session.Accuracy);
    }

    [Fact]
    public async Task A_participant_who_joined_mid_session_has_joined_later_cells_and_no_accuracy_until_an_answer_is_revealed()
    {
        var meeting = await OpenMeetingAsync();
        var early = await meeting.JoinAsync();
        var session = await meeting.StartSessionAsync("unit-tests");
        _time.Advance(TimeSpan.FromSeconds(1));
        var late = await meeting.JoinAsync();

        var whileRunning = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);
        await meeting.RevealAsync(session.Id);
        var afterReveal = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);
        await Engine.AdvanceSessionAsync(session.Id);
        await meeting.AnswerAsync(late, session.Questions[1], 1);
        await meeting.RevealAsync(session.Id);
        var afterSecond = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        Assert.Equal([early.Id, late.Id], whileRunning!.Participants.Select(p => p.ParticipantId));
        Assert.Equal([[Waiting, NotAsked], [JoinedLater, NotAsked]], Cells(whileRunning));
        Assert.Equal([[TimedOut, NotAsked], [JoinedLater, NotAsked]], Cells(afterReveal!));
        Assert.Equal([new Accuracy(0, 1, 0), null], afterReveal!.Participants.Select(p => p.Accuracy));
        Assert.Equal([[TimedOut, TimedOut], [JoinedLater, Correct]], Cells(afterSecond!));
        Assert.Equal([new Accuracy(0, 2, 0), new Accuracy(1, 1, 100)], afterSecond!.Participants.Select(p => p.Accuracy));
        Assert.Equal(new Accuracy(1, 3, 33), afterSecond.Session!.Accuracy);
    }

    [Fact]
    public async Task Between_sessions_the_ended_session_stays_and_the_next_one_shows_accuracy_in_the_previous_session()
    {
        var meeting = await OpenMeetingAsync();
        var (allRight, halfRight, absent) = (await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync());
        var unitTests = await meeting.StartSessionAsync("unit-tests");
        await meeting.FinishSessionAsync(unitTests, new()
        {
            [allRight.Token] = _ => 1,
            [halfRight.Token] = q => q == unitTests.Questions[0].StableId ? 1 : 2,
        });
        var latecomer = await meeting.JoinAsync();

        var between = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);
        var doubles = await meeting.StartSessionAsync("test-doubles");
        var next = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        Assert.Equal((unitTests.Id, true), (between!.Session!.SessionId, between.Session.Ended));
        Assert.All(between.Session.Questions, q => Assert.Equal(TrackedQuestionState.Revealed, q.State));
        Assert.Equal([[Correct, Correct], [Correct, Incorrect], [TimedOut, TimedOut], [JoinedLater, JoinedLater]], Cells(between));
        Assert.Equal([new Accuracy(2, 2, 100), new Accuracy(1, 2, 50), new Accuracy(0, 2, 0), null], between.Participants.Select(p => p.Accuracy));
        Assert.Equal(new Accuracy(3, 6, 50), between.Session.Accuracy);
        Assert.All(between.Participants, p => Assert.Null(p.PreviousAccuracy));

        Assert.Equal((doubles.Id, "Test doubles", false, null), (next!.Session!.SessionId, next.Session.WorkshopTitle, next.Session.Ended, next.Session.Accuracy));
        Assert.All(next.Participants, p =>
        {
            Assert.Equal([Waiting, .. Enumerable.Repeat(NotAsked, doubles.Questions.Count - 1)], p.Cells.Select(c => c.State));
            Assert.Equal((0, null), (p.Points, p.Accuracy));
        });
        Assert.Equal([new Accuracy(2, 2, 100), new Accuracy(1, 2, 50), new Accuracy(0, 2, 0), null], next.Participants.Select(p => p.PreviousAccuracy));
        Assert.Equal([allRight.Id, halfRight.Id, absent.Id, latecomer.Id], next.Participants.Select(p => p.ParticipantId));
    }

    [Fact]
    public async Task A_closed_masterclass_keeps_its_final_grid()
    {
        var meeting = await OpenMeetingAsync();
        var participant = await meeting.JoinAsync();
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.FinishSessionAsync(session, new() { [participant.Token] = _ => 1 });
        var open = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        Assert.True((await Engine.CloseMasterclassAsync(meeting.MasterclassId)).Succeeded);
        var closed = await Engine.GetLiveTrackingAsync(meeting.MasterclassId);

        Assert.Equal(MasterclassStatus.Closed, closed!.MasterclassStatus);
        Assert.Equal((session.Id, true), (closed.Session!.SessionId, closed.Session.Ended));
        Assert.Equal([[Correct, Correct]], Cells(closed));
        Assert.Equal(Json(open! with { MasterclassStatus = MasterclassStatus.Closed }), Json(closed));
    }

    private static List<List<AnswerState>> Cells(LiveTracking tracking) =>
        tracking.Participants.Select(p => p.Cells.Select(c => c.State).ToList()).ToList();

    private static string Without(JsonNode participant, params string[] names)
    {
        var copy = participant.DeepClone().AsObject();
        foreach (var name in names)
        {
            copy.Remove(name);
        }
        return copy.ToJsonString();
    }

    // Records holding lists compare the lists by reference; compare what goes over the wire instead.
    private static string Json(object? value) => JsonSerializer.Serialize(value);

    // A Masterclass of a Course whose "unit-tests" Workshop has 2 Easy Questions; option 1 is always correct.
    private async Task<Meeting> OpenMeetingAsync()
    {
        var import = await Engine.ImportCourseAsync(SessionFiles.WithWorkshopQuestions(2, 0, 0).ToJsonString());
        Assert.Empty(import.Problems);
        var created = await Engine.CreateMasterclassAsync(import.Outcome!.CourseId, "Dev team 2026");
        var opened = await Engine.OpenAsOnlyOpenMasterclassAsync(created.Masterclass!.Id, sqlServer.Connection, _time);
        var workshops = (await Engine.ListCoursesAsync()).Single(c => c.Id == import.Outcome.CourseId).Workshops;
        return new Meeting(this, opened.Id, opened.JoinCode!, workshops.ToDictionary(w => w.Slug, w => (w.Id, w.Questions.Easy)));
    }

    private sealed record Joined(int Id, string Nickname, string Token);

    /// <summary>An Open Masterclass whose Sessions a test runs.</summary>
    private sealed record Meeting(LiveTrackingTests Test, int MasterclassId, string JoinCode, IReadOnlyDictionary<string, (int Id, int Easy)> Workshops)
    {
        public async Task<Joined> JoinAsync()
        {
            var joined = (await Test.Engine.JoinMasterclassAsync(JoinCode, null))!;
            return new Joined(joined.Participant.Id, joined.Participant.Nickname, joined.Token);
        }

        /// <summary>Starts the Workshop's Session with all its Easy Questions.</summary>
        public async Task<StartedSession> StartSessionAsync(string workshopSlug)
        {
            var (id, easy) = Workshops[workshopSlug];
            var started = await Test.Engine.StartSessionAsync(MasterclassId, id, new DifficultyCounts(easy, 0, 0));
            Assert.Empty(started.Problems);
            return started.Session!;
        }

        public async Task AnswerAsync(Joined participant, SessionQuestion question, int option) =>
            Assert.Equal(AnswerResult.Accepted, (await Test.Engine.SubmitAnswerAsync(participant.Token, question.QuestionId, option)).Result);

        public async Task RevealAsync(int sessionId)
        {
            await Test.Engine.RunOutQuestionTimeAsync(Test._time, sessionId);
            Assert.NotNull(await Test.Engine.RevealQuestionAsync(sessionId));
        }

        /// <summary>
        /// Runs the Session's Questions to its end. For each Question, each listed Participant (by token)
        /// answers the option the function picks from the Question's stable id (null: no Answer, so Timed out).
        /// </summary>
        public async Task FinishSessionAsync(StartedSession session, Dictionary<string, Func<string, int?>> answers)
        {
            foreach (var question in session.Questions)
            {
                foreach (var (token, choose) in answers)
                {
                    if (choose(question.StableId) is { } option)
                    {
                        Assert.Equal(AnswerResult.Accepted, (await Test.Engine.SubmitAnswerAsync(token, question.QuestionId, option)).Result);
                    }
                }
                await RevealAsync(session.Id);
                await Test.Engine.AdvanceSessionAsync(session.Id);
            }
            Assert.Equal(SessionStep.Ended, (await Test.Engine.GetSessionProgressAsync(session.Id))!.Step);
        }
    }
}
