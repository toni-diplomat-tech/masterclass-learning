import { Suspense } from "react";
import { PhoneShell } from "@/components/phone-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { JoinForm } from "@/app/join-form";
import styles from "@/app/participant.module.scss";

// A phone already in a Masterclass Open never sees this: proxy.ts redirects it to /play first. The theme
// toggle lives here only: a theme chosen before joining keeps applying on /play and the Recap.
export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <PhoneShell>
      <div className={styles.hero}>
        <h1 className={styles.title}>
          Masterclass Quiz<span className={styles.accent}>.</span>
        </h1>
        <p className={styles.label}>Enter the Join code on the screen.</p>
      </div>
      <Suspense fallback={<JoinForm />}>
        <JoinFromLink searchParams={searchParams} />
      </Suspense>
      <div className={styles.theme}>
        <ThemeToggle />
      </div>
    </PhoneShell>
  );
}

async function JoinFromLink({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { code } = await searchParams;
  return <JoinForm code={typeof code === "string" && /^[0-9]{6}$/.test(code) ? code : undefined} />;
}
