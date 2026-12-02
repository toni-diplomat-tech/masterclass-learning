using MasterclassQuiz.Api.Live;
using MasterclassQuiz.Api.Quiz;

namespace MasterclassQuiz.Tests;

/// <summary>
/// Connected and Offline in Live tracking, through the live Masterclass module: a Participant is Connected
/// while one of their screens is open, and turns Offline 5 s after the last one closed. Each change goes out
/// as a snapshot to the watching Host control screen.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class LiveMasterclassConnectedTests(SqlServerFixture sqlServer) : IDisposable
{
    private static readonly TimeSpan Interval = TimeSpan.FromMilliseconds(250);
    private static readonly TimeSpan Grace = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan Tick = TimeSpan.FromMilliseconds(1);

    private readonly LiveMasterclassFixture _live = new(sqlServer);
    private readonly CancellationTokenSource _phone = new();
    private readonly CancellationTokenSource _tablet = new();

    [Fact]
    public async Task A_participant_is_offline_until_a_screen_of_theirs_connects()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();

        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);

        Assert.True(Connected(await NextTrackingAsync(), participantId));
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task A_second_connection_changes_nothing_and_closing_one_of_two_leaves_them_connected()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);
        await NextTrackingAsync();
        _live.Time.Advance(Interval);

        _live.Live.ParticipantConnected(masterclassId, participantId, "tablet", _tablet.Token);
        await AssertNoTrackingAsync();
        _live.Live.ConnectionClosed("phone");
        _live.Time.Advance(Grace + Grace);

        await AssertNoTrackingAsync();
        Assert.True(Connected(await ReloadedSnapshotAsync(masterclassId), participantId));
    }

    [Fact]
    public async Task The_last_connection_closing_turns_them_offline_after_the_grace_and_not_before()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);
        await NextTrackingAsync();
        _live.Time.Advance(Interval);

        _live.Live.ConnectionClosed("phone");
        _live.Time.Advance(Grace - Tick);
        await AssertNoTrackingAsync();
        Assert.True(Connected(await ReloadedSnapshotAsync(masterclassId), participantId));

        _live.Time.Advance(Tick);
        await _live.Time.AdvanceWhenTimerWaitsAsync(Interval); // the snapshot just sent: the next waits it out
        Assert.False(Connected(await NextTrackingAsync(), participantId));
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task A_reconnect_inside_the_grace_never_shows_them_offline()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);
        await NextTrackingAsync();
        _live.Time.Advance(Interval);

        _live.Live.ConnectionClosed("phone");
        _live.Time.Advance(Grace - Tick);
        _live.Live.ParticipantConnected(masterclassId, participantId, "reloaded phone", _tablet.Token);
        _live.Time.Advance(Grace + Grace);

        await AssertNoTrackingAsync();
        Assert.True(Connected(await ReloadedSnapshotAsync(masterclassId), participantId));
    }

    [Fact]
    public async Task A_participant_who_reconnects_after_the_grace_is_connected_again()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);
        await NextTrackingAsync();
        _live.Live.ConnectionClosed("phone");
        _live.Time.Advance(Grace);
        Assert.False(Connected(await NextTrackingAsync(), participantId));
        _live.Time.Advance(Interval);

        _live.Live.ParticipantConnected(masterclassId, participantId, "reconnected phone", _tablet.Token);

        Assert.True(Connected(await NextTrackingAsync(), participantId));
    }

    [Fact]
    public async Task A_close_that_overtakes_the_registration_does_not_leave_it_registered()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();

        _phone.Cancel();
        _live.Live.ConnectionClosed("phone");
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);

        await AssertNoTrackingAsync();
        _live.Time.Advance(Interval);
        Assert.False(Connected(await ReloadedSnapshotAsync(masterclassId), participantId));
    }

    [Fact]
    public async Task A_connection_that_closes_after_registering_counts_as_closed_even_before_the_hub_says_so()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);
        await NextTrackingAsync();
        _live.Time.Advance(Interval);

        _phone.Cancel();
        _live.Time.Advance(Grace);

        Assert.False(Connected(await NextTrackingAsync(), participantId));
        _live.Live.ConnectionClosed("phone"); // the hub's own word comes later and changes nothing
        await AssertNoTrackingAsync();
    }

    [Fact]
    public async Task After_a_restart_everyone_is_offline_until_their_phone_reconnects()
    {
        var (masterclassId, participantId) = await WatchedParticipantAsync();
        _live.Live.ParticipantConnected(masterclassId, participantId, "phone", _phone.Token);
        await NextTrackingAsync();

        using var restarted = new LiveMasterclassFixture(sqlServer);
        restarted.Live.WatchTracking(masterclassId, "host");
        var afterRestart = await restarted.Broadcasts.NextAsync<LiveTracking>(QuizHub.TrackingUpdated);
        Assert.False(Connected(afterRestart, participantId));

        restarted.Time.Advance(Interval);
        restarted.Live.ParticipantConnected(masterclassId, participantId, "reconnected phone", _tablet.Token);
        Assert.True(Connected(await restarted.Broadcasts.NextAsync<LiveTracking>(QuizHub.TrackingUpdated), participantId));
    }

    public void Dispose()
    {
        _live.Dispose();
        _phone.Dispose();
        _tablet.Dispose();
    }

    private static bool Connected(LiveTracking tracking, int participantId) =>
        tracking.Participants.Single(p => p.ParticipantId == participantId).Connected;

    // An Open Masterclass with one Participant, Offline, watched by a Host control screen whose first
    // snapshot is taken and an interval ago, so the next change goes out at once.
    private async Task<(int MasterclassId, int ParticipantId)> WatchedParticipantAsync()
    {
        var masterclass = await _live.OpenMasterclassAsync();
        var joined = await _live.Live.JoinMasterclassAsync(masterclass.JoinCode!, null);
        _live.Live.WatchTracking(masterclass.Id, "host");
        var first = await NextTrackingAsync();
        Assert.False(Connected(first, joined!.Participant.Id));
        _live.Time.Advance(Interval);
        return (masterclass.Id, joined.Participant.Id);
    }

    // The Host control screen reconnects, which sends it the snapshot as it stands now.
    private async Task<LiveTracking> ReloadedSnapshotAsync(int masterclassId)
    {
        _live.Live.WatchTracking(masterclassId, "host");
        return await NextTrackingAsync();
    }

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
}
