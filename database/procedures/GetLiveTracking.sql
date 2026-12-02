-- Live tracking of a Masterclass for the Host control screen, as one JSON document; NULL if there is no
-- such Masterclass. Read whenever it changed and sent to the Host only, never to the phones.
-- masterclassStatus: 1 Draft, 2 Open, 3 Closed.
-- session: the latest Session (null before the first one), which stays after it ended until the next one
--   starts. questions: each of its Questions in the order they run, NotStarted, Running or Revealed.
--   accuracy: the Session's overall Accuracy over every Participant's Answers to its revealed Questions.
-- participants: every Participant in join order (joinOrder from 1), with their Points over the Session's
--   revealed Questions, one cell per Question of the Session (none before the first Session) and their
--   Accuracy in this Session and in previousAccuracy the Session that ran just before it.
-- A cell is one of the seven Answer states: NotAsked (the Question has not started), JoinedLater (it
--   started before the Participant joined), Waiting or Answered while it runs, then Correct, Incorrect or
--   TimedOut after its Question Reveal. Before the Question Reveal only Answered is told: never the option
--   chosen or whether it is Correct.
-- An Accuracy is { correct, total, percent } from dbo.Accuracy, percent rounded to a whole number as
--   percentCorrect is; null (not 0) where there is no Answer to a revealed Question to count.
CREATE OR ALTER PROCEDURE dbo.GetLiveTracking
    @MasterclassId int
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SessionId int, @PreviousSessionId int;
    SELECT @SessionId = MAX(CASE WHEN ordered.Recency = 1 THEN ordered.Id END),
           @PreviousSessionId = MAX(CASE WHEN ordered.Recency = 2 THEN ordered.Id END)
    FROM (
        SELECT s.Id, ROW_NUMBER() OVER (ORDER BY s.StartedAt DESC, s.Id DESC) AS Recency
        FROM dbo.Sessions s
        WHERE s.MasterclassId = @MasterclassId) ordered;

    DECLARE @Accuracy TABLE (SessionId int NOT NULL, ParticipantId int NOT NULL, Correct int NOT NULL, Total int NOT NULL,
                             PRIMARY KEY (SessionId, ParticipantId));
    INSERT @Accuracy (SessionId, ParticipantId, Correct, Total)
    SELECT SessionId, ParticipantId, Correct, Total
    FROM dbo.Accuracy(@MasterclassId)
    WHERE SessionId IN (@SessionId, @PreviousSessionId);

    SELECT (
        SELECT
            m.Id AS masterclassId,
            CAST(m.Status AS int) AS masterclassStatus,
            JSON_QUERY((
                SELECT
                    s.Id AS sessionId,
                    w.Id AS workshopId,
                    w.Number AS workshopNumber,
                    w.Title AS workshopTitle,
                    CAST(CASE WHEN s.EndedAt IS NULL THEN 0 ELSE 1 END AS bit) AS ended,
                    JSON_QUERY(ISNULL((
                        SELECT
                            sq.Position AS number,
                            CASE
                                WHEN sq.StartedAt IS NULL THEN N'NotStarted'
                                WHEN sq.RevealedAt IS NULL THEN N'Running'
                                ELSE N'Revealed'
                            END AS state
                        FROM dbo.SessionQuestions sq
                        WHERE sq.SessionId = s.Id
                        ORDER BY sq.Position
                        FOR JSON PATH), N'[]')) AS questions,
                    JSON_QUERY((
                        SELECT
                            SUM(acc.Correct) AS correct,
                            SUM(acc.Total) AS total,
                            CAST(ROUND(100.0 * SUM(acc.Correct) / SUM(acc.Total), 0) AS int) AS [percent]
                        FROM @Accuracy acc
                        WHERE acc.SessionId = s.Id
                        HAVING SUM(acc.Total) > 0
                        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)) AS accuracy
                FROM dbo.Sessions s
                JOIN dbo.Workshops w ON w.Id = s.WorkshopId
                WHERE s.Id = @SessionId
                FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES)) AS session,
            JSON_QUERY(ISNULL((
                SELECT
                    p.Id AS participantId,
                    p.Nickname AS nickname,
                    ROW_NUMBER() OVER (ORDER BY p.JoinedAt, p.Id) AS joinOrder,
                    (SELECT ISNULL(SUM(a.Points), 0)
                     FROM dbo.Answers a
                     JOIN dbo.SessionQuestions sq ON sq.Id = a.SessionQuestionId
                     WHERE a.ParticipantId = p.Id AND sq.SessionId = @SessionId AND sq.RevealedAt IS NOT NULL) AS points,
                    JSON_QUERY(ISNULL((
                        SELECT
                            sq.Position AS number,
                            CASE
                                WHEN sq.StartedAt IS NULL THEN N'NotAsked'
                                WHEN p.JoinedAt > sq.StartedAt THEN N'JoinedLater'
                                WHEN sq.RevealedAt IS NULL THEN CASE WHEN a.Id IS NULL THEN N'Waiting' ELSE N'Answered' END
                                WHEN a.Outcome = 1 THEN N'Correct'
                                WHEN a.Outcome = 2 THEN N'Incorrect'
                                ELSE N'TimedOut'
                            END AS state
                        FROM dbo.SessionQuestions sq
                        LEFT JOIN dbo.Answers a ON a.SessionQuestionId = sq.Id AND a.ParticipantId = p.Id
                        WHERE sq.SessionId = @SessionId
                        ORDER BY sq.Position
                        FOR JSON PATH), N'[]')) AS cells,
                    JSON_QUERY((
                        SELECT acc.Correct AS correct, acc.Total AS total,
                               CAST(ROUND(100.0 * acc.Correct / acc.Total, 0) AS int) AS [percent]
                        FROM @Accuracy acc
                        WHERE acc.SessionId = @SessionId AND acc.ParticipantId = p.Id
                        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)) AS accuracy,
                    JSON_QUERY((
                        SELECT acc.Correct AS correct, acc.Total AS total,
                               CAST(ROUND(100.0 * acc.Correct / acc.Total, 0) AS int) AS [percent]
                        FROM @Accuracy acc
                        WHERE acc.SessionId = @PreviousSessionId AND acc.ParticipantId = p.Id
                        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)) AS previousAccuracy
                FROM dbo.Participants p
                WHERE p.MasterclassId = m.Id
                ORDER BY p.JoinedAt, p.Id
                FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS participants
        FROM dbo.Masterclasses m
        WHERE m.Id = @MasterclassId
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
    ) AS LiveTracking;
END
