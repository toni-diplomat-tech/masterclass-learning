namespace MasterclassQuiz.Api.Live;

/// <summary>
/// Which Participants are Connected: an in-memory map of hub connections to Participants. A Participant is
/// Connected while at least one of their connections is open, and for <see cref="Grace"/> after the last one
/// closed, so a reload never shows them Offline. Nothing is stored, so after a restart everyone is Offline
/// until their screen connects again; this assumes a single backend instance (ADR 0001). Being Connected or
/// Offline never affects Answers. Each time a Participant becomes Connected or Offline it reports their
/// Masterclass's id to <paramref name="changed"/>, so Live tracking follows. Internal to the
/// <see cref="LiveMasterclass"/> module, beside <see cref="TrackingLoop"/>; the grace runs on the module's
/// <see cref="TimeProvider"/>.
/// </summary>
internal sealed class ConnectionMap(TimeProvider timeProvider, Action<int> changed)
{
    /// <summary>How long a Participant stays Connected after their last connection closed.</summary>
    public static readonly TimeSpan Grace = TimeSpan.FromSeconds(5);

    private readonly Lock _gate = new();
    private readonly Dictionary<int, Presence> _participants = [];
    private readonly Dictionary<string, HashSet<int>> _connections = [];

    /// <summary>
    /// The open connection is a screen of the Participant. A connection that has already closed
    /// (<paramref name="connectionClosed"/> cancelled) is not registered, and one that closes later is
    /// removed then, even if its close overtook this call.
    /// </summary>
    public void Connected(int masterclassId, int participantId, string connectionId, CancellationToken connectionClosed)
    {
        bool cameOnline;
        bool newConnection;
        lock (_gate)
        {
            if (connectionClosed.IsCancellationRequested)
            {
                return;
            }
            cameOnline = !_participants.TryGetValue(participantId, out var presence);
            if (presence is null)
            {
                presence = new Presence(masterclassId);
                _participants.Add(participantId, presence);
            }
            presence.Connections.Add(connectionId);
            presence.Grace?.Timer?.Dispose();
            presence.Grace = null;

            newConnection = !_connections.TryGetValue(connectionId, out var participants);
            if (participants is null)
            {
                participants = [];
                _connections.Add(connectionId, participants);
            }
            participants.Add(participantId);
        }
        if (newConnection)
        {
            // Runs at once if the connection closed since the check above.
            connectionClosed.Register(() => Closed(connectionId));
        }
        if (cameOnline)
        {
            changed(masterclassId);
        }
    }

    /// <summary>
    /// The connection closed. A Participant left without an open connection turns Offline once
    /// <see cref="Grace"/> has passed without a new one. Closing an unknown or already closed connection
    /// does nothing.
    /// </summary>
    public void Closed(string connectionId)
    {
        lock (_gate)
        {
            if (!_connections.Remove(connectionId, out var participants))
            {
                return;
            }
            foreach (var participantId in participants)
            {
                var presence = _participants[participantId];
                if (presence.Connections.Remove(connectionId) && presence.Connections.Count == 0)
                {
                    StartGrace(participantId, presence);
                }
            }
        }
    }

    /// <summary>Whether the Participant is Connected now (an open connection, or still within the grace).</summary>
    public bool IsConnected(int participantId)
    {
        lock (_gate)
        {
            return _participants.ContainsKey(participantId);
        }
    }

    // Under the lock. The timer's callback takes the lock too, so it runs only once Grace is set.
    private void StartGrace(int participantId, Presence presence)
    {
        var grace = new GraceTimer();
        grace.Timer = timeProvider.CreateTimer(_ => GraceOver(participantId, presence, grace), null, Grace, Timeout.InfiniteTimeSpan);
        presence.Grace = grace;
    }

    private void GraceOver(int participantId, Presence presence, GraceTimer grace)
    {
        lock (_gate)
        {
            grace.Timer?.Dispose();
            // A reconnect inside the grace cancels the timer, but it may fire anyway: only the current one counts.
            if (presence.Grace != grace || !_participants.Remove(participantId))
            {
                return;
            }
        }
        changed(presence.MasterclassId);
    }

    private sealed class GraceTimer
    {
        public ITimer? Timer { get; set; }
    }

    // A Participant with an open connection, or within the grace after their last one closed. Guarded by _gate.
    private sealed class Presence(int masterclassId)
    {
        public int MasterclassId { get; } = masterclassId;

        public HashSet<string> Connections { get; } = [];

        public GraceTimer? Grace { get; set; }
    }
}
