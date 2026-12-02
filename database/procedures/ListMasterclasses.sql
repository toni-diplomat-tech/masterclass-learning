-- Masterclasses with their Course and number of Participants, newest first.
-- @MasterclassId given: only that one (no row if there is no such Masterclass).
-- Status: 1 Draft, 2 Open, 3 Closed. NextWorkshopId: the Next Workshop (dbo.NextWorkshop), the only one
-- whose Session dbo.StartSession starts; NULL once every current Workshop has had its Session.
-- RunningWorkshopId: the Workshop whose Session is running (started, not ended); NULL between Sessions.
-- Workshops: how many Workshops the Masterclass has (dbo.MasterclassWorkshops), the "7" of "5 / 7".
-- AccuracyCorrect, AccuracyTotal, AccuracyPercent: Accuracy over every Participant's Answers in its ended
-- Sessions (dbo.Accuracy summed, then rounded to a whole percent as percentCorrect is); all NULL, not 0,
-- with no Answer in an ended Session to count.
--
-- Returns two result sets: the Masterclasses; then, for those same Masterclasses, one row
-- (MasterclassId, WorkshopId) per Workshop that has had its Session in it (a started one counts).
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
           (SELECT COUNT(*) FROM dbo.MasterclassWorkshops(m.Id)) AS Workshops,
           acc.Correct AS AccuracyCorrect, acc.Total AS AccuracyTotal,
           CAST(ROUND(100.0 * acc.Correct / NULLIF(acc.Total, 0), 0) AS int) AS AccuracyPercent
    FROM dbo.Masterclasses m
    JOIN dbo.Courses c ON c.Id = m.CourseId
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
END
