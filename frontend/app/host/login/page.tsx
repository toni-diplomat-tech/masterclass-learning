import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/card";
import { Notice } from "@/components/notice";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { HOST_HOME, loginNote, returnPath } from "@/lib/host-login";
import { LoginForm } from "./login-form";
import styles from "./login.module.scss";

export const metadata: Metadata = { title: "Host login · Masterclass Quiz" };

// One calm card on the console surface, with no sidebar: the Wordmark, the login card, a link for
// Participants and the theme toggle. `next` is the page to go back to (checked here and again by the action);
// `ended=1` says the backend refused the login, or it ran out while a form was sent.
export default function HostLoginPage({ searchParams }: PageProps<"/host/login">) {
  return (
    <main data-surface="console" className={styles.screen}>
      <div className={styles.column}>
        <Wordmark />
        <Card className={styles.card}>
          <h1 className={styles.title}>Host login</h1>
          <Suspense fallback={<LoginForm next={HOST_HOME} />}>
            <NoteAndForm searchParams={searchParams} />
          </Suspense>
        </Card>
        <p className={styles.join}>
          Here to answer? <Link href="/">Join a Masterclass</Link>
        </p>
        <ThemeToggle />
      </div>
    </main>
  );
}

async function NoteAndForm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = returnPath(params.next);
  const note = loginNote({ next, ended: params.ended === "1" });
  return (
    <>
      {note && <Notice tone="info">{note}</Notice>}
      <LoginForm next={next} />
    </>
  );
}
