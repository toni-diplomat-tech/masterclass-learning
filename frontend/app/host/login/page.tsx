import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { LoginForm } from "./login-form";
import styles from "./login.module.scss";

export const metadata: Metadata = { title: "Host login · Masterclass Quiz" };

// A screen of its own: a brand panel beside the form, no Participant header.
export default function HostLoginPage() {
  return (
    <main className={styles.screen}>
      <section className={styles.hero} aria-label="Masterclass Quiz">
        <Wordmark variant="large" />
        <div className={styles.pitch}>
          <p className={styles.kicker}>Host console</p>
          <p className={styles.headline}>
            Run the room<span className={styles.accent}>.</span>
          </p>
          <p className={styles.lede}>Open a Masterclass, put the Join code on the projector, and start each Workshop&rsquo;s Session.</p>
        </div>
        <ol className={styles.steps} aria-hidden="true">
          <li>
            <span className={styles.stepPrompt}>$</span> open masterclass
          </li>
          <li>
            <span className={styles.stepPrompt}>$</span> start session
          </li>
          <li>
            <span className={styles.stepPrompt}>$</span> reveal leaderboard
          </li>
        </ol>
      </section>

      <section className={styles.panel}>
        <div className={styles.toggle}>
          <ThemeToggle />
        </div>
        <Card className={styles.card}>
          <div className={styles.cardTitles}>
            <h1>Host login</h1>
            <p className={styles.muted}>Enter the Host password to open the back office.</p>
          </div>
          <LoginForm />
        </Card>
        <p className={styles.aside}>
          Here to answer? <Link href="/">Join a Masterclass</Link>
        </p>
      </section>
    </main>
  );
}
