-- Accuracy, as counts: each Participant's Correct Answers and all their Answers to revealed Questions, per
-- Session of the Masterclass. Timed out counts in the total; a Question that started before the
-- Participant joined has no Answer, so it counts nowhere. A Participant with no Answer to a revealed
-- Question of a Session has no row for it: their Accuracy there is empty, not 0.
-- Callers add the counts up and round Correct / Total to a whole percent; nobody averages percentages.
-- Lists and Results keep ended Sessions only; Live tracking keeps the running one too.
CREATE OR ALTER FUNCTION dbo.Accuracy (@MasterclassId int)
RETURNS TABLE
AS
RETURN
    SELECT sq.SessionId,
           a.ParticipantId,
           SUM(CASE WHEN a.Outcome = 1 THEN 1 ELSE 0 END) AS Correct,
           COUNT(*) AS Total
    FROM dbo.Sessions s
    JOIN dbo.SessionQuestions sq ON sq.SessionId = s.Id
    JOIN dbo.Answers a ON a.SessionQuestionId = sq.Id
    WHERE s.MasterclassId = @MasterclassId AND sq.RevealedAt IS NOT NULL
    GROUP BY sq.SessionId, a.ParticipantId;
