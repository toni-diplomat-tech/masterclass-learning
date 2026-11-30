-- When each Workshop was first imported (dbo.ImportCourse sets it to @Now), so a closed Masterclass's
-- Recap (dbo.GetRecap) lists only the Workshops that were current when it closed: a later re-import
-- that adds Workshops doesn't add them to it.
ALTER TABLE dbo.Workshops
    ADD CreatedAt datetime2(7) NULL;
GO

-- Workshops imported before this column existed get their Course's creation time, the best record left.
UPDATE w SET CreatedAt = c.CreatedAt
FROM dbo.Workshops w
JOIN dbo.Courses c ON c.Id = w.CourseId;
GO

ALTER TABLE dbo.Workshops ALTER COLUMN CreatedAt datetime2(7) NOT NULL;
