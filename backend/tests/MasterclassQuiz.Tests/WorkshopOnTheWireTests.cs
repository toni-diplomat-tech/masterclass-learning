using MasterclassQuiz.Api.Quiz;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

/// <summary>
/// What the Projector screen needs to name Workshops without reading the Masterclass again: the Workshop's
/// number on a running Question, its Question Reveal and the Session leaderboard, and the Next Workshop once
/// a Session ends and in the current state. The example Course has "01 Unit tests" then "02 Test doubles".
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class WorkshopOnTheWireTests(SqlServerFixture sqlServer)
{
    private static readonly DateTimeOffset Now = new(2026, 3, 2, 10, 0, 0, TimeSpan.Zero);

    // Easy Questions have 3 seconds to answer (3.5 s with grace); a revealed Question stays up 2 seconds.
    private readonly FakeTimeProvider _time = new(Now);
    private QuizEngine Engine => new(sqlServer.Connection, _time, settings: new QuizSettings
    {
        TimeLimitSeconds = new TimeLimitSeconds { Easy = 3 },
        RevealPauseSeconds = 2,
    });

    [Fact]
    public async Task A_question_its_reveal_and_the_session_leaderboard_carry_the_workshops_number()
    {
        var session = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 1, easy: 1);
        await Engine.SubmitAnswerAsync(session.Tokens[0], session.Question.QuestionId, 1);
        await Engine.RunOutQuestionTimeAsync(_time, session.SessionId);

        var revealed = await Engine.RevealQuestionAsync(session.SessionId);
        var leaderboard = await Engine.GetSessionLeaderboardAsync(session.SessionId);

        Assert.Equal((1, "Unit tests"), (session.Question.WorkshopNumber, session.Question.WorkshopTitle));
        Assert.Equal((1, "Unit tests"), (revealed!.WorkshopNumber, revealed.WorkshopTitle));
        Assert.Equal((1, "Unit tests"), (leaderboard!.WorkshopNumber, leaderboard.WorkshopTitle));
    }

    [Fact]
    public async Task Before_the_first_session_the_state_names_the_first_workshop_as_the_next()
    {
        var ready = await ReadySessionFixture.PrepareAsync(Engine, sqlServer.Connection, _time, participants: 0, easy: 1);

        var state = await Engine.GetCurrentStateAsync(ready.MasterclassId, participantToken: null);

        Assert.Equal(new NextWorkshop(ready.WorkshopId, 1, "Unit tests"), state!.NextWorkshop);
    }

    [Fact]
    public async Task A_session_ends_with_the_next_workshop_and_the_state_says_the_same()
    {
        var session = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 0, easy: 1);
        var testDoublesId = await Engine.WorkshopIdAsync(session.MasterclassId, "test-doubles");

        var ended = (await EndAsync(session.SessionId)).Ended!;
        var state = await Engine.GetCurrentStateAsync(session.MasterclassId, participantToken: null);

        var next = new NextWorkshop(testDoublesId, 2, "Test doubles");
        Assert.Equal(next, ended.NextWorkshop);
        Assert.Equal((LiveStep.Ended, next, ended), (state!.Step, state.NextWorkshop, state.Ended));
    }

    [Fact]
    public async Task After_the_last_workshops_session_there_is_no_next_workshop()
    {
        var first = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 0, easy: 1);
        await EndAsync(first.SessionId);
        var last = await Engine.StartSessionAsync(first.MasterclassId, await Engine.WorkshopIdAsync(first.MasterclassId, "test-doubles"), new DifficultyCounts(1, 0, 0));

        var advance = await EndAsync(last.Session!.Id);
        var state = await Engine.GetCurrentStateAsync(first.MasterclassId, participantToken: null);

        Assert.True(advance.MasterclassClosed);
        Assert.Null(advance.Ended!.NextWorkshop);
        Assert.Equal((MasterclassStatus.Closed, (NextWorkshop?)null, (NextWorkshop?)null), (state!.MasterclassStatus, state.NextWorkshop, state.Ended!.NextWorkshop));
    }

    // Runs the Session's one Question out, reveals it and ends the Session after the reveal pause.
    private async Task<SessionAdvance> EndAsync(int sessionId)
    {
        await Engine.RunOutQuestionTimeAsync(_time, sessionId);
        Assert.NotNull(await Engine.RevealQuestionAsync(sessionId));
        _time.Advance(TimeSpan.FromSeconds(2));
        var advance = await Engine.AdvanceSessionAsync(sessionId);
        Assert.NotNull(advance.Ended);
        return advance;
    }
}
