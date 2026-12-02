-- The Host's Results of a Masterclass as one JSON document; NULL if there is no such Masterclass. A snapshot of
-- its ended Sessions only: a running Session is only named (state Running), its Answers count nowhere yet.
-- masterclassStatus: 1 Draft, 2 Open, 3 Closed.
-- workshops: the Workshops of the Masterclass (dbo.MasterclassWorkshops), by number then id, each with the
--   state of its Session (NotRun, Running or Ended) and, once Ended, its figures in session: how many
--   Questions it had, how many Participants attended (an Answer to one of its Questions, Timed out included),
--   how many had a Perfect score (every Question of the Session Correct), the Correct, Incorrect and Timed out
--   counts over every Answer, and its group accuracy.
-- participants: every Participant of the Masterclass by Nickname (also those with no Answer), with their Recap
--   token, their Points and Accuracy over the ended Sessions, their Masterclass leaderboard rank by those Points
--   (equal Points share a rank: 1, 1, 3; null with no Answer in an ended Session), and one entry per ended
--   Session they attended: Correct of total (the Questions they could answer: a Question that started before
--   they joined has no Answer), the Session's Questions, their Points and whether it was a Perfect score.
--   A Session they did not attend has no entry (Not attended, never 0%).
-- accuracy: the group's over every ended Session.
-- An Accuracy is { correct, total, percent } from dbo.Accuracy summed, percent rounded to a whole number as
--   percentCorrect is; null (not 0) where there is no Answer to count.
-- No status filter: the Results read the same for Open and Closed Masterclasses.
CREATE OR ALTER PROCEDURE dbo.GetMasterclassResults
    @MasterclassId int
AS
BEGIN
    SET NOCOUNT ON;

    -- The ended Sessions, with their Questions (all revealed once a Session has ended).
    DECLARE @Ended TABLE (SessionId int NOT NULL PRIMARY KEY, WorkshopId int NOT NULL, Questions int NOT NULL);
    INSERT @Ended (SessionId, WorkshopId, Questions)
    SELECT s.Id, s.WorkshopId,
           (SELECT COUNT(*) FROM dbo.SessionQuestions sq WHERE sq.SessionId = s.Id AND sq.RevealedAt IS NOT NULL)
    FROM dbo.Sessions s
    WHERE s.MasterclassId = @MasterclassId AND s.EndedAt IS NOT NULL;

    -- Each Participant's part in each ended Session they attended.
    DECLARE @Taken TABLE (SessionId int NOT NULL, ParticipantId int NOT NULL, Correct int NOT NULL, Total int NOT NULL,
                          Points int NOT NULL, Perfect bit NOT NULL, PRIMARY KEY (SessionId, ParticipantId));
    INSERT @Taken (SessionId, ParticipantId, Correct, Total, Points, Perfect)
    SELECT acc.SessionId, acc.ParticipantId, acc.Correct, acc.Total,
           (SELECT ISNULL(SUM(a.Points), 0)
            FROM dbo.Answers a
            JOIN dbo.SessionQuestions sq ON sq.Id = a.SessionQuestionId
            WHERE sq.SessionId = acc.SessionId AND a.ParticipantId = acc.ParticipantId),
           CAST(CASE WHEN acc.Correct = e.Questions THEN 1 ELSE 0 END AS bit)
    FROM dbo.Accuracy(@MasterclassId) acc
    JOIN @Ended e ON e.SessionId = acc.SessionId;

    -- Each Participant's figures over the ended Sessions, and their Masterclass leaderboard rank by Points.
    DECLARE @Totals TABLE (ParticipantId int NOT NULL PRIMARY KEY, Correct int NOT NULL, Total int NOT NULL,
                           Points int NOT NULL, [Rank] int NOT NULL);
    INSERT @Totals (ParticipantId, Correct, Total, Points, [Rank])
    SELECT ParticipantId, SUM(Correct), SUM(Total), SUM(Points), RANK() OVER (ORDER BY SUM(Points) DESC)
    FROM @Taken
    GROUP BY ParticipantId;

    SELECT (
        SELECT
            m.Id AS masterclassId,
            m.Name AS masterclassName,
            CAST(m.Status AS int) AS masterclassStatus,
            c.Title AS courseTitle,
            JSON_QUERY((
                SELECT SUM(t.Correct) AS correct, SUM(t.Total) AS total,
                       CAST(ROUND(100.0 * SUM(t.Correct) / SUM(t.Total), 0) AS int) AS [percent]
                FROM @Taken t
                HAVING SUM(t.Total) > 0
                FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)) AS accuracy,
            JSON_QUERY(ISNULL((
                SELECT
                    w.Id AS workshopId,
                    w.Number AS number,
                    w.Title AS title,
                    CASE WHEN s.Id IS NULL THEN N'NotRun' WHEN s.EndedAt IS NULL THEN N'Running' ELSE N'Ended' END AS state,
                    JSON_QUERY((
                        SELECT
                            e.SessionId AS sessionId,
                            e.Questions AS questions,
                            (SELECT COUNT(*) FROM @Taken t WHERE t.SessionId = e.SessionId) AS attended,
                            (SELECT COUNT(*) FROM @Taken t WHERE t.SessionId = e.SessionId AND t.Perfect = 1) AS perfectScores,
                            n.Correct AS correct,
                            n.Incorrect AS incorrect,
                            n.TimedOut AS timedOut,
                            JSON_QUERY((
                                SELECT SUM(t.Correct) AS correct, SUM(t.Total) AS total,
                                       CAST(ROUND(100.0 * SUM(t.Correct) / SUM(t.Total), 0) AS int) AS [percent]
                                FROM @Taken t
                                WHERE t.SessionId = e.SessionId
                                HAVING SUM(t.Total) > 0
                                FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)) AS accuracy
                        FROM @Ended e
                        CROSS APPLY (
                            SELECT ISNULL(SUM(CASE WHEN a.Outcome = 1 THEN 1 ELSE 0 END), 0) AS Correct,
                                   ISNULL(SUM(CASE WHEN a.Outcome = 2 THEN 1 ELSE 0 END), 0) AS Incorrect,
                                   ISNULL(SUM(CASE WHEN a.Outcome = 3 THEN 1 ELSE 0 END), 0) AS TimedOut
                            FROM dbo.Answers a
                            JOIN dbo.SessionQuestions sq ON sq.Id = a.SessionQuestionId
                            WHERE sq.SessionId = e.SessionId AND sq.RevealedAt IS NOT NULL
                        ) n
                        WHERE e.SessionId = s.Id
                        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES)) AS session
                FROM dbo.MasterclassWorkshops(m.Id) w
                LEFT JOIN dbo.Sessions s ON s.MasterclassId = m.Id AND s.WorkshopId = w.Id
                ORDER BY w.Number, w.Id
                FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS workshops,
            JSON_QUERY(ISNULL((
                SELECT
                    p.Id AS participantId,
                    p.Nickname AS nickname,
                    p.RecapToken AS recapToken,
                    ISNULL(tot.Points, 0) AS points,
                    tot.[Rank] AS [rank],
                    JSON_QUERY((
                        SELECT tot.Correct AS correct, tot.Total AS total,
                               CAST(ROUND(100.0 * tot.Correct / tot.Total, 0) AS int) AS [percent]
                        WHERE tot.Total > 0
                        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)) AS accuracy,
                    JSON_QUERY(ISNULL((
                        SELECT e.WorkshopId AS workshopId, t.Correct AS correct, t.Total AS total,
                               e.Questions AS questions, t.Points AS points, t.Perfect AS perfect
                        FROM @Taken t
                        JOIN @Ended e ON e.SessionId = t.SessionId
                        WHERE t.ParticipantId = p.Id
                        ORDER BY e.WorkshopId
                        FOR JSON PATH), N'[]')) AS sessions
                FROM dbo.Participants p
                LEFT JOIN @Totals tot ON tot.ParticipantId = p.Id
                WHERE p.MasterclassId = m.Id
                ORDER BY p.Nickname
                FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS participants
        FROM dbo.Masterclasses m
        JOIN dbo.Courses c ON c.Id = m.CourseId
        WHERE m.Id = @MasterclassId
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
    ) AS Results;
END
