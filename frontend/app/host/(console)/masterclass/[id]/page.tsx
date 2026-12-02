import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonClass } from "@/components/button";
import { Card } from "@/components/card";
import { Icon, type IconName } from "@/components/icon";
import { Stack } from "@/components/page";
import { StatTile, StatTiles } from "@/components/stat-tiles";
import { EmptyState, Hint } from "@/components/text";
import { listCourses } from "@/lib/courses";
import { formatPercent, MISSING, workshopLabel } from "@/lib/format";
import { requireHost } from "@/lib/host-session";
import { OVERVIEW_STEP_LABELS, overviewSteps, sessionCount, type OverviewStep } from "@/lib/masterclass-page";
import { getMasterclass, type MasterclassOverview, type MasterclassWorkshop } from "@/lib/masterclasses";
import { MasterclassHeader } from "./masterclass-header";
import { MasterclassPageSkeleton } from "./masterclass-page-skeleton";
import styles from "./masterclass-page.module.scss";

export const metadata: Metadata = { title: "Masterclass · Masterclass Quiz", robots: { index: false, follow: false } };

// A Masterclass's page, on its Overview tab: the figures, the Next Workshop with Start Session (which goes to
// Live, where the Difficulty mix is set), and where each Workshop of the Masterclass stands, with the group's
// Accuracy in each ended Session.
export default function MasterclassOverviewPage({ params }: PageProps<"/host/masterclass/[id]">) {
  return (
    <Suspense fallback={<MasterclassPageSkeleton />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await requireHost();
  const [masterclass, courses] = await Promise.all([getMasterclass(id), listCourses()]);
  if (!masterclass) notFound();
  // The Next Workshop is a current one of the Course, which knows its Question counts.
  const nextQuestions = courses
    .find((course) => course.id === masterclass.courseId)
    ?.workshops.find((workshop) => workshop.id === masterclass.nextWorkshopId)?.questions;
  const sessions = sessionCount(masterclass);
  const steps = overviewSteps(masterclass);

  return (
    <Stack gap="lg">
      <MasterclassHeader masterclass={masterclass} current="overview" />
      <StatTiles columns={4} label="Figures">
        <StatTile label="Participants" value={masterclass.participants} />
        <StatTile
          label="Sessions"
          value={`${sessions.held} / ${sessions.of}`}
          meter={{ value: sessions.held, max: sessions.of }}
        />
        <StatTile label="Accuracy" value={formatPercent(masterclass.accuracy?.percent ?? null)} hint={accuracyHint(masterclass)} />
        <StatTile
          label="Join code"
          value={masterclass.status === "Open" ? <span className={styles.joinCode}>{masterclass.joinCode}</span> : MISSING}
          hint={joinCodeHint(masterclass)}
        />
      </StatTiles>
      <NextWorkshop masterclass={masterclass} steps={steps} questions={nextQuestions && nextQuestions.easy + nextQuestions.medium + nextQuestions.hard} />
      <section aria-labelledby="workshops" className={styles.section}>
        <h2 id="workshops">Workshops</h2>
        {steps.length === 0 ? (
          <EmptyState title="This Course has no Workshops" icon="book">
            Import the Course again with its Workshops to run Sessions.
          </EmptyState>
        ) : (
          <Card padded={false}>
            <ol className={styles.workshops}>
              {steps.map(({ workshop, step }) => (
                <li key={workshop.id} className={styles.workshop}>
                  <StepMark step={step} number={workshop.number} />
                  <span className={styles.workshopTitle}>{workshopLabel(workshop.number, workshop.title)}</span>
                  <span className={styles.workshopState}>
                    {OVERVIEW_STEP_LABELS[step]}
                    {step === "done" && (
                      <>
                        {" · "}
                        <span className={styles.workshopAccuracy}>{formatPercent(workshop.accuracy?.percent ?? null)}</span> Accuracy
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </section>
    </Stack>
  );
}

// Accuracy over the ended Sessions in counts; nothing before one has ended (the tile shows the dash).
function accuracyHint({ accuracy }: MasterclassOverview): string | undefined {
  if (!accuracy) return undefined;
  return `${accuracy.correct} of ${accuracy.total} Answers Correct`;
}

function joinCodeHint(masterclass: MasterclassOverview): string | undefined {
  if (masterclass.status === "Draft") return "Given when it opens";
  if (masterclass.status === "Closed") return "Nobody can join any more";
  return undefined;
}

const STEP_ICONS: Partial<Record<OverviewStep, IconName>> = { done: "check", running: "pulse", locked: "lock", missed: "minus" };

// A Workshop's step as a mark (✓, its number, the pulse, a lock, a dash); its words stand beside it.
function StepMark({ step, number }: { step: OverviewStep; number: number }) {
  const icon = STEP_ICONS[step];
  return (
    <span className={styles.mark} data-step={step} aria-hidden="true">
      {icon ? <Icon name={icon} /> : number}
    </span>
  );
}

// The Next Workshop (or the running one) and how to go on: Start Session leads to Live, where the Difficulty
// mix is set. A Draft has to open first; a Closed Masterclass has none.
function NextWorkshop({
  masterclass,
  steps,
  questions,
}: {
  masterclass: MasterclassOverview;
  steps: { workshop: MasterclassWorkshop; step: OverviewStep }[];
  questions: number | undefined;
}) {
  if (masterclass.status === "Closed" || steps.length === 0) return null;
  const live = `/host/masterclass/${masterclass.id}/live`;
  const running = steps.find(({ step }) => step === "running")?.workshop;
  const next = steps.find(({ step }) => step === "next")?.workshop;

  if (running) {
    return (
      <NextCard label="Session running" workshop={running}>
        <Link href={live} className={buttonClass()}>
          <Icon name="arrow-right" />
          Go to Live
        </Link>
      </NextCard>
    );
  }
  if (!next) {
    return (
      <Card className={styles.next} aria-label="Next Workshop">
        <div className={styles.nextText}>
          <p className={styles.nextTitle}>Every Workshop has had its Session</p>
          <Hint>Close the Masterclass when the meeting ends.</Hint>
        </div>
      </Card>
    );
  }
  return (
    <NextCard
      label="Next Workshop"
      workshop={next}
      hint={questions === undefined ? undefined : `${questions} ${questions === 1 ? "Question" : "Questions"}`}
    >
      {masterclass.status === "Open" ? (
        <Link href={live} className={buttonClass()}>
          <Icon name="play" />
          Start Session
        </Link>
      ) : (
        <Hint>Open the Masterclass to start its Session.</Hint>
      )}
    </NextCard>
  );
}

function NextCard({ label, workshop, hint, children }: { label: string; workshop: MasterclassWorkshop; hint?: string; children: React.ReactNode }) {
  return (
    <Card className={styles.next} aria-label={label}>
      <div className={styles.nextText}>
        <p className={styles.nextLabel}>{label}</p>
        <p className={styles.nextTitle}>{workshopLabel(workshop.number, workshop.title)}</p>
        {hint && <Hint>{hint}</Hint>}
      </div>
      <div className={styles.nextAction}>{children}</div>
    </Card>
  );
}
