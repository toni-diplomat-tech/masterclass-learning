using System.Text.Json.Nodes;
using MasterclassQuiz.Api.Quiz;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

/// <summary>
/// The figures of a Masterclass in its read: its Workshops (dbo.MasterclassWorkshops; their count is the "7" of
/// "5 / 7"), each with the Accuracy of its ended Session, and its Accuracy over ended Sessions (dbo.Accuracy summed,
/// then rounded), and the Difficulty mix of its latest Session.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class MasterclassFiguresTests(SqlServerFixture sqlServer)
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
    public async Task A_draft_has_every_current_workshop_and_no_accuracy()
    {
        var import = await Engine.ImportCourseAsync(SessionFiles.WithWorkshopQuestions(3, 0, 0).ToJsonString());
        var draft = (await Engine.CreateMasterclassAsync(import.Outcome!.CourseId, "Dev team 2026")).Masterclass!;

        var read = await ReadAsync(draft.Id);

        Assert.Equal((0, 2, (Accuracy?)null), (read.WorkshopIdsWithSession.Count, read.Workshops.Count, read.Accuracy));
    }

    [Fact]
    public async Task An_open_masterclass_adds_up_every_answer_of_its_ended_sessions_before_rounding()
    {
        var (_, meeting) = await OpenMeetingAsync();
        var early = await meeting.JoinAsync();
        var session = await meeting.StartSessionAsync();
        _time.Advance(TimeSpan.FromSeconds(1));
        var late = await meeting.JoinAsync(); // Joins during the first Question, so it has two to answer.

        await meeting.FinishSessionAsync(session, new() { [early] = _ => 1, [late] = id => id == session.Questions[0].StableId ? null : 2 });

        // 3 of 3 and 0 of 2 make 3 of 5, 60%; an average of the two percentages would say 50%.
        var read = await ReadAsync(meeting.MasterclassId);
        Assert.Equal((1, 2, new Accuracy(3, 5, 60)), (read.WorkshopIdsWithSession.Count, read.Workshops.Count, read.Accuracy));
    }

    [Fact]
    public async Task A_running_session_does_not_count_for_accuracy_until_it_ends()
    {
        var (_, meeting) = await OpenMeetingAsync();
        var participant = await meeting.JoinAsync();
        var session = await meeting.StartSessionAsync();
        Assert.Equal(AnswerResult.Accepted, (await Engine.SubmitAnswerAsync(participant, session.Questions[0].QuestionId, 1)).Result);
        await Engine.RunOutQuestionTimeAsync(_time, session.Id);
        Assert.NotNull(await Engine.RevealQuestionAsync(session.Id));

        var read = await ReadAsync(meeting.MasterclassId);

        Assert.Equal((1, 2, (Accuracy?)null), (read.WorkshopIdsWithSession.Count, read.Workshops.Count, read.Accuracy));
    }

    [Fact]
    public async Task A_closed_masterclass_keeps_the_workshops_current_when_it_closed_and_its_accuracy()
    {
        var (_, meeting) = await OpenMeetingAsync();
        var participant = await meeting.JoinAsync();
        await meeting.RunSessionAsync(new() { [participant] = id => id == "easy-1" ? 2 : 1 });

        Assert.Empty((await Engine.CloseMasterclassAsync(meeting.MasterclassId)).Problems);

        var read = await ReadAsync(meeting.MasterclassId);
        Assert.Equal((1, 2, new Accuracy(2, 3, 67)), (read.WorkshopIdsWithSession.Count, read.Workshops.Count, read.Accuracy));
    }

    [Fact]
    public async Task A_retired_workshop_that_had_its_session_still_counts()
    {
        var (file, meeting) = await OpenMeetingAsync();
        var participant = await meeting.JoinAsync();
        await meeting.RunSessionAsync(new() { [participant] = _ => 1 });

        file.RetireWorkshop(SessionFiles.WorkshopSlug);
        Assert.Empty((await Engine.ImportCourseAsync(file.ToJsonString())).Problems);

        var read = await ReadAsync(meeting.MasterclassId);
        Assert.Equal((1, 2, new Accuracy(3, 3, 100)), (read.WorkshopIdsWithSession.Count, read.Workshops.Count, read.Accuracy));
        Assert.Equal(
            [("Unit tests", new Accuracy(3, 3, 100)), ("Test doubles", (Accuracy?)null)],
            read.Workshops.Select(w => (w.Title, w.Accuracy)));
    }

    [Fact]
    public async Task A_retired_workshop_without_a_session_leaves_an_open_masterclass()
    {
        var (file, meeting) = await OpenMeetingAsync();

        file.RetireWorkshop("test-doubles");
        Assert.Empty((await Engine.ImportCourseAsync(file.ToJsonString())).Problems);

        Assert.Equal("Unit tests", Assert.Single((await ReadAsync(meeting.MasterclassId)).Workshops).Title);
    }

    [Fact]
    public async Task A_workshop_imported_after_the_close_does_not_join_a_closed_masterclass_but_joins_an_open_one()
    {
        var (file, closed) = await OpenMeetingAsync();
        var participant = await closed.JoinAsync();
        await closed.RunSessionAsync(new() { [participant] = _ => 1 });
        Assert.Empty((await Engine.CloseMasterclassAsync(closed.MasterclassId)).Problems);
        var open = await OpenAsync(closed.CourseId);

        _time.Advance(TimeSpan.FromMinutes(1));
        file["workshops"]!.AsArray().Add(IntegrationTests());
        Assert.Empty((await Engine.ImportCourseAsync(file.ToJsonString())).Problems);

        var read = await ReadAsync(closed.MasterclassId);
        Assert.Equal((1, 2), (read.WorkshopIdsWithSession.Count, read.Workshops.Count));
        Assert.Equal(["Unit tests", "Test doubles"], read.Workshops.Select(w => w.Title));
        Assert.Equal(["Unit tests", "Test doubles", "Integration tests"], (await ReadAsync(open)).Workshops.Select(w => w.Title));
    }

    [Fact]
    public async Task A_workshop_retired_after_the_close_stays_in_a_closed_masterclass()
    {
        var (file, meeting) = await OpenMeetingAsync();
        Assert.Empty((await Engine.CloseMasterclassAsync(meeting.MasterclassId)).Problems);

        _time.Advance(TimeSpan.FromMinutes(1));
        file.RetireWorkshop("test-doubles");
        Assert.Empty((await Engine.ImportCourseAsync(file.ToJsonString())).Problems);

        var read = await ReadAsync(meeting.MasterclassId);
        Assert.Equal((0, 2, (Accuracy?)null), (read.WorkshopIdsWithSession.Count, read.Workshops.Count, read.Accuracy));
        Assert.Equal(["Unit tests", "Test doubles"], read.Workshops.Select(w => w.Title));
    }

    [Fact]
    public async Task Each_workshop_has_the_accuracy_of_its_ended_session_in_course_order()
    {
        var (file, meeting) = await OpenMeetingAsync();
        var participant = await meeting.JoinAsync();
        await meeting.RunSessionAsync(new() { [participant] = id => id == "easy-1" ? 2 : 1 });
        await Engine.ReimportWithWorkshopLastAsync(file, SessionFiles.WorkshopSlug);
        var running = await Engine.StartSessionAsync(
            meeting.MasterclassId, await Engine.WorkshopIdAsync(meeting.MasterclassId, "test-doubles"), new DifficultyCounts(1, 0, 0));
        Assert.Empty(running.Problems);

        var read = await ReadAsync(meeting.MasterclassId);

        // The running Session has no Accuracy yet; the ended one keeps its Workshop's place in Course order now.
        Assert.Equal(
            [("Test doubles", (Accuracy?)null), ("Unit tests", new Accuracy(2, 3, 67))],
            read.Workshops.Select(w => (w.Title, w.Accuracy)));
    }

    [Fact]
    public async Task The_list_has_the_same_figures_as_the_masterclass_read()
    {
        var (_, meeting) = await OpenMeetingAsync();
        var participant = await meeting.JoinAsync();
        await meeting.RunSessionAsync(new() { [participant] = id => id == "easy-1" ? 2 : 1 });

        var listed = (await Engine.ListMasterclassesAsync()).Single(m => m.Id == meeting.MasterclassId);

        Assert.Equal((2, new Accuracy(2, 3, 67)), (listed.Workshops.Count, listed.Accuracy));
        Assert.Equal(
            (await ReadAsync(meeting.MasterclassId)).Workshops.Select(w => (w.Id, w.Number, w.Title, w.Accuracy)),
            listed.Workshops.Select(w => (w.Id, w.Number, w.Title, w.Accuracy)));
    }

    [Fact]
    public async Task The_read_has_no_last_mix_before_the_first_session_then_the_mix_asked_for_in_the_latest_session()
    {
        var (_, meeting) = await OpenMeetingAsync();
        Assert.Null((await ReadAsync(meeting.MasterclassId)).LastMix);

        // The Workshop has 3 Easy Questions only: the Medium one asked for is filled with an Easy one, but the
        // mix asked for is what the Host set.
        var first = await meeting.StartSessionAsync(new DifficultyCounts(2, 1, 0));
        Assert.Equal(new DifficultyCounts(2, 1, 0), (await ReadAsync(meeting.MasterclassId)).LastMix);

        await meeting.FinishSessionAsync(first, []);
        _time.Advance(TimeSpan.FromSeconds(1));
        var nextWorkshopId = (await ReadAsync(meeting.MasterclassId)).NextWorkshopId!.Value;
        var second = await Engine.StartSessionAsync(meeting.MasterclassId, nextWorkshopId, new DifficultyCounts(1, 0, 0));
        Assert.Empty(second.Problems);

        var read = await ReadAsync(meeting.MasterclassId);
        Assert.Equal(new DifficultyCounts(1, 0, 0), read.LastMix);
        Assert.Equal(read.LastMix, (await Engine.ListMasterclassesAsync()).Single(m => m.Id == meeting.MasterclassId).LastMix);
    }

    private static JsonObject IntegrationTests() => new()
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
    };

    private async Task<MasterclassOverview> ReadAsync(int masterclassId) => (await Engine.GetMasterclassAsync(masterclassId))!;

    /// <summary>
    /// An Open Masterclass of the example Course under its own slug, its "unit-tests" Workshop holding three
    /// Easy Questions (option 1 always correct); "test-doubles" keeps its own.
    /// </summary>
    private async Task<(JsonObject File, Meeting Meeting)> OpenMeetingAsync()
    {
        var file = SessionFiles.WithWorkshopQuestions(3, 0, 0);
        var import = await Engine.ImportCourseAsync(file.ToJsonString());
        Assert.Empty(import.Problems);
        var id = await OpenAsync(import.Outcome!.CourseId);
        var opened = (await Engine.GetMasterclassAsync(id))!;
        var workshopId = (await Engine.ListCoursesAsync())
            .Single(c => c.Id == import.Outcome.CourseId).Workshops.Single(w => w.Slug == SessionFiles.WorkshopSlug).Id;
        return (file, new Meeting(this, id, import.Outcome.CourseId, opened.JoinCode!, workshopId));
    }

    private async Task<int> OpenAsync(int courseId)
    {
        var created = await Engine.CreateMasterclassAsync(courseId, "Dev team 2026");
        return (await Engine.OpenAsOnlyOpenMasterclassAsync(created.Masterclass!.Id, sqlServer.Connection, _time)).Id;
    }

    /// <summary>An Open Masterclass whose "unit-tests" Session a test runs.</summary>
    private sealed record Meeting(MasterclassFiguresTests Test, int MasterclassId, int CourseId, string JoinCode, int WorkshopId)
    {
        public async Task<string> JoinAsync() => (await Test.Engine.JoinMasterclassAsync(JoinCode, null))!.Token;

        public async Task RunSessionAsync(Dictionary<string, Func<string, int?>> answers) =>
            await FinishSessionAsync(await StartSessionAsync(), answers);

        public async Task<StartedSession> StartSessionAsync(DifficultyCounts? mix = null)
        {
            var started = await Test.Engine.StartSessionAsync(MasterclassId, WorkshopId, mix ?? new DifficultyCounts(3, 0, 0));
            Assert.Empty(started.Problems);
            return started.Session!;
        }

        /// <summary>
        /// Runs the Session to its end. For each Question, each listed Participant answers the option the
        /// function picks from the Question's stable id (null: no Answer, so Timed out).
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
                await Test.Engine.RunOutQuestionTimeAsync(Test._time, session.Id);
                Assert.NotNull(await Test.Engine.RevealQuestionAsync(session.Id));
                await Test.Engine.AdvanceSessionAsync(session.Id);
            }
            Assert.Equal(SessionStep.Ended, (await Test.Engine.GetSessionProgressAsync(session.Id))!.Step);
        }
    }
}
