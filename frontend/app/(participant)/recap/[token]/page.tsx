import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card } from "@/components/card";
import { Notice } from "@/components/notice";
import { PageHeader, Stack } from "@/components/page";
import { PhoneShell } from "@/components/phone-shell";
import { Pill } from "@/components/pill";
import { EmptyState, Hint } from "@/components/text";
import { workshopLabel } from "@/lib/format";
import { emptyRecapNotice, lessonsIntro } from "@/lib/recap-view";
import { currentRecapToken, getRecap, lessonLabel, type RecapLesson, type RecapWorkshop } from "@/lib/recaps";
import { BackToPlay } from "./back-to-play";
import styles from "./recap.module.scss";

export const metadata: Metadata = { title: "Recap · Masterclass Quiz", robots: { index: false, follow: false } };

// Anyone with the link can read it: no login, no expiry, still there after the Masterclass is closed.
export default function RecapPage({ params }: PageProps<"/recap/[token]">) {
  return (
    <Suspense
      fallback={
        <PhoneShell width="text">
          <EmptyState>Loading…</EmptyState>
        </PhoneShell>
      }
    >
      <RecapView params={params} />
    </Suspense>
  );
}

async function RecapView({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const recap = await getRecap(token);
  if (!recap) notFound();
  // The Participant's own phone shows their Nickname in the header and, while the Masterclass is Open,
  // follows it live; anyone else with the link just reads.
  const own = (await currentRecapToken()) === token;
  const ownLiveRecap = own && recap.masterclassStatus === "Open";

  return (
    <PhoneShell width="text" nickname={own ? recap.nickname : undefined}>
      <Stack gap="lg">
        {ownLiveRecap && <BackToPlay masterclassId={recap.masterclassId} />}
        <PageHeader eyebrow={`${recap.masterclassName} · ${recap.courseTitle}`} title={`Recap for ${recap.nickname}`} />
        {recap.workshops.length === 0 ? (
          <Notice data-testid="recap-empty">{emptyRecapNotice(recap.masterclassStatus)}</Notice>
        ) : (
          recap.workshops.map((workshop) => <Workshop key={workshop.slug} workshop={workshop} />)
        )}
      </Stack>
    </PhoneShell>
  );
}

function Workshop({ workshop }: { workshop: RecapWorkshop }) {
  return (
    <Card data-testid="recap-workshop" className={styles.workshop}>
      <h2>{workshopLabel(workshop.number, workshop.title)}</h2>
      {workshop.outcome === "PerfectScore" && (
        <p data-testid="perfect-score">
          <Pill tone="success">★ Perfect score</Pill>
        </p>
      )}
      {workshop.outcome === "JoinedLate" && <Hint>{lessonsIntro(workshop)}</Hint>}
      {workshop.outcome === "NotAttended" && (
        <>
          <Hint testId="not-attended">{lessonsIntro(workshop)}</Hint>
          {workshop.lessons.length > 0 && (
            <ul className={styles.lessons}>
              {workshop.lessons.map((lesson) => (
                <li key={lesson.number}>
                  <LessonLink workshopTitle={workshop.title} lesson={lesson} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {workshop.outcome === "MissedQuestions" && (
        <>
          <Hint>{lessonsIntro(workshop)}</Hint>
          {workshop.lessons.map((lesson) => (
            <MissedLesson key={lesson.number} workshopTitle={workshop.title} lesson={lesson} />
          ))}
        </>
      )}
    </Card>
  );
}

function MissedLesson({ workshopTitle, lesson }: { workshopTitle: string; lesson: RecapLesson }) {
  return (
    <article data-testid="missed-lesson" className={styles.lesson}>
      <h3>
        <LessonLink workshopTitle={workshopTitle} lesson={lesson} />
      </h3>
      <ul className={styles.questions}>
        {lesson.questions.map((question, index) => (
          <li key={index} className={styles.question}>
            <p>{question.text}</p>
            <p className={styles.answer}>
              Your Answer: <span className={styles.wrong}>{question.timedOut ? "Timed out" : question.answer}</span>
            </p>
            <p className={styles.answer}>
              Correct: <span className={styles.correct}>{question.correctOption}</span>
            </p>
          </li>
        ))}
      </ul>
    </article>
  );
}

function LessonLink({ workshopTitle, lesson }: { workshopTitle: string; lesson: RecapLesson }) {
  return (
    <a href={lesson.url} target="_blank" rel="noopener noreferrer">
      {lessonLabel(workshopTitle, lesson)}
    </a>
  );
}
