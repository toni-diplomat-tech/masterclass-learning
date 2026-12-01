using MasterclassQuiz.Api.Quiz;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

/// <summary>The Masterclass leaderboard: points summed over all of the Masterclass's Sessions; ties share a rank.</summary>
[Collection(nameof(SqlServerCollection))]
public sealed class MasterclassLeaderboardTests(SqlServerFixture sqlServer)
{
    private static readonly DateTimeOffset Now = new(2026, 3, 2, 13, 0, 0, TimeSpan.Zero);

    // Every Difficulty has 3 seconds to answer; no reveal pause. Easy Questions are worth 500 at once.
    private readonly FakeTimeProvider _time = new(Now);
    private QuizEngine Engine => new(sqlServer.Connection, _time, settings: new QuizSettings
    {
        TimeLimitSeconds = new TimeLimitSeconds { Easy = 3, Medium = 3, Hard = 3 },
        RevealPauseSeconds = 0,
    });

    [Fact]
    public async Task The_masterclass_leaderboard_sums_every_session_and_ties_share_a_rank()
    {
        var session = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 3, easy: 1);
        var (first, second, third) = (session.Tokens[0], session.Tokens[1], session.Tokens[2]);

        // Session 1: first 500 (at once), second 375 (after 1.5 s), third 0 (wrong).
        await Engine.SubmitAnswerAsync(first, session.Question.QuestionId, 1);
        await Engine.SubmitAnswerAsync(third, session.Question.QuestionId, 2);
        _time.Advance(TimeSpan.FromMilliseconds(1_500));
        await Engine.SubmitAnswerAsync(second, session.Question.QuestionId, 1);
        await FinishAsync(session.SessionId);

        // Session 2: second 500, first 375, third 250 (at the limit).
        var started = await Engine.StartSessionAsync(session.MasterclassId, await Engine.WorkshopIdAsync(session.MasterclassId, "test-doubles"), new DifficultyCounts(1, 0, 0));
        var question = started.Session!.FirstQuestion.QuestionId;
        await Engine.SubmitAnswerAsync(second, question, 1);
        _time.Advance(TimeSpan.FromMilliseconds(1_500));
        await Engine.SubmitAnswerAsync(first, question, 1);
        _time.Advance(TimeSpan.FromMilliseconds(1_500));
        await Engine.SubmitAnswerAsync(third, question, 1);
        await FinishAsync(started.Session.Id);

        var leaderboard = await Engine.GetMasterclassLeaderboardAsync(session.MasterclassId);

        Assert.Equal(session.MasterclassId, leaderboard!.MasterclassId);
        Assert.Equal(
            [(1, 875), (1, 875), (3, 250)],
            leaderboard.Entries.Select(e => (e.Rank, e.Points)));
        Assert.Equal(
            [.. new[] { await NicknameAsync(first), await NicknameAsync(second) }.Order(StringComparer.Ordinal), await NicknameAsync(third)],
            leaderboard.Entries.Select(e => e.Nickname));
    }

    [Fact]
    public async Task Points_count_on_the_masterclass_leaderboard_only_once_revealed()
    {
        var session = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 2, easy: 1);
        await Engine.SubmitAnswerAsync(session.Tokens[0], session.Question.QuestionId, 1);

        Assert.Empty((await Engine.GetMasterclassLeaderboardAsync(session.MasterclassId))!.Entries);
    }

    [Fact]
    public async Task A_participant_finds_their_rank_and_points_on_the_masterclass_leaderboard()
    {
        var session = await RunningSessionFixture.StartAsync(Engine, sqlServer.Connection, _time, participants: 3, easy: 1);
        var (first, second, third) = (session.Tokens[0], session.Tokens[1], session.Tokens[2]);
        await Engine.SubmitAnswerAsync(first, session.Question.QuestionId, 1);
        await Engine.SubmitAnswerAsync(third, session.Question.QuestionId, 2);
        _time.Advance(TimeSpan.FromMilliseconds(1_500));
        await Engine.SubmitAnswerAsync(second, session.Question.QuestionId, 1);
        await FinishAsync(session.SessionId);
        var late = (await Engine.JoinMasterclassAsync(session.JoinCode, null))!.Token;

        Assert.Equal(new MasterclassRank(1, 500, 3), await Engine.GetMasterclassRankAsync(await ParticipantIdAsync(first)));
        Assert.Equal(new MasterclassRank(2, 375, 3), await Engine.GetMasterclassRankAsync(await ParticipantIdAsync(second)));
        Assert.Equal(new MasterclassRank(3, 0, 3), await Engine.GetMasterclassRankAsync(await ParticipantIdAsync(third)));
        Assert.Null(await Engine.GetMasterclassRankAsync(await ParticipantIdAsync(late)));
        Assert.Null(await Engine.GetMasterclassRankAsync(-1));
    }

    [Fact]
    public async Task There_is_no_leaderboard_for_an_unknown_masterclass()
    {
        Assert.Null(await Engine.GetMasterclassLeaderboardAsync(-1));
    }

    // Runs out the running Question's time (every Answer here comes within its 3 seconds), reveals it and ends the Session.
    private async Task FinishAsync(int sessionId)
    {
        await Engine.RunOutQuestionTimeAsync(_time, sessionId);
        Assert.NotNull(await Engine.RevealQuestionAsync(sessionId));
        Assert.NotNull((await Engine.AdvanceSessionAsync(sessionId)).Ended);
    }

    private async Task<string> NicknameAsync(string token) => (await Engine.GetParticipantAsync(token))!.Nickname;

    private async Task<int> ParticipantIdAsync(string token) => (await Engine.GetParticipantAsync(token))!.Id;
}
