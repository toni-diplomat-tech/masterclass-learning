using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using MasterclassQuiz.Api.HostAuth;
using MasterclassQuiz.Api.Quiz;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

[Collection(nameof(SqlServerCollection))]
public sealed class ParticipantApiTests(SqlServerFixture sqlServer) : IDisposable
{
    private readonly WebApplicationFactory<Program> _app = new BackendFactory(sqlServer, HostPassword.Hash(HostClient.Password));

    [Fact]
    public async Task Joining_sets_an_http_only_cookie_and_answers_with_the_nickname()
    {
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(await HostClient.LoggedInAsync(_app), sqlServer.Connection);
        var phone = _app.CreateClient();

        var join = await phone.PostAsJsonAsync("/api/participants/join", new { joinCode });

        Assert.Equal(HttpStatusCode.OK, join.StatusCode);
        var joined = (await join.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal((id, "Dev team 2026", "Open"), ((int)joined["masterclassId"]!, (string?)joined["masterclassName"], (string?)joined["masterclassStatus"]));
        Assert.Matches("^[A-Z][a-z]+ [A-Z][a-z]+$", (string?)joined["nickname"]);
        Assert.Null(joined["token"]);
        var cookie = Assert.Single(join.Headers.GetValues("Set-Cookie"), c => c.StartsWith("mq_participant="));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task The_cookie_brings_back_the_same_participant()
    {
        var (_, joinCode) = await HostClient.OpenMasterclassAsync(await HostClient.LoggedInAsync(_app), sqlServer.Connection);
        var phone = _app.CreateClient();
        var joined = await (await phone.PostAsJsonAsync("/api/participants/join", new { joinCode })).Content.ReadFromJsonAsync<JsonObject>();

        var me = await phone.GetFromJsonAsync<JsonObject>("/api/participants/me");
        var joinedAgain = await (await phone.PostAsJsonAsync("/api/participants/join", new { joinCode })).Content.ReadFromJsonAsync<JsonObject>();

        Assert.Equal(((int)joined!["id"]!, (string?)joined["nickname"]), ((int)me!["id"]!, (string?)me["nickname"]));
        Assert.Equal(((int)joined["id"]!, (string?)joined["nickname"]), ((int)joinedAgain!["id"]!, (string?)joinedAgain["nickname"]));
    }

    [Fact]
    public async Task Without_a_known_cookie_there_is_no_participant()
    {
        var phone = _app.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.GetAsync("/api/participants/me")).StatusCode);

        var request = new HttpRequestMessage(HttpMethod.Get, "/api/participants/me");
        request.Headers.Add("Cookie", "mq_participant=made-up");
        Assert.Equal(HttpStatusCode.Unauthorized, (await phone.SendAsync(request)).StatusCode);
    }

    [Fact]
    public async Task A_join_code_of_no_open_masterclass_is_refused()
    {
        var phone = _app.CreateClient();

        var join = await phone.PostAsJsonAsync("/api/participants/join", new { joinCode = "abc" });

        Assert.Equal(HttpStatusCode.NotFound, join.StatusCode);
        var problem = await join.Content.ReadFromJsonAsync<JsonObject>();
        Assert.Equal("No open Masterclass has this Join code.", (string?)problem!["title"]);
        Assert.False(join.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task A_participant_gets_their_rank_on_the_masterclass_leaderboard()
    {
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(await HostClient.LoggedInAsync(_app), sqlServer.Connection);
        var phone = _app.CreateClient();
        var join = await phone.PostAsJsonAsync("/api/participants/join", new { joinCode });
        var token = Assert.Single(join.Headers.GetValues("Set-Cookie"), c => c.StartsWith("mq_participant="))
            .Split(';')[0]["mq_participant=".Length..];
        Assert.Equal(HttpStatusCode.NotFound, (await phone.GetAsync("/api/participants/me/rank")).StatusCode);

        // The only Participant answers the first Workshop's one Easy Question correctly the moment it starts
        // (the clock stands still), so it scores the full 500; it is revealed once its time runs out.
        var time = new FakeTimeProvider(TimeProvider.System.GetUtcNow());
        var engine = new QuizEngine(sqlServer.Connection, time);
        var workshopId = await engine.WorkshopIdAsync(id, SessionFiles.WorkshopSlug);
        var started = await engine.StartSessionAsync(id, workshopId, new DifficultyCounts(1, 0, 0));
        Assert.Equal(AnswerResult.Accepted, (await engine.SubmitAnswerAsync(token, started.Session!.FirstQuestion.QuestionId, 1)).Result);
        time.Advance(started.Session.FirstQuestion.Deadline - time.GetUtcNow().UtcDateTime + TimeSpan.FromMilliseconds(500));
        Assert.NotNull(await engine.RevealQuestionAsync(started.Session.Id));

        var rank = await phone.GetFromJsonAsync<JsonObject>("/api/participants/me/rank");

        Assert.Equal((1, 500, 1), ((int)rank!["rank"]!, (int)rank["points"]!, (int)rank["of"]!));
    }

    [Fact]
    public async Task Without_a_known_cookie_there_is_no_rank()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await _app.CreateClient().GetAsync("/api/participants/me/rank")).StatusCode);
    }

    public void Dispose() => _app.Dispose();
}
