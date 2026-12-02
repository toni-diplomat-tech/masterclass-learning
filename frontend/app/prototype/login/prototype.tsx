"use client";
// PROTOTYPE, throwaway (branch prototype/courses-and-login). Never merge to main.
// D = B, with A's faint terminal grid behind it and a surface-1 card around the form.
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { Btn } from "../back-office/parts";
import o from "../back-office/prototype.module.scss";
import { Note } from "../courses/import";
import c from "../courses/courses.module.scss";
import s from "./login.module.scss";

const VARIANTS = { A: "Brand panel", B: "Centred column", C: "Over the back office", D: "WINNER: B with a card" } as const;
const KEYS = ["A", "B", "C", "D"] as const;
const STATES = { plain: "First visit", next: "Sent here from Courses", ended: "Login ended", wrong: "Wrong password", pending: "Logging in", down: "Server fails" } as const;
const STATE_KEYS = ["plain", "next", "ended", "wrong", "pending", "down"] as const;
type State = (typeof STATE_KEYS)[number];

function Form({ state }: { state: State }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [now, setNow] = useState(state);
  const wrong = now === "wrong";
  const pending = now === "pending";
  const back = state === "next" || state === "ended";

  useEffect(() => {
    if (!pending) input.current?.focus();
  }, [pending]);

  return (
    <form
      className={s.form}
      onSubmit={(event) => {
        event.preventDefault();
        setNow("pending");
        window.setTimeout(() => {
          if (password === "host") {
            window.location.assign(back ? "/prototype/courses" : "/prototype/courses?page=masterclasses");
            return;
          }
          setPassword("");
          setNow(state === "down" ? "down" : "wrong");
        }, 1200);
      }}
    >
      {now === "ended" && <Note tone="info">Your login has ended. Log in again to go back to Courses. Anything you just sent was not saved.</Note>}
      {now === "next" && <Note tone="info">Log in to go on to Courses.</Note>}
      <label htmlFor={id}>Password</label>
      <input
        ref={input}
        id={id}
        type="password"
        autoComplete="current-password"
        required
        value={password}
        disabled={pending}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? `${id}-error` : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      {wrong && (
        <p id={`${id}-error`} className={c.fieldError} role="alert">
          Wrong password.
        </p>
      )}
      {now === "down" && <Note tone="error">The server can&rsquo;t be reached. Try again.</Note>}
      <Btn kind="primary" submit disabled={pending}>
        {pending && <i className={c.spinner} />}
        {pending ? "Logging in…" : "Log in"}
      </Btn>
    </form>
  );
}

const Join = () => (
  <p className={s.join}>
    Here to answer? <a href="/">Join a Masterclass</a>
  </p>
);

function VariantA({ form }: { form: ReactNode }) {
  return (
    <main className={s.aScreen}>
      <section className={s.aBrand}>
        <Wordmark variant="large" />
        <p className={s.aPitch}>Run the room.</p>
      </section>
      <section className={s.aPanel}>
        <div className={s.column}>
          <h1>Host login</h1>
          {form}
          <Join />
        </div>
        <div className={s.theme}>
          <ThemeToggle />
        </div>
      </section>
    </main>
  );
}

function VariantB({ form, card = false }: { form: ReactNode; card?: boolean }) {
  return (
    <main className={`${s.bScreen} ${card ? s.grid : ""}`}>
      <div className={s.column}>
        <Wordmark />
        <div className={card ? s.card : s.bare}>
          <h1>Host login</h1>
          {form}
        </div>
        <Join />
      </div>
      <div className={s.theme}>
        <ThemeToggle />
      </div>
    </main>
  );
}

function VariantC({ form }: { form: ReactNode }) {
  return (
    <main className={s.cScreen}>
      <aside aria-hidden>
        {[0, 1, 2].map((i) => (
          <i key={i} />
        ))}
      </aside>
      <div className={s.cGhost} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} />
        ))}
      </div>
      <section className={s.cBar}>
        <Wordmark />
        <h1>Host login</h1>
        {form}
        <Join />
        <ThemeToggle />
      </section>
    </main>
  );
}

export function LoginPrototype() {
  const params = useSearchParams();
  const key = KEYS.find((k) => k === params.get("variant")) ?? "D";
  const state = STATE_KEYS.find((k) => k === params.get("state")) ?? "plain";
  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(changes)) next.set(name, value);
    window.history.pushState(null, "", `?${next.toString()}`);
  };
  const cycle = (by: number) => go({ variant: KEYS[(KEYS.indexOf(key) + by + KEYS.length) % KEYS.length] ?? "A" });
  const form = <Form key={state} state={state} />;
  return (
    <div className={`${o.root} ${c.root} ${s.root}`} data-accent="red">
      {key === "A" && <VariantA form={form} />}
      {key === "B" && <VariantB form={form} />}
      {key === "C" && <VariantC form={form} />}
      {key === "D" && <VariantB form={form} card />}
      {process.env.NODE_ENV !== "production" && (
        <div className={c.protoBar}>
          <button type="button" onClick={() => cycle(-1)} aria-label="Previous variant">
            ←
          </button>
          <b>
            {key} ({VARIANTS[key]})
          </b>
          <button type="button" onClick={() => cycle(1)} aria-label="Next variant">
            →
          </button>
          <select aria-label="Login scenario" value={state} onChange={(event) => go({ state: event.target.value })}>
            {STATE_KEYS.map((k) => (
              <option key={k} value={k}>
                {STATES[k]}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
