using System.Net.Http.Json;
using System.Text.Json.Nodes;
using System.Threading.Channels;
using MasterclassQuiz.Api.HostAuth;
using MasterclassQuiz.Api.Participants;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;

namespace MasterclassQuiz.Tests;

/// <summary>
/// What the hub owns for Live tracking: only the Host can watch it, and <c>TrackingUpdated</c> reaches only
/// the connections that called <c>WatchTracking</c>, never a phone or a screen that only watches the
/// Masterclass. What the snapshots hold and when they go out is covered by the module and engine tests.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public sealed class TrackingHubTests(SqlServerFixture sqlServer) : IDisposable
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private readonly WebApplicationFactory<Program> _app = new BackendFactory(sqlServer, HostPassword.Hash(HostClient.Password));

    [Fact]
    public async Task Tracking_reaches_the_host_control_screen_and_no_other_connection()
    {
        var (host, hostCookie) = await LoggedInHostAsync();
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(host, sqlServer.Connection);
        var phoneCookie = await JoinAsync(joinCode);

        await using var controlScreen = Connect(hostCookie);
        var onControlScreen = Listen(controlScreen);
        await controlScreen.StartAsync();
        await using var projector = Connect(hostCookie);
        var onProjector = Listen(projector);
        await projector.StartAsync();
        await using var phone = Connect(phoneCookie);
        var onPhone = Listen(phone);
        await phone.StartAsync();

        Assert.True(await controlScreen.InvokeAsync<bool>("WatchTracking", id));
        Assert.NotNull(await controlScreen.InvokeAsync<JsonObject?>("GetCurrentState", id));
        await projector.InvokeAsync<JsonObject>("WatchMasterclass", id);
        Assert.NotNull(await phone.InvokeAsync<JsonObject?>("GetCurrentState", id));
        await phone.InvokeAsync<JsonObject?>("WatchAsParticipant");

        var first = await NextAsync(onControlScreen, "TrackingUpdated");
        Assert.Equal(id, (int)first["masterclassId"]!);
        await JoinAsync(joinCode);

        // Everyone hears the join; only the control screen gets a snapshot with both Participants.
        foreach (var screen in new[] { onControlScreen, onProjector, onPhone })
        {
            Assert.Equal(2, (int)(await NextAsync(screen, "ParticipantCountUpdated"))["participants"]!);
        }
        var latest = first;
        while (latest["participants"]!.AsArray().Count < 2)
        {
            latest = await NextAsync(onControlScreen, "TrackingUpdated");
        }
        await Task.Delay(TimeSpan.FromMilliseconds(500));
        foreach (var screen in new[] { onProjector, onPhone })
        {
            while (screen.TryRead(out var heard))
            {
                Assert.NotEqual("TrackingUpdated", heard.Name);
            }
        }
    }

    [Fact]
    public async Task Only_the_host_can_watch_tracking()
    {
        var (host, _) = await LoggedInHostAsync();
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(host, sqlServer.Connection);
        await using var stranger = Connect(cookie: null);
        await stranger.StartAsync();
        await using var phone = Connect(await JoinAsync(joinCode));
        await phone.StartAsync();

        await Assert.ThrowsAsync<HubException>(() => stranger.InvokeAsync<bool>("WatchTracking", id));
        await Assert.ThrowsAsync<HubException>(() => phone.InvokeAsync<bool>("WatchTracking", id));
    }

    [Fact]
    public async Task Watching_an_unknown_masterclass_says_so()
    {
        var (_, hostCookie) = await LoggedInHostAsync();
        await using var controlScreen = Connect(hostCookie);
        await controlScreen.StartAsync();

        Assert.False(await controlScreen.InvokeAsync<bool>("WatchTracking", -1));
    }

    [Fact]
    public async Task A_participant_screen_that_connects_and_closes_reaches_the_module()
    {
        var (host, hostCookie) = await LoggedInHostAsync();
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(host, sqlServer.Connection);
        var phoneCookie = await JoinAsync(joinCode);
        await using var controlScreen = Connect(hostCookie);
        var onControlScreen = Listen(controlScreen);
        await controlScreen.StartAsync();
        Assert.True(await controlScreen.InvokeAsync<bool>("WatchTracking", id));
        Assert.False(ConnectedIn(await NextAsync(onControlScreen, "TrackingUpdated")).Single());

        await using var phone = Connect(phoneCookie);
        await phone.StartAsync();
        Assert.NotNull(await phone.InvokeAsync<JsonObject?>("GetCurrentState", id));
        await NextSnapshotAsync(onControlScreen, connected => connected.Single());

        await phone.StopAsync();
        await NextSnapshotAsync(onControlScreen, connected => !connected.Single()); // after the 5 s grace
    }

    [Fact]
    public async Task A_host_screen_never_makes_the_browsers_participant_connected_but_play_does()
    {
        var (host, hostCookie) = await LoggedInHostAsync();
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(host, sqlServer.Connection);
        var bothCookies = $"{hostCookie}; {await JoinAsync(joinCode)}";

        await using var controlScreen = Connect(bothCookies);
        var onControlScreen = Listen(controlScreen);
        await controlScreen.StartAsync();
        Assert.True(await controlScreen.InvokeAsync<bool>("WatchTracking", id));
        Assert.NotNull((await controlScreen.InvokeAsync<JsonObject?>("GetCurrentState", id))!["participant"]);
        await using var projector = Connect(bothCookies);
        await projector.StartAsync();
        await projector.InvokeAsync<JsonObject>("WatchMasterclass", id);
        Assert.NotNull((await projector.InvokeAsync<JsonObject?>("GetCurrentState", id))!["participant"]);

        // Someone else joins: the snapshot with them still shows the Host's browser Offline.
        await JoinAsync(joinCode);
        await NextSnapshotAsync(onControlScreen, connected => connected.SequenceEqual([false, false]));

        await using var play = Connect(bothCookies);
        await play.StartAsync();
        Assert.NotNull(await play.InvokeAsync<JsonObject?>("GetCurrentState", id));
        await NextSnapshotAsync(onControlScreen, connected => connected.SequenceEqual([true, false]));
    }

    // Each Participant's Connected in a snapshot, in join order.
    private static List<bool> ConnectedIn(JsonObject snapshot) =>
        snapshot["participants"]!.AsArray().Select(p => (bool)p!["connected"]!).ToList();

    // Waits for a snapshot whose Connected values match; earlier ones may still be on their way.
    private static async Task NextSnapshotAsync(ChannelReader<(string Name, JsonObject Message)> messages, Func<List<bool>, bool> matches)
    {
        while (!matches(ConnectedIn(await NextAsync(messages, "TrackingUpdated"))))
        {
        }
    }

    private static async Task<JsonObject> NextAsync(ChannelReader<(string Name, JsonObject Message)> messages, string name)
    {
        while (true)
        {
            var (received, message) = await messages.ReadAsync().AsTask().WaitAsync(Timeout);
            if (received == name)
            {
                return message;
            }
        }
    }

    // Every message the connection hears that matters here, by name, in order.
    private static ChannelReader<(string Name, JsonObject Message)> Listen(HubConnection connection)
    {
        var messages = Channel.CreateUnbounded<(string, JsonObject)>();
        foreach (var name in new[] { "TrackingUpdated", "ParticipantCountUpdated" })
        {
            connection.On<JsonObject>(name, message => messages.Writer.TryWrite((name, message)));
        }
        return messages.Reader;
    }

    private async Task<string> JoinAsync(string joinCode)
    {
        var client = _app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var join = await client.PostAsJsonAsync("/api/participants/join", new { joinCode });
        join.EnsureSuccessStatusCode();
        return join.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith(ParticipantEndpoints.CookieName + "=")).Split(';')[0];
    }

    private async Task<(HttpClient Client, string Cookie)> LoggedInHostAsync()
    {
        var client = _app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var login = await client.PostAsJsonAsync("/api/host/login", new { password = HostClient.Password });
        login.EnsureSuccessStatusCode();
        var cookie = login.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith(HostSession.CookieName + "=")).Split(';')[0];
        client.DefaultRequestHeaders.Add("Cookie", cookie);
        return (client, cookie);
    }

    // Long polling: the in-memory test server has no WebSockets for the client to use.
    private HubConnection Connect(string? cookie) => new HubConnectionBuilder()
        .WithUrl(new Uri(_app.Server.BaseAddress, "/hubs/quiz"), options =>
        {
            options.HttpMessageHandlerFactory = _ => _app.Server.CreateHandler();
            options.Transports = HttpTransportType.LongPolling;
            if (cookie is not null)
            {
                options.Headers["Cookie"] = cookie;
            }
        })
        .Build();

    public void Dispose() => _app.Dispose();
}
