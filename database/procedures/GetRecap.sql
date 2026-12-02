-- A Participant's Recap of their Masterclass as one JSON document; NULL if @RecapToken belongs to nobody.
-- One entry per Workshop whose Session has ended (EndedAt set), in Course order (Number, then Slug); a
-- Session still running is left out so nobody can look answers up mid-quiz. While the Masterclass is
-- Open, Workshops without a Session are left out too (they are still to come); once it is Masterclass
-- Closed, every Workshop without a Session that was current when it closed (imported by ClosedAt and not
-- retired by then) is listed as NotAttended, so later re-imports don't add or drop any.
-- outcome per Workshop, from the Participant's Answers in that Session:
--   NotAttended     no Answer at all (they joined after it, or the Session never ran):
--                   lessons = every current Lesson of the Workshop;
--   PerfectScore    a Correct Answer to every Question of the Session: lessons = [];
--   JoinedLate      they joined during the Session, so some Questions have no Answer, and every Answer
--                   they gave is Correct: lessons = [] (no Perfect score, which needs every Question);
--   MissedQuestions lessons = the Lessons of their Incorrect and Timed out Answers, each with those
--                   Questions in Session order: the Question, their option's text (null when Timed out)
--                   and the correct option's text, both from the options the Question ran with
--                   (dbo.SessionQuestionOptions), so a later re-import doesn't change them.
-- A Question that started before the Participant joined has no Answer, so it is neither missed nor Correct;
-- any Incorrect or Timed out Answer makes it MissedQuestions, also for a late joiner.
-- No time rule here, so no @Now: the Recap depends only on the Sessions that ended and the Masterclass's status.
CREATE OR ALTER PROCEDURE dbo.GetRecap
    @RecapToken varchar(200)
AS
BEGIN
    SET NOCOUNT ON;

    -- The Participant's Answers in the Masterclass's ended Sessions.
    DECLARE @Answers TABLE (
        SessionId int NOT NULL, SessionQuestionId int NOT NULL, Position int NOT NULL, QuestionId int NOT NULL,
        LessonId int NOT NULL, Outcome tinyint NOT NULL, OptionPosition tinyint NULL);

    INSERT @Answers (SessionId, SessionQuestionId, Position, QuestionId, LessonId, Outcome, OptionPosition)
    SELECT s.Id, sq.Id, sq.Position, sq.QuestionId, q.LessonId, a.Outcome, a.OptionPosition
    FROM dbo.Participants p
    JOIN dbo.Sessions s ON s.MasterclassId = p.MasterclassId AND s.EndedAt IS NOT NULL
    JOIN dbo.SessionQuestions sq ON sq.SessionId = s.Id
    JOIN dbo.Questions q ON q.Id = sq.QuestionId
    JOIN dbo.Answers a ON a.SessionQuestionId = sq.Id AND a.ParticipantId = p.Id
    WHERE p.RecapToken = @RecapToken;

    SELECT (
        SELECT
            p.Nickname AS nickname,
            m.Id AS masterclassId,
            m.Name AS masterclassName,
            CAST(m.Status AS int) AS masterclassStatus,
            c.Title AS courseTitle,
            JSON_QUERY(ISNULL((
                SELECT
                    w.Number AS number,
                    w.Slug AS slug,
                    w.Title AS title,
                    x.Outcome AS outcome,
                    JSON_QUERY(CASE x.Outcome
                        WHEN N'NotAttended' THEN ISNULL((
                            SELECT l.Number AS number, l.Title AS title, l.Url AS url, JSON_QUERY(N'[]') AS questions
                            FROM dbo.Lessons l
                            WHERE l.WorkshopId = w.Id AND l.RetiredAt IS NULL
                            ORDER BY l.Number
                            FOR JSON PATH), N'[]')
                        WHEN N'MissedQuestions' THEN (
                            SELECT l.Number AS number, l.Title AS title, l.Url AS url,
                                   JSON_QUERY((
                                       SELECT q.Text AS text,
                                              chosen.Text AS answer,
                                              CAST(CASE WHEN a.Outcome = 3 THEN 1 ELSE 0 END AS bit) AS timedOut,
                                              (SELECT TOP (1) o.Text FROM dbo.SessionQuestionOptions o
                                               WHERE o.SessionQuestionId = a.SessionQuestionId AND o.IsCorrect = 1) AS correctOption
                                       FROM @Answers a
                                       JOIN dbo.Questions q ON q.Id = a.QuestionId
                                       LEFT JOIN dbo.SessionQuestionOptions chosen
                                           ON chosen.SessionQuestionId = a.SessionQuestionId AND chosen.Position = a.OptionPosition
                                       WHERE a.SessionId = s.Id AND a.Outcome <> 1 AND a.LessonId = l.Id
                                       ORDER BY a.Position
                                       FOR JSON PATH, INCLUDE_NULL_VALUES)) AS questions
                            FROM dbo.Lessons l
                            WHERE EXISTS (SELECT 1 FROM @Answers a WHERE a.SessionId = s.Id AND a.Outcome <> 1 AND a.LessonId = l.Id)
                            ORDER BY l.Number
                            FOR JSON PATH)
                        ELSE N'[]' END) AS lessons
                FROM dbo.Workshops w
                LEFT JOIN dbo.Sessions s ON s.MasterclassId = m.Id AND s.WorkshopId = w.Id AND s.EndedAt IS NOT NULL
                CROSS APPLY (
                    SELECT CASE
                        WHEN NOT EXISTS (SELECT 1 FROM @Answers a WHERE a.SessionId = s.Id) THEN N'NotAttended'
                        WHEN EXISTS (SELECT 1 FROM @Answers a WHERE a.SessionId = s.Id AND a.Outcome <> 1) THEN N'MissedQuestions'
                        WHEN (SELECT COUNT(*) FROM @Answers a WHERE a.SessionId = s.Id)
                             = (SELECT COUNT(*) FROM dbo.SessionQuestions sq WHERE sq.SessionId = s.Id) THEN N'PerfectScore'
                        ELSE N'JoinedLate' END AS Outcome
                ) x
                WHERE w.CourseId = m.CourseId
                    AND (s.Id IS NOT NULL
                         OR (m.Status = 3 AND w.CreatedAt <= m.ClosedAt
                             AND (w.RetiredAt IS NULL OR w.RetiredAt > m.ClosedAt)))
                ORDER BY w.Number, w.Slug
                FOR JSON PATH), N'[]')) AS workshops
        FROM dbo.Participants p
        JOIN dbo.Masterclasses m ON m.Id = p.MasterclassId
        JOIN dbo.Courses c ON c.Id = m.CourseId
        WHERE p.RecapToken = @RecapToken
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER
    ) AS Recap;
END
