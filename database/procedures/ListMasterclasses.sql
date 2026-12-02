-- Masterclasses with their Course and number of Participants, newest first.
-- @MasterclassId given: only that one (no row if there is no such Masterclass).
-- Status: 1 Draft, 2 Open, 3 Closed. NextWorkshopId: the Next Workshop (dbo.NextWorkshop), the only one
-- whose Session dbo.StartSession starts; NULL once every current Workshop has had its Session.
-- RunningWorkshopId: the Workshop whose Session is running (started, not ended); NULL between Sessions.
-- AccuracyCorrect, AccuracyTotal, AccuracyPercent: Accuracy over every Participant's Answers in its ended
-- Sessions (dbo.Accuracy summed, then rounded to a whole percent as percentCorrect is); all NULL, not 0,
-- with no Answer in an ended Session to count.
-- LastMixEasy, LastMixMedium, LastMixHard: the Difficulty mix the Host asked for in its latest Session (the
-- one started last), which the Host control screen offers again; all NULL before its first Session.
--
-- Returns three result sets: the Masterclasses; then, for those same Masterclasses, one row
-- (MasterclassId, WorkshopId) per Workshop that has had its Session in it (a started one counts); then one row
-- (MasterclassId, Id, Number, Title, AccuracyCorrect, AccuracyTotal, AccuracyPercent) per Workshop of the
-- Masterclass (dbo.MasterclassWorkshops: their count is the "7" of "5 / 7"), by number then id, with the
-- Accuracy of its Session once that has ended (NULL, not 0, before then or with no Answer to count).
CREATE OR ALTER PROCEDURE dbo.ListMasterclasses
    @MasterclassId int = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT m.Id, m.Name, m.CourseId, c.Title AS CourseTitle, CAST(m.Status AS int) AS Status, m.JoinCode,
           (SELECT COUNT(*) FROM dbo.Participants p WHERE p.MasterclassId = m.Id) AS Participants,
           m.CreatedAt, m.OpenedAt, m.ClosedAt,
           (SELECT n.Id FROM dbo.NextWorkshop(m.Id) n) AS NextWorkshopId,
           (SELECT TOP (1) s.WorkshopId FROM dbo.Sessions s
            WHERE s.MasterclassId = m.Id AND s.EndedAt IS NULL ORDER BY s.Id DESC) AS RunningWorkshopId,
           acc.Correct AS AccuracyCorrect, acc.Total AS AccuracyTotal,
           CAST(ROUND(100.0 * acc.Correct / NULLIF(acc.Total, 0), 0) AS int) AS AccuracyPercent,
           latest.EasyCount AS LastMixEasy, latest.MediumCount AS LastMixMedium, latest.HardCount AS LastMixHard
    FROM dbo.Masterclasses m
    JOIN dbo.Courses c ON c.Id = m.CourseId
    OUTER APPLY (
        SELECT TOP (1) s.EasyCount, s.MediumCount, s.HardCount FROM dbo.Sessions s
        WHERE s.MasterclassId = m.Id
        ORDER BY s.StartedAt DESC, s.Id DESC
    ) latest
    OUTER APPLY (
        SELECT SUM(a.Correct) AS Correct, SUM(a.Total) AS Total
        FROM dbo.Accuracy(m.Id) a
        JOIN dbo.Sessions s ON s.Id = a.SessionId
        WHERE s.EndedAt IS NOT NULL
    ) acc
    WHERE @MasterclassId IS NULL OR m.Id = @MasterclassId
    ORDER BY m.CreatedAt DESC, m.Id DESC;

    SELECT s.MasterclassId, s.WorkshopId
    FROM dbo.Sessions s
    WHERE @MasterclassId IS NULL OR s.MasterclassId = @MasterclassId
    ORDER BY s.MasterclassId, s.WorkshopId;

    SELECT m.Id AS MasterclassId, w.Id, w.Number, w.Title,
           acc.Correct AS AccuracyCorrect, acc.Total AS AccuracyTotal,
           CAST(ROUND(100.0 * acc.Correct / NULLIF(acc.Total, 0), 0) AS int) AS AccuracyPercent
    FROM dbo.Masterclasses m
    CROSS APPLY dbo.MasterclassWorkshops(m.Id) w
    LEFT JOIN dbo.Sessions s ON s.MasterclassId = m.Id AND s.WorkshopId = w.Id AND s.EndedAt IS NOT NULL
    OUTER APPLY (
        SELECT SUM(a.Correct) AS Correct, SUM(a.Total) AS Total
        FROM dbo.Accuracy(m.Id) a
        WHERE a.SessionId = s.Id
    ) acc
    WHERE @MasterclassId IS NULL OR m.Id = @MasterclassId
    ORDER BY m.Id, w.Number, w.Id;
END
