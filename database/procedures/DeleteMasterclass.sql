-- Deletes a Draft or Closed Masterclass for good, with everything it holds: its Participants (so their
-- Recap links stop working), Sessions, Session Questions and Answers. The Course is kept. An Open
-- Masterclass is refused: Participants may be in it, so the Host closes it first.
--
-- Result sets: first the problems (one nvarchar per row). If there are any, nothing is deleted and that
-- is the only result set. Otherwise a second result set has one bit, Deleted: 0 when there was no such
-- Masterclass (nothing to do), 1 when it was deleted.
CREATE OR ALTER PROCEDURE dbo.DeleteMasterclass
    @MasterclassId int
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;

    -- Locking the Masterclass row makes deleting take turns with opening, joins and Session starts.
    DECLARE @Status tinyint = (
        SELECT Status FROM dbo.Masterclasses WITH (UPDLOCK, HOLDLOCK) WHERE Id = @MasterclassId);

    IF @Status = 2
    BEGIN
        COMMIT;
        SELECT N'An Open Masterclass can''t be deleted; close it first.' AS Problem;
        RETURN;
    END

    IF @Status IS NOT NULL
    BEGIN
        DECLARE @SessionQuestionIds TABLE (Id int PRIMARY KEY);
        INSERT @SessionQuestionIds (Id)
        SELECT sq.Id
        FROM dbo.SessionQuestions sq
        JOIN dbo.Sessions s ON s.Id = sq.SessionId
        WHERE s.MasterclassId = @MasterclassId;

        DELETE a FROM dbo.Answers a JOIN @SessionQuestionIds q ON q.Id = a.SessionQuestionId;
        DELETE o FROM dbo.SessionQuestionOptions o JOIN @SessionQuestionIds q ON q.Id = o.SessionQuestionId;
        DELETE sq FROM dbo.SessionQuestions sq JOIN @SessionQuestionIds q ON q.Id = sq.Id;
        DELETE dbo.Sessions WHERE MasterclassId = @MasterclassId;
        DELETE dbo.Participants WHERE MasterclassId = @MasterclassId;
        DELETE dbo.Masterclasses WHERE Id = @MasterclassId;
    END

    COMMIT;

    SELECT CAST(NULL AS nvarchar(max)) AS Problem WHERE 1 = 0; -- empty
    SELECT CAST(CASE WHEN @Status IS NULL THEN 0 ELSE 1 END AS bit) AS Deleted;
END
