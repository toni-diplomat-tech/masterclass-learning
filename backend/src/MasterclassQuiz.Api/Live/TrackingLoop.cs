using MasterclassQuiz.Api.Quiz;

namespace MasterclassQuiz.Api.Live;

/// <summary>
/// Sends Live tracking to the Host control screens watching a Masterclass, as whole snapshots
/// (<see cref="IMasterclassBroadcasts.TrackingUpdatedAsync"/>). A change only marks the Masterclass as
/// changed (<see cref="Changed"/>); one loop per watched Masterclass then reads the latest snapshot from the
/// Quiz engine and sends it: at once when the last one went out at least <see cref="Interval"/> ago,
/// otherwise once that much time has passed, so a burst of changes sends at most one snapshot per
/// interval and the last change is always sent. Sends never cross. A failed read or send is logged and
/// tried again after the interval. With nobody watching, nothing is read or sent and no loop runs.
/// Once it has sent a Closed Masterclass's snapshot, the loop stops; a screen that starts watching later
/// gets that final snapshot too. Internal to the <see cref="LiveMasterclass"/> module, beside
/// <see cref="SessionRunner"/>; timing uses the module's <see cref="TimeProvider"/>. Watching is kept in
/// memory per connection, which assumes a single backend instance (ADR 0001). Each Participant in a snapshot
/// is Connected or Offline as <paramref name="isConnected"/> says when it is read.
/// </summary>
internal sealed class TrackingLoop(
    QuizEngine engine,
    IMasterclassBroadcasts broadcasts,
    TimeProvider timeProvider,
    IHostApplicationLifetime lifetime,
    ILogger logger,
    Func<int, bool> isConnected)
{
    /// <summary>The shortest time between two snapshots of one Masterclass.</summary>
    public static readonly TimeSpan Interval = TimeSpan.FromMilliseconds(250);

    private readonly Lock _gate = new();
    private readonly Dictionary<int, Watched> _watched = [];

    /// <summary>
    /// The connection is a Host control screen watching the Masterclass. Marks it as changed, so the
    /// watcher gets a snapshot through the loop (also after a reconnect, or once the Masterclass is Closed).
    /// </summary>
    public void Watch(int masterclassId, string connectionId)
    {
        lock (_gate)
        {
            if (!_watched.TryGetValue(masterclassId, out var watched))
            {
                watched = new Watched();
                _watched.Add(masterclassId, watched);
            }
            watched.Connections.Add(connectionId);
        }
        Changed(masterclassId);
    }

    /// <summary>
    /// The connection closed: it watches nothing any more. A Masterclass nobody watches now stops its loop,
    /// even while it waits out the interval.
    /// </summary>
    public void ConnectionClosed(string connectionId)
    {
        lock (_gate)
        {
            foreach (var (masterclassId, watched) in _watched.ToList())
            {
                if (watched.Connections.Remove(connectionId) && watched.Connections.Count == 0)
                {
                    _watched.Remove(masterclassId);
                    // Under the lock, so the loop can't have disposed it; its awaits always yield, so none
                    // of its code runs inside Cancel.
                    watched.Loop?.Cancel();
                }
            }
        }
    }

    /// <summary>
    /// Something in the Masterclass's Live tracking may have changed. Starts its loop if a screen watches it
    /// and none runs; does nothing when nobody watches.
    /// </summary>
    public void Changed(int masterclassId)
    {
        lock (_gate)
        {
            if (!_watched.TryGetValue(masterclassId, out var watched))
            {
                return;
            }
            watched.Changed = true;
            watched.Wake?.TrySetResult();
            if (watched.Loop is null)
            {
                var loop = CancellationTokenSource.CreateLinkedTokenSource(lifetime.ApplicationStopping);
                watched.Loop = loop;
                _ = Task.Run(() => RunAsync(masterclassId, watched, loop));
            }
        }
    }

    private async Task RunAsync(int masterclassId, Watched watched, CancellationTokenSource loop)
    {
        var stopping = loop.Token;
        try
        {
            while (true)
            {
                Task? wake = null;
                lock (_gate)
                {
                    if (!watched.Changed)
                    {
                        watched.Wake = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
                        wake = watched.Wake.Task;
                    }
                }
                if (wake is not null)
                {
                    await wake.WaitAsync(stopping).ConfigureAwait(ConfigureAwaitOptions.ForceYielding);
                    continue;
                }

                var wait = watched.LastSentAt + Interval - timeProvider.GetUtcNow();
                if (wait > TimeSpan.Zero)
                {
                    await Task.Delay(wait, timeProvider, stopping).ConfigureAwait(ConfigureAwaitOptions.ForceYielding);
                }

                lock (_gate)
                {
                    watched.Changed = false; // a change from here on is read next time
                }
                if (await SendAsync(masterclassId, watched, stopping) == Sent.Final)
                {
                    lock (_gate)
                    {
                        if (!watched.Changed)
                        {
                            watched.Loop = null; // a later change or watcher starts a new loop
                            return;
                        }
                    }
                }
            }
        }
        catch (OperationCanceledException) when (stopping.IsCancellationRequested)
        {
        }
        finally
        {
            lock (_gate)
            {
                if (watched.Loop == loop)
                {
                    watched.Loop = null;
                }
            }
            loop.Dispose();
        }
    }

    // Reads the snapshot and sends it. A failure marks the Masterclass as changed again, to try once more.
    private async Task<Sent> SendAsync(int masterclassId, Watched watched, CancellationToken stopping)
    {
        watched.LastSentAt = timeProvider.GetUtcNow();
        try
        {
            if (await engine.GetLiveTrackingAsync(masterclassId, stopping) is not { } read)
            {
                return Sent.Final; // no such Masterclass (any more): nothing to send
            }
            var snapshot = read with
            {
                Participants = [.. read.Participants.Select(p => p with { Connected = isConnected(p.ParticipantId) })],
            };
            await broadcasts.TrackingUpdatedAsync(snapshot, stopping);
            return snapshot.MasterclassStatus == MasterclassStatus.Closed ? Sent.Final : Sent.Snapshot;
        }
        catch (Exception ex) when (!stopping.IsCancellationRequested)
        {
            logger.LogError(ex, "Sending Live tracking of Masterclass {MasterclassId} failed; retrying", masterclassId);
            lock (_gate)
            {
                watched.Changed = true;
            }
            return Sent.Failed;
        }
    }

    private enum Sent
    {
        Snapshot,
        Final,
        Failed,
    }

    // One watched Masterclass. Guarded by _gate, except LastSentAt, which only its loop touches.
    private sealed class Watched
    {
        public HashSet<string> Connections { get; } = [];

        public bool Changed { get; set; }

        public TaskCompletionSource? Wake { get; set; }

        public CancellationTokenSource? Loop { get; set; }

        public DateTimeOffset LastSentAt { get; set; } = DateTimeOffset.MinValue;
    }
}
