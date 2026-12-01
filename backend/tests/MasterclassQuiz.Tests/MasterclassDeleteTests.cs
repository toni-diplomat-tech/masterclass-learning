using MasterclassQuiz.Api.Quiz;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

/// <summary>
/// Deleting a Draft or Closed Masterclass for good, with everything it holds; an Open one is refused.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class MasterclassDeleteTests(SqlServerFixture sqlServer)
{
    private static readonly DateTimeOffset Now = new(2026, 3, 2, 12, 0, 0, TimeSpan.Zero);

    private readonly FakeTimeProvider _time = new(Now);
    private QuizEngine Engine => new(sqlServer.Connection, _time, settings: new QuizSettings
    {
        TimeLimitSeconds = new TimeLimitSeconds { Easy = 3, Medium = 3, Hard = 3 },
        RevealPauseSeconds = 0,
    });

    [Fact]
    public async Task Deleting_a_draft_masterclass_removes_it()
    {
        var import = await Engine.ImportCourseAsync(ImportFiles.Example(ImportFiles.UniqueSlug()).ToJsonString());
        var draft = (await Engine.CreateMasterclassAsync(import.Outcome!.CourseId, "Dev team 2026")).Masterclass!;

        var deleted = await Engine.DeleteMasterclassAsync(draft.Id);

        Assert.True(deleted.Succeeded);
        Assert.Null(await Engine.GetMasterclassAsync(draft.Id));
        Assert.DoesNotContain(await Engine.ListMasterclassesAsync(), m => m.Id == draft.Id);
    }

    [Fact]
    public async Task Deleting_a_closed_masterclass_removes_its_participants_and_recaps_but_keeps_the_course()
    {
        var session = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 1, easy: 1);
        await Engine.SubmitAnswerAsync(session.Tokens[0], session.Question.QuestionId, 1);
        await Engine.RunOutQuestionTimeAsync(_time, session.SessionId);
        await Engine.RevealQuestionAsync(session.SessionId);
        Assert.NotNull((await Engine.AdvanceSessionAsync(session.SessionId)).Ended);
        var recapToken = await Engine.GetRecapTokenAsync(session.Tokens[0]);
        var courseId = (await Engine.GetMasterclassAsync(session.MasterclassId))!.CourseId;
        await Engine.CloseMasterclassAsync(session.MasterclassId);

        var deleted = await Engine.DeleteMasterclassAsync(session.MasterclassId);

        Assert.True(deleted.Succeeded);
        Assert.Null(await Engine.GetMasterclassAsync(session.MasterclassId));
        Assert.Null(await Engine.GetParticipantAsync(session.Tokens[0]));
        Assert.Null(await Engine.GetRecapAsync(recapToken!));
        Assert.True((await Engine.CreateMasterclassAsync(courseId, "QA team 2026")).Succeeded);
    }

    [Fact]
    public async Task An_open_masterclass_can_not_be_deleted()
    {
        var import = await Engine.ImportCourseAsync(ImportFiles.Example(ImportFiles.UniqueSlug()).ToJsonString());
        var created = await Engine.CreateMasterclassAsync(import.Outcome!.CourseId, "Dev team 2026");
        var opened = await Engine.OpenAsOnlyOpenMasterclassAsync(created.Masterclass!.Id, sqlServer.Connection, _time);

        var deleted = await Engine.DeleteMasterclassAsync(opened.Id);

        Assert.True(deleted.Found);
        Assert.Equal(["An Open Masterclass can't be deleted; close it first."], deleted.Problems);
        Assert.Equal(MasterclassStatus.Open, (await Engine.GetMasterclassAsync(opened.Id))!.Status);
    }

    [Fact]
    public async Task Deleting_an_unknown_masterclass_finds_nothing()
    {
        var deleted = await Engine.DeleteMasterclassAsync(-1);

        Assert.False(deleted.Found);
        Assert.Empty(deleted.Problems);
    }
}
