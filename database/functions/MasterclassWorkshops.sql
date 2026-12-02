-- The Workshops of a Masterclass: the ones its "5 / 7" counts and its Results show as columns. Every Workshop
-- of its Course with a Session in it (a started one counts, even if a re-import has retired it since), plus:
--   while Draft or Open, the current (not retired) Workshops, still to come;
--   once Closed, the Workshops that were current when it closed (imported by ClosedAt and not retired by
--   then), as in the Recap (dbo.GetRecap), so a later re-import doesn't add or drop any.
-- Id, Number, Slug and Title, in no order: callers sort by Number, then Id.
CREATE OR ALTER FUNCTION dbo.MasterclassWorkshops (@MasterclassId int)
RETURNS TABLE
AS
RETURN
    SELECT w.Id, w.Number, w.Slug, w.Title
    FROM dbo.Masterclasses m
    JOIN dbo.Workshops w ON w.CourseId = m.CourseId
    WHERE m.Id = @MasterclassId
        AND (EXISTS (SELECT 1 FROM dbo.Sessions s WHERE s.MasterclassId = m.Id AND s.WorkshopId = w.Id)
             OR (m.Status <> 3 AND w.RetiredAt IS NULL)
             OR (m.Status = 3 AND w.CreatedAt <= m.ClosedAt
                 AND (w.RetiredAt IS NULL OR w.RetiredAt > m.ClosedAt)));
