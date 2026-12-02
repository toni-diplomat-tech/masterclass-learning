using System.Text.Json;
using System.Text.Json.Nodes;
using MasterclassQuiz.Api.Quiz;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

/// <summary>
/// The Host's Results of a Masterclass: a snapshot of its ended Sessions. Per Workshop of the Masterclass the
/// state of its Session and, once ended, its figures; per Participant their part in each ended Session, their
/// Points, Accuracy and Masterclass leaderboard rank over the ended Sessions, and their Recap token.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class ResultsTests(SqlServerFixture sqlServer)
{
    private static readonly DateTimeOffset Now = new(2026, 3, 2, 10, 0, 0, TimeSpan.Zero);

    // Easy Questions have 3 seconds to answer (3.5 s with grace); no pause after a reveal. Answered at once, a
    // Correct Easy Answer scores 500 points.
    private readonly FakeTimeProvider _time = new(Now);
    private QuizEngine Engine => new(sqlServer.Connection, _time, settings: new QuizSettings
    {
        TimeLimitSeconds = new TimeLimitSeconds { Easy = 3 },
        RevealPauseSeconds = 0,
    });

    [Fact]
    public async Task An_ended_session_counts_every_answer_and_timed_out_counts_in_the_total()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(3, 0, 0));
        var (perfect, mixed, silent) = (await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync());
        var session = await meeting.StartSessionAsync("unit-tests");

        await meeting.FinishSessionAsync(session, new()
        {
            [perfect] = _ => 1,
            [mixed] = id => id == session.Questions[0].StableId ? 2 : 1,
            [silent] = _ => null,
        });

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;
        var unitTests = results.Workshops[0];
        Assert.Equal(
            (meeting.Workshops["unit-tests"].Id, 1, "Unit tests", SessionState.Ended),
            (unitTests.WorkshopId, unitTests.Number, unitTests.Title, unitTests.State));
        // 3 + 2 Correct, 1 Incorrect, 3 Timed out: 5 of 9, 56%. One Perfect score.
        Assert.Equal(new SessionFigures(session.Id, 3, 3, 1, 5, 1, 3, new Accuracy(5, 9, 56)), unitTests.Session);
        Assert.Equal(new Accuracy(5, 9, 56), results.Accuracy);

        Assert.Equal(
            [
                (new Accuracy(3, 3, 100), (int?)1, 1_500, true),
                (new Accuracy(2, 3, 67), 2, 1_000, false),
                (new Accuracy(0, 3, 0), 3, 0, false), // Timed out every time: 0%, not "–"
            ],
            [
                await FiguresAsync(results, perfect),
                await FiguresAsync(results, mixed),
                await FiguresAsync(results, silent),
            ]);
        Assert.Equal(
            new ParticipantSession(unitTests.WorkshopId, 0, 3, 3, 0, false),
            Assert.Single((await ParticipantAsync(results, silent)).Sessions));
    }

    [Fact]
    public async Task A_late_joiner_counts_only_the_questions_they_could_answer_and_has_no_perfect_score()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(3, 0, 0));
        var early = await meeting.JoinAsync();
        var session = await meeting.StartSessionAsync("unit-tests");
        _time.Advance(TimeSpan.FromSeconds(1));
        var late = await meeting.JoinAsync(); // Joins during the first Question, so it has two to answer.

        await meeting.FinishSessionAsync(session, new() { [early] = _ => 1, [late] = id => id == session.Questions[0].StableId ? null : 1 });

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;
        var workshopId = meeting.Workshops["unit-tests"].Id;
        // Every Answer it gave was Correct, but "2 of 3" is not every Question of the Session.
        Assert.Equal(
            new ParticipantSession(workshopId, 2, 2, 3, 1_000, false),
            Assert.Single((await ParticipantAsync(results, late)).Sessions));
        Assert.True(Assert.Single((await ParticipantAsync(results, early)).Sessions).Perfect);
        Assert.Equal((2, 1), (results.Workshops[0].Session!.Attended, results.Workshops[0].Session!.PerfectScores));
    }

    [Fact]
    public async Task A_participant_who_did_not_attend_a_session_has_no_entry_for_it_and_no_rank_without_any()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(1, 0, 0));
        var first = await meeting.JoinAsync();
        await meeting.FinishSessionAsync(await meeting.StartSessionAsync("unit-tests"), new() { [first] = _ => 1 });
        var second = await meeting.JoinAsync(); // Joins between Sessions: Not attended in the first.
        var doubles = await meeting.StartSessionAsync("test-doubles");
        Assert.Equal(AnswerResult.Accepted, (await Engine.SubmitAnswerAsync(first, doubles.Questions[0].QuestionId, 2)).Result);
        Assert.Equal(AnswerResult.Accepted, (await Engine.SubmitAnswerAsync(second, doubles.Questions[0].QuestionId, 1)).Result);
        _time.Advance(TimeSpan.FromSeconds(1));
        // Joins during the last Question, which started before it joined: Not attended anywhere. (Once the last
        // Session ends the Masterclass closes, so nobody can join later.)
        var absent = await meeting.JoinAsync();
        await meeting.FinishSessionAsync(doubles, []);

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        Assert.Equal([meeting.Workshops["test-doubles"].Id], (await ParticipantAsync(results, second)).Sessions.Select(s => s.WorkshopId));
        Assert.Equal((new Accuracy(1, 2, 50), (int?)1, 500, false), await FiguresAsync(results, first));
        Assert.Equal((new Accuracy(1, 1, 100), (int?)1, 500, true), await FiguresAsync(results, second));
        var nobody = await ParticipantAsync(results, absent);
        Assert.Equal(((Accuracy?)null, (int?)null, 0, 0), (nobody.Accuracy, nobody.Rank, nobody.Points, nobody.Sessions.Count));
        Assert.Equal([1, 2], results.Workshops.Select(w => w.Session!.Attended));
    }

    [Fact]
    public async Task A_session_nobody_attended_has_no_accuracy()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(1, 0, 0));
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.FinishSessionAsync(session, []);
        await meeting.JoinAsync();

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        Assert.Equal(new SessionFigures(session.Id, 1, 0, 0, 0, 0, 0, null), results.Workshops[0].Session);
        Assert.Null(results.Accuracy);
    }

    [Fact]
    public async Task A_running_session_is_left_out_until_it_ends()
    {
        var file = SessionFiles.WithWorkshopQuestions(2, 0, 0);
        var meeting = await OpenMeetingAsync(file);
        var participant = await meeting.JoinAsync();
        await meeting.FinishSessionAsync(await meeting.StartSessionAsync("unit-tests"), new() { [participant] = _ => 1 });
        await Engine.ReimportWithWorkshopLastAsync(file, "unit-tests");
        var doubles = await meeting.StartSessionAsync("test-doubles");
        await meeting.AnswerAndRevealAsync(doubles.Id, doubles.Questions[0], new() { [participant] = _ => 2 });

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        // Course order now puts "Test doubles" first; its revealed Question counts nowhere while it runs.
        Assert.Equal(
            [("Test doubles", SessionState.Running, false), ("Unit tests", SessionState.Ended, true)],
            results.Workshops.Select(w => (w.Title, w.State, w.Session is not null)));
        Assert.Equal(new Accuracy(2, 2, 100), results.Accuracy);
        Assert.Equal((new Accuracy(2, 2, 100), (int?)1, 1_000, true), await FiguresAsync(results, participant));
        Assert.Equal([meeting.Workshops["unit-tests"].Id], (await ParticipantAsync(results, participant)).Sessions.Select(s => s.WorkshopId));
    }

    [Fact]
    public async Task Equal_points_share_a_rank()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(2, 0, 0));
        var (a, b, c, d) = (await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync());
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.FinishSessionAsync(session, new()
        {
            [a] = _ => 1,
            [b] = _ => 1,
            [c] = id => id == session.Questions[0].StableId ? 1 : 2,
            [d] = _ => 2,
        });

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        var ranked = new List<(int?, int)>();
        foreach (var token in new[] { a, b, c, d })
        {
            var participant = await ParticipantAsync(results, token);
            ranked.Add((participant.Rank, participant.Points));
        }
        Assert.Equal([(1, 1_000), (1, 1_000), (3, 500), (4, 0)], ranked);
    }

    [Fact]
    public async Task A_masterclass_closed_early_lists_the_workshops_current_when_it_closed_and_not_a_later_one()
    {
        var file = SessionFiles.WithWorkshopQuestions(1, 0, 0);
        var meeting = await OpenMeetingAsync(file);
        var participant = await meeting.JoinAsync();
        await meeting.FinishSessionAsync(await meeting.StartSessionAsync("unit-tests"), new() { [participant] = _ => 1 });
        Assert.True((await Engine.CloseMasterclassAsync(meeting.MasterclassId)).Succeeded);

        _time.Advance(TimeSpan.FromMinutes(1));
        file["workshops"]!.AsArray().Add(new JsonObject
        {
            ["slug"] = "integration-tests",
            ["title"] = "Integration tests",
            ["number"] = 3,
            ["lessons"] = new JsonArray(new JsonObject
            {
                ["slug"] = "testing-with-a-database",
                ["title"] = "Testing with a database",
                ["number"] = 1,
                ["url"] = "https://example.com/testing-fundamentals/03-integration-tests/01-testing-with-a-database",
            }),
        });
        Assert.Empty((await Engine.ImportCourseAsync(file.ToJsonString())).Problems);

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        Assert.Equal(MasterclassStatus.Closed, results.MasterclassStatus);
        Assert.Equal(
            [("Unit tests", SessionState.Ended), ("Test doubles", SessionState.NotRun)],
            results.Workshops.Select(w => (w.Title, w.State)));
        Assert.Null(results.Workshops[1].Session);
    }

    [Fact]
    public async Task A_retired_workshop_keeps_its_ended_session()
    {
        var file = SessionFiles.WithWorkshopQuestions(1, 0, 0);
        var meeting = await OpenMeetingAsync(file);
        var participant = await meeting.JoinAsync();
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.FinishSessionAsync(session, new() { [participant] = _ => 1 });

        file.RetireWorkshop("unit-tests");
        Assert.Empty((await Engine.ImportCourseAsync(file.ToJsonString())).Problems);

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        Assert.Equal(
            [("Unit tests", SessionState.Ended, (int?)session.Id), ("Test doubles", SessionState.NotRun, null)],
            results.Workshops.Select(w => (w.Title, w.State, w.Session?.SessionId)));
        Assert.Equal((new Accuracy(1, 1, 100), (int?)1, 500, true), await FiguresAsync(results, participant));
    }

    [Fact]
    public async Task Every_participant_is_listed_by_nickname_with_their_recap_token()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(1, 0, 0));
        var tokens = new[] { await meeting.JoinAsync(), await meeting.JoinAsync(), await meeting.JoinAsync() };

        var results = (await Engine.GetMasterclassResultsAsync(meeting.MasterclassId))!;

        var expected = new List<(int Id, string Nickname, string RecapToken)>();
        foreach (var token in tokens)
        {
            var participant = (await Engine.GetParticipantAsync(token))!;
            expected.Add((participant.Id, participant.Nickname, (await Engine.GetRecapTokenAsync(token))!));
        }
        Assert.Equal(
            expected.OrderBy(p => p.Nickname, StringComparer.OrdinalIgnoreCase),
            results.Participants.Select(p => (p.ParticipantId, p.Nickname, p.RecapToken)));
    }

    [Fact]
    public async Task The_results_read_the_same_after_the_masterclass_is_closed()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(2, 0, 0));
        var (right, wrong) = (await meeting.JoinAsync(), await meeting.JoinAsync());
        var session = await meeting.StartSessionAsync("unit-tests");
        await meeting.FinishSessionAsync(session, new() { [right] = _ => 1, [wrong] = _ => 2 });
        var whileOpen = await Engine.GetMasterclassResultsAsync(meeting.MasterclassId);

        Assert.True((await Engine.CloseMasterclassAsync(meeting.MasterclassId)).Succeeded);
        var afterClose = await Engine.GetMasterclassResultsAsync(meeting.MasterclassId);

        Assert.Equal((MasterclassStatus.Open, MasterclassStatus.Closed), (whileOpen!.MasterclassStatus, afterClose!.MasterclassStatus));
        Assert.Equal(Json(whileOpen with { MasterclassStatus = MasterclassStatus.Closed }), Json(afterClose));
        Assert.Equal(new Accuracy(2, 4, 50), afterClose.Accuracy);
    }

    [Fact]
    public async Task A_masterclass_without_sessions_has_its_workshops_not_run_and_an_unknown_one_has_no_results()
    {
        var meeting = await OpenMeetingAsync(SessionFiles.WithWorkshopQuestions(1, 0, 0));
        await meeting.JoinAsync();
        _time.Advance(TimeSpan.FromMinutes(5));

        var results = await Engine.GetMasterclassResultsAsync(meeting.MasterclassId);

        Assert.Equal(
            (meeting.MasterclassId, "Dev team 2026", MasterclassStatus.Open, "Testing Fundamentals", (Accuracy?)null, Now.UtcDateTime.AddMinutes(5)),
            (results!.MasterclassId, results.MasterclassName, results.MasterclassStatus, results.CourseTitle, results.Accuracy, results.AsOf));
        Assert.Equal(
            [("Unit tests", SessionState.NotRun), ("Test doubles", SessionState.NotRun)],
            results.Workshops.Select(w => (w.Title, w.State)));
        var participant = Assert.Single(results.Participants);
        Assert.Equal((0, (int?)null, (Accuracy?)null, 0), (participant.Points, participant.Rank, participant.Accuracy, participant.Sessions.Count));
        Assert.Null(await Engine.GetMasterclassResultsAsync(-1));
    }

    // Records holding lists compare the lists by reference; compare what goes over the wire instead.
    private static string Json(object? value) => JsonSerializer.Serialize(value);

    private async Task<ResultsParticipant> ParticipantAsync(MasterclassResults results, string token)
    {
        var id = (await Engine.GetParticipantAsync(token))!.Id;
        return results.Participants.Single(p => p.ParticipantId == id);
    }

    /// <summary>
    /// A Participant's Accuracy, rank and Points over the ended Sessions, and whether every Session they attended
    /// was a Perfect score (false with none).
    /// </summary>
    private async Task<(Accuracy?, int?, int, bool)> FiguresAsync(MasterclassResults results, string token)
    {
        var participant = await ParticipantAsync(results, token);
        return (participant.Accuracy, participant.Rank, participant.Points, participant.Sessions.Count > 0 && participant.Sessions.All(s => s.Perfect));
    }

    private async Task<Meeting> OpenMeetingAsync(JsonObject importFile)
    {
        var import = await Engine.ImportCourseAsync(importFile.ToJsonString());
        Assert.Empty(import.Problems);
        var created = await Engine.CreateMasterclassAsync(import.Outcome!.CourseId, "Dev team 2026");
        var opened = await Engine.OpenAsOnlyOpenMasterclassAsync(created.Masterclass!.Id, sqlServer.Connection, _time);
        var workshops = (await Engine.ListCoursesAsync()).Single(c => c.Id == import.Outcome.CourseId).Workshops;
        return new Meeting(this, opened!.Id, opened.JoinCode!, workshops.ToDictionary(w => w.Slug, w => (w.Id, w.Questions.Easy)));
    }

    /// <summary>An Open Masterclass whose Sessions a test runs.</summary>
    private sealed record Meeting(ResultsTests Test, int MasterclassId, string JoinCode, IReadOnlyDictionary<string, (int Id, int Easy)> Workshops)
    {
        public async Task<string> JoinAsync() => (await Test.Engine.JoinMasterclassAsync(JoinCode, null))!.Token;

        /// <summary>Starts the Workshop's Session with all its Easy Questions.</summary>
        public async Task<StartedSession> StartSessionAsync(string workshopSlug)
        {
            var (id, easy) = Workshops[workshopSlug];
            var started = await Test.Engine.StartSessionAsync(MasterclassId, id, new DifficultyCounts(easy, 0, 0));
            Assert.Empty(started.Problems);
            return started.Session!;
        }

        /// <summary>
        /// Runs the Session's remaining Questions to its end. For each Question, each listed Participant answers
        /// the option the function picks from the Question's stable id (null: no Answer, so Timed out); option 1
        /// is always the correct one.
        /// </summary>
        public async Task FinishSessionAsync(StartedSession session, Dictionary<string, Func<string, int?>> answers)
        {
            foreach (var question in session.Questions)
            {
                await AnswerAndRevealAsync(session.Id, question, answers);
                await Test.Engine.AdvanceSessionAsync(session.Id);
            }
            Assert.Equal(SessionStep.Ended, (await Test.Engine.GetSessionProgressAsync(session.Id))!.Step);
        }

        public async Task AnswerAndRevealAsync(int sessionId, SessionQuestion question, Dictionary<string, Func<string, int?>> answers)
        {
            foreach (var (token, choose) in answers)
            {
                if (choose(question.StableId) is { } option)
                {
                    Assert.Equal(AnswerResult.Accepted, (await Test.Engine.SubmitAnswerAsync(token, question.QuestionId, option)).Result);
                }
            }
            await Test.Engine.RunOutQuestionTimeAsync(Test._time, sessionId);
            Assert.NotNull(await Test.Engine.RevealQuestionAsync(sessionId));
        }
    }
}
