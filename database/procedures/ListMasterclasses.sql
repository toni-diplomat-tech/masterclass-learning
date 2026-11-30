-- Masterclasses with their Course and number of Participants, newest first.
-- @MasterclassId given: only that one (no row if there is no such Masterclass).
-- Status: 1 Draft, 2 Open, 3 Closed. NextWorkshopId: the Next Workshop (dbo.NextWorkshop), the only one
-- whose Session dbo.StartSession starts; NULL once every current Workshop has had its Session.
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
           (SELECT n.Id FROM dbo.NextWorkshop(m.Id) n) AS NextWorkshopId
    FROM dbo.Masterclasses m
    JOIN dbo.Courses c ON c.Id = m.CourseId
    WHERE @MasterclassId IS NULL OR m.Id = @MasterclassId
    ORDER BY m.CreatedAt DESC, m.Id DESC;

    SELECT s.MasterclassId, s.WorkshopId
    FROM dbo.Sessions s
    WHERE @MasterclassId IS NULL OR s.MasterclassId = @MasterclassId
    ORDER BY s.MasterclassId, s.WorkshopId;
END
