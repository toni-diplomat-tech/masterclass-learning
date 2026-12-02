using MasterclassQuiz.Api.Live;
using MasterclassQuiz.Api.Quiz;
using static MasterclassQuiz.Api.Quiz.AnswerState;
using static MasterclassQuiz.Tests.LiveMasterclassFixture;

namespace MasterclassQuiz.Tests;

/// <summary>
/// Live tracking through the live Masterclass module: a Host control screen watching a Masterclass gets a
/// snapshot at once, then one after the changes, at most every 250 ms; nobody watching means nothing is sent.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class LiveMasterclassTrackingTests(SqlServerFixture sqlServer) : IDisposable
{
    private static readonly TimeSpan Interval = TimeSpan.FromMilliseconds(250);
    private static readonly TimeSpan Tick = TimeSpan.FromMilliseconds(1);

    private readonly LiveMasterclassFixture _live = new(sqlServer);

    [Fact]
    public async Task A_screen_that_starts_watching_gets_one_snapshot_at_once()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        var joined = await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);

        _live.Live.WatchTracking(masterclass.Id, "host");

        var snapshot = await NextTrackingAsync();
        Assert.Equal((masterclass.Id, MasterclassStatus.Open, null), (snapshot.MasterclassId, snapshot.MasterclassStatus, snapshot.Session));
        Assert.Equal([joined!.Participant.Id], snapshot.Participants.Select(p => p.ParticipantId));
        await AssertNoTrackingAsync();
        await AssertLoopIdleAsync();
    }

    [Fact]
    public async Task A_burst_of_changes_sends_one_snapshot_per_interval_and_always_the_last_change()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        _live.Live.WatchTracking(masterclass.Id, "host");
        Assert.Empty((await NextTrackingAsync()).Participants);

        for (var i = 0; i < 3; i++)
        {
            await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        }
        await AssertNoTrackingAsync();
        await _live.Time.AdvanceWhenTimerWaitsAsync(Interval - Tick);
        await AssertNoTrackingAsync();
        _live.Time.Advance(Tick);

        Assert.Equal(3, (await NextTrackingAsync()).Participants.Count);
        await AssertNoTrackingAsync();

        // Still within the interval of that snapshot: the next change waits for it to pass.
        await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        await AssertNoTrackingAsync();
        await _live.Time.AdvanceWhenTimerWaitsAsync(Interval);
        Assert.Equal(4, (await NextTrackingAsync()).Participants.Count);

        // Quiet for an interval: the next change goes out at once.
        _live.Time.Advance(Interval);
        await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        Assert.Equal(5, (await NextTrackingAsync()).Participants.Count);
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task Without_a_watching_screen_nothing_is_sent()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        _live.Live.WatchTracking(masterclass.Id, "host");
        await NextTrackingAsync();
        _live.Live.ConnectionClosed("host");

        _live.Time.Advance(Interval);
        await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        await _live.Live.CloseMasterclassAsync(masterclass.Id);

        await AssertNoTrackingAsync();
        await AssertLoopIdleAsync();
    }

    [Fact]
    public async Task Every_step_of_a_session_and_the_close_send_a_snapshot()
    {
        var ready = await ReadySessionFixture.PrepareAsync(_live.Engine, _live.Database, _live.Time, participants: 1, easy: 2);
        _live.Live.WatchTracking(ready.MasterclassId, "host");
        Assert.Null((await NextTrackingAsync()).Session);

        _live.Time.Advance(Interval);
        Assert.Empty(await _live.Live.StartSessionAsync(ready.MasterclassId, ready.WorkshopId, ready.Mix));
        var started = await NextTrackingAsync();
        Assert.Equal([[Waiting, NotAsked]], Cells(started));

        _live.Time.Advance(Interval);
        var question = (await _live.Engine.GetStartedQuestionAsync(started.Session!.SessionId))!;
        Assert.Equal(AnswerResult.Accepted, await _live.Live.SubmitAnswerAsync(ready.Tokens[0], question.QuestionId, 1));
        Assert.Equal([[Answered, NotAsked]], Cells(await NextTrackingAsync()));

        await _live.Time.AdvanceWhenTimerWaitsAsync(AnswersClose);
        Assert.Equal([[Correct, NotAsked]], Cells(await NextTrackingAsync()));

        await _live.Time.AdvanceWhenTimerWaitsAsync(RevealPause);
        Assert.Equal([[Correct, Waiting]], Cells(await NextTrackingAsync()));

        await _live.Time.AdvanceWhenTimerWaitsAsync(AnswersClose);
        Assert.Equal([[Correct, TimedOut]], Cells(await NextTrackingAsync()));

        await _live.Time.AdvanceWhenTimerWaitsAsync(RevealPause);
        var ended = await NextTrackingAsync();
        Assert.True(ended.Session!.Ended);

        _live.Time.Advance(Interval);
        Assert.True((await _live.Live.CloseMasterclassAsync(ready.MasterclassId)).Succeeded);
        Assert.Equal(MasterclassStatus.Closed, (await NextTrackingAsync()).MasterclassStatus);
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task A_closed_masterclass_sends_one_final_snapshot_then_stops_and_a_later_screen_gets_it_too()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        _live.Live.WatchTracking(masterclass.Id, "host");
        await NextTrackingAsync();
        _live.Time.Advance(Interval);

        await _live.Live.CloseMasterclassAsync(masterclass.Id);

        Assert.Equal(MasterclassStatus.Closed, (await NextTrackingAsync()).MasterclassStatus);
        await AssertLoopIdleAsync();
        _live.Time.Advance(TimeSpan.FromMinutes(1));
        await AssertNoTrackingAsync();

        _live.Live.WatchTracking(masterclass.Id, "later");

        Assert.Equal(MasterclassStatus.Closed, (await NextTrackingAsync()).MasterclassStatus);
        await AssertLoopIdleAsync();
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task The_loop_stops_when_the_last_watching_screen_leaves()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        _live.Live.WatchTracking(masterclass.Id, "laptop");
        await NextTrackingAsync();
        _live.Live.WatchTracking(masterclass.Id, "phone");
        _live.Live.ConnectionClosed("laptop");
        await _live.Time.AdvanceWhenTimerWaitsAsync(Interval);
        await NextTrackingAsync();

        await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        await _live.Time.WaitForTimerAsync(); // the next snapshot waits out the interval
        _live.Live.ConnectionClosed("phone");

        await AssertLoopIdleAsync();
        _live.Time.Advance(TimeSpan.FromMinutes(1));
        await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task A_failed_send_is_tried_again_after_the_interval()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        _live.Broadcasts.Fail(QuizHub.TrackingUpdated);

        _live.Live.WatchTracking(masterclass.Id, "host");
        await _live.Time.WaitForTimerAsync();
        _live.Broadcasts.Recover(QuizHub.TrackingUpdated);
        await AssertNoTrackingAsync();
        _live.Time.Advance(Interval);

        Assert.Equal(masterclass.Id, (await NextTrackingAsync()).MasterclassId);
        await AssertNoTrackingAsync();
    }

    public void Dispose() => _live.Dispose();

    private static List<List<AnswerState>> Cells(LiveTracking tracking) =>
        tracking.Participants.Select(p => p.Cells.Select(c => c.State).ToList()).ToList();

    // The next Live tracking snapshot, skipping the Masterclass's other broadcasts.
    private async Task<LiveTracking> NextTrackingAsync()
    {
        while (true)
        {
            var heard = await _live.Broadcasts.NextAsync();
            if (heard.Message == QuizHub.TrackingUpdated)
            {
                return Assert.IsType<LiveTracking>(heard.Payload);
            }
        }
    }

    // Fails if a snapshot is waiting or arrives within a short window; other broadcasts are skipped.
    private async Task AssertNoTrackingAsync()
    {
        try
        {
            while (true)
            {
                var heard = await _live.Broadcasts.NextAsync(RecordedBroadcasts.DefaultQuietWindow);
                Assert.NotEqual(QuizHub.TrackingUpdated, heard.Message);
            }
        }
        catch (TimeoutException)
        {
        }
    }

    // No delay is pending on the clock: no tracking loop waits out an interval (and no Session runs).
    private async Task AssertLoopIdleAsync() =>
        await Assert.ThrowsAsync<TimeoutException>(() => _live.Time.WaitForTimerAsync(TimeSpan.FromMilliseconds(200)));
}
