using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using MasterclassQuiz.Api.HostAuth;
using MasterclassQuiz.Api.Quiz;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Time.Testing;

namespace MasterclassQuiz.Tests;

[Collection(nameof(SqlServerCollection))]
public sealed class HostMasterclassApiTests(SqlServerFixture sqlServer) : IDisposable
{
    private readonly WebApplicationFactory<Program> _app = new BackendFactory(sqlServer, HostPassword.Hash(HostClient.Password));

    [Fact]
    public async Task The_host_creates_a_draft_masterclass_and_sees_it_listed()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var courseId = await HostClient.ImportCourseAsync(client);

        var create = await client.PostAsJsonAsync("/api/host/masterclasses", new { courseId, name = "Dev team 2026" });
        var list = await client.GetFromJsonAsync<JsonArray>("/api/host/masterclasses");

        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var created = (await create.Content.ReadFromJsonAsync<JsonObject>())!;
        Assert.Equal(("Dev team 2026", "Draft", null), ((string?)created["name"], (string?)created["status"], (string?)created["joinCode"]));
        Assert.Equal($"/api/host/masterclasses/{(int)created["id"]!}", create.Headers.Location?.OriginalString);
        var listed = Assert.Single(list!, m => (int)m!["id"]! == (int)created["id"]!)!;
        Assert.Equal(("Testing Fundamentals", 0), ((string?)listed["courseTitle"], (int)listed["participants"]!));
    }

    [Fact]
    public async Task The_list_gives_each_masterclass_its_workshops_and_its_accuracy()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var draftId = await HostClient.CreateMasterclassAsync(client);
        var time = new FakeTimeProvider(new DateTimeOffset(2026, 3, 2, 10, 0, 0, TimeSpan.Zero));
        var engine = new QuizEngine(sqlServer.Connection, time, settings: new QuizSettings { RevealPauseSeconds = 0 });
        var session = await RunningSessionFixture.StartAsync(engine, sqlServer.Connection, time, participants: 1, easy: 1);
        Assert.Equal(AnswerResult.Accepted, (await engine.SubmitAnswerAsync(session.Tokens[0], session.Questions[0].QuestionId, 1)).Result);
        await engine.RunOutQuestionTimeAsync(time, session.SessionId);
        Assert.NotNull(await engine.RevealQuestionAsync(session.SessionId));
        await engine.AdvanceSessionAsync(session.SessionId);

        var list = (await client.GetFromJsonAsync<JsonArray>("/api/host/masterclasses"))!;

        var draft = list.Single(m => (int)m!["id"]! == draftId)!;
        Assert.Equal((2, null), (draft["workshops"]!.AsArray().Count, draft["accuracy"]));
        var ran = list.Single(m => (int)m!["id"]! == session.MasterclassId)!;
        Assert.Equal((1, 1, 100), ((int)ran["accuracy"]!["correct"]!, (int)ran["accuracy"]!["total"]!, (int)ran["accuracy"]!["percent"]!));
        // Each Workshop of the Masterclass, with the Accuracy of its ended Session.
        var workshops = ran["workshops"]!.AsArray();
        Assert.Equal([1, 2], workshops.Select(w => (int)w!["number"]!));
        Assert.Equal(100, (int)workshops[0]!["accuracy"]!["percent"]!);
        Assert.Null(workshops[1]!["accuracy"]);
    }

    [Fact]
    public async Task A_masterclass_without_a_name_is_answered_with_its_problems()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var courseId = await HostClient.ImportCourseAsync(client);

        var create = await client.PostAsJsonAsync("/api/host/masterclasses", new { courseId, name = "" });

        Assert.Equal(HttpStatusCode.BadRequest, create.StatusCode);
        var problem = await create.Content.ReadFromJsonAsync<JsonObject>();
        Assert.Equal(["The Masterclass needs a name."], problem!["problems"]!.AsArray().Select(p => (string?)p));
    }

    [Fact]
    public async Task The_host_opens_a_masterclass_and_gets_its_join_code()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var id = await HostClient.CreateMasterclassAsync(client);

        var open = await HostClient.OpenAsOnlyOpenMasterclassAsync(client, id, sqlServer.Connection);
        var masterclass = await client.GetFromJsonAsync<JsonObject>($"/api/host/masterclasses/{id}");

        Assert.Equal(HttpStatusCode.OK, open.StatusCode);
        Assert.Equal("Open", (string?)masterclass!["status"]);
        Assert.Matches("^[0-9]{6}$", (string?)masterclass["joinCode"]);
    }

    [Fact]
    public async Task The_host_closes_a_masterclass_and_its_join_code_stops_working()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var (id, joinCode) = await HostClient.OpenMasterclassAsync(client, sqlServer.Connection);

        var close = await client.PostAsync($"/api/host/masterclasses/{id}/close", null);
        var join = await _app.CreateClient().PostAsJsonAsync("/api/participants/join", new { joinCode });

        Assert.Equal(HttpStatusCode.OK, close.StatusCode);
        Assert.Equal("Closed", (string?)(await close.Content.ReadFromJsonAsync<JsonObject>())!["status"]);
        Assert.Equal(HttpStatusCode.NotFound, join.StatusCode);
    }

    [Fact]
    public async Task Closing_a_draft_is_answered_with_its_problems()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var id = await HostClient.CreateMasterclassAsync(client);

        var close = await client.PostAsync($"/api/host/masterclasses/{id}/close", null);

        Assert.Equal(HttpStatusCode.Conflict, close.StatusCode);
        var problem = await close.Content.ReadFromJsonAsync<JsonObject>();
        Assert.Equal(["Only an Open Masterclass can be closed."], problem!["problems"]!.AsArray().Select(p => (string?)p));
    }

    [Fact]
    public async Task Opening_a_masterclass_while_another_is_open_is_answered_with_the_one_to_close()
    {
        var client = await HostClient.LoggedInAsync(_app);
        await HostClient.OpenMasterclassAsync(client, sqlServer.Connection);
        var courseId = await HostClient.ImportCourseAsync(client);
        var create = await client.PostAsJsonAsync("/api/host/masterclasses", new { courseId, name = "QA team 2026" });
        var id = (int)(await create.Content.ReadFromJsonAsync<JsonObject>())!["id"]!;

        var open = await client.PostAsync($"/api/host/masterclasses/{id}/open", null);

        Assert.Equal(HttpStatusCode.Conflict, open.StatusCode);
        var problem = await open.Content.ReadFromJsonAsync<JsonObject>();
        Assert.Equal(["Close \"Dev team 2026\" first."], problem!["problems"]!.AsArray().Select(p => (string?)p));
        var masterclass = await client.GetFromJsonAsync<JsonObject>($"/api/host/masterclasses/{id}");
        Assert.Equal(("Draft", null), ((string?)masterclass!["status"], (string?)masterclass["joinCode"]));
    }

    [Fact]
    public async Task The_host_deletes_a_draft_masterclass_and_it_is_gone()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var id = await HostClient.CreateMasterclassAsync(client);

        var delete = await client.DeleteAsync($"/api/host/masterclasses/{id}");

        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/host/masterclasses/{id}")).StatusCode);
    }

    [Fact]
    public async Task Deleting_an_open_masterclass_is_answered_with_its_problems()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var (id, _) = await HostClient.OpenMasterclassAsync(client, sqlServer.Connection);

        var delete = await client.DeleteAsync($"/api/host/masterclasses/{id}");

        Assert.Equal(HttpStatusCode.Conflict, delete.StatusCode);
        var problem = await delete.Content.ReadFromJsonAsync<JsonObject>();
        Assert.Equal(["An Open Masterclass can't be deleted; close it first."], problem!["problems"]!.AsArray().Select(p => (string?)p));
    }

    [Fact]
    public async Task The_host_gets_the_masterclass_leaderboard()
    {
        var client = await HostClient.LoggedInAsync(_app);
        var (id, _) = await HostClient.OpenMasterclassAsync(client, sqlServer.Connection);

        var leaderboard = await client.GetFromJsonAsync<JsonObject>($"/api/host/masterclasses/{id}/leaderboard");

        Assert.Equal(id, (int)leaderboard!["masterclassId"]!);
        Assert.Empty(leaderboard["entries"]!.AsArray());
    }

    [Fact]
    public async Task An_unknown_masterclass_is_not_found()
    {
        var client = await HostClient.LoggedInAsync(_app);

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/host/masterclasses/-1")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsync("/api/host/masterclasses/-1/open", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsync("/api/host/masterclasses/-1/close", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync("/api/host/masterclasses/-1")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/host/masterclasses/-1/leaderboard")).StatusCode);
    }

    [Fact]
    public async Task Masterclass_endpoints_need_the_host_session()
    {
        var client = _app.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/host/masterclasses")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/host/masterclasses/1")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/host/masterclasses", new { courseId = 1, name = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/host/masterclasses/1/open", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/host/masterclasses/1/close", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.DeleteAsync("/api/host/masterclasses/1")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/host/masterclasses/1/leaderboard")).StatusCode);
    }

    public void Dispose() => _app.Dispose();
}
