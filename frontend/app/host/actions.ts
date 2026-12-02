"use server";

import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { backendUrl } from "@/lib/backend";
import { importCourse, type ImportOutcome } from "@/lib/courses";
import { textField } from "@/lib/form-data";
import { IMPORT_NO_CLEAR_ANSWER } from "@/lib/import-preview";
import type { ActionState } from "@/lib/form-feedback";
import { closeMasterclass, createMasterclass, deleteMasterclass, openMasterclass } from "@/lib/masterclasses";
import { HOST_COOKIE, HOST_LOGIN_PATH } from "@/lib/host-cookie";
import { returnPath } from "@/lib/host-login";
import { readHostCookie } from "@/lib/host-session";

/**
 * What the login form says: a wrong password (the field's error), a failure, or nothing (a login redirects to
 * the page in the form's `next`, or the back office).
 */
export type LoginState = ActionState | { kind: "wrong-password" };

const BACKEND_TIMEOUT_MS = 10000; // Hashing the password takes a moment on purpose.

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const password = textField(formData, "password");

  let response: Response;
  try {
    response = await fetch(`${backendUrl()}/api/host/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
  } catch {
    return { kind: "failed", error: "The server can't be reached. Try again." };
  }
  if (response.status === 401) return { kind: "wrong-password" };

  const session = response.ok ? readHostCookie(response.headers.getSetCookie()) : null;
  if (!session) return { kind: "failed", error: `Login failed (HTTP ${response.status}). Try again.` };

  // Behind Caddy the browser talks HTTPS, so the cookie can be Secure; plain HTTP locally.
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(HOST_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    expires: session.expires,
  });
  redirect(returnPath(formData.get("next")));
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const session = cookieStore.get(HOST_COOKIE)?.value;
  if (session) {
    // The session lives in the cookie; the backend call just mirrors the logout there.
    await fetch(`${backendUrl()}/api/host/logout`, {
      method: "POST",
      headers: { cookie: `${HOST_COOKIE}=${session}` },
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    }).catch(() => undefined);
  }
  cookieStore.delete(HOST_COOKIE);
  redirect(HOST_LOGIN_PATH);
}

/**
 * What the import drawer says: what was imported, why the backend refused the Import file (nothing was
 * changed), or no clear answer (the Course may or may not have changed, so the file stays chosen).
 */
export type ImportState = ActionState<ImportOutcome>;

export async function importCourseFile(_previous: ImportState, formData: FormData): Promise<ImportState> {
  const file = formData.get("file");
  if (!(file instanceof File)) return { kind: "refused", problems: ["Choose an Import file to upload."] };
  if (file.size === 0) return { kind: "refused", problems: ["The Import file is empty."] };

  return act(async () => importCourse(await file.text()), IMPORT_NO_CLEAR_ANSWER);
}

/**
 * What the New Masterclass form says when it stays: why the Masterclass was refused, or a failure. Created, it
 * goes to the new Masterclass's Overview instead. Echoes the typed Name and the chosen Course, so a refusal or
 * failure doesn't wipe them (React resets a form's uncontrolled fields after its action).
 */
export type CreateMasterclassState = ActionState & { name?: string; courseId?: number };

export async function createMasterclassAction(
  _previous: CreateMasterclassState,
  formData: FormData,
): Promise<CreateMasterclassState> {
  const courseId = Number(formData.get("courseId"));
  const name = textField(formData, "name");

  let created: number | undefined;
  const state = await act(async () => {
    const result = await createMasterclass(courseId, name);
    if ("problems" in result) return result;
    created = result.masterclass.id;
    return { problems: [] };
  }, "Creating the Masterclass failed. Try again.");
  if (created !== undefined) redirect(`/host/masterclass/${created}`);
  return { ...state, name, courseId };
}

/** What a Masterclass change tells its form; done says nothing, since the page shows the change. */
export type MasterclassActionState = ActionState;

/** Closes the Masterclass from its page or its live screen, which then show it Closed. */
export async function closeMasterclassAction(masterclassId: number): Promise<MasterclassActionState> {
  return act(() => closeMasterclass(masterclassId), "Closing the Masterclass failed. Try again.");
}

/**
 * Deletes a Draft or Closed Masterclass from its page, then goes to the
 * Masterclasses page: its own page would be "not found". A refusal or failure stays in the dialog.
 */
export async function deleteMasterclassAction(masterclassId: number): Promise<MasterclassActionState> {
  const state = await act(() => deleteMasterclass(masterclassId), "Deleting the Masterclass failed. Try again.");
  if (state.kind === "done") redirect("/host");
  return state;
}

/**
 * Opens a Draft Masterclass from its page or its live screen, which then show the Join code. Refused (with
 * problems) while another Masterclass is Open, naming the one to close first.
 */
export async function openMasterclassAction(masterclassId: number): Promise<MasterclassActionState> {
  return act(() => openMasterclass(masterclassId), "Opening the Masterclass failed. Try again.");
}

// Makes the change and refreshes the page (done, with what came of it), or passes on why the backend
// refused it (no problems means it was made); `failure` is for anything else.
async function act<Outcome = never>(
  change: () => Promise<{ problems: string[] } | { outcome: Outcome }>,
  failure: string,
): Promise<ActionState<Outcome>> {
  try {
    const result = await change();
    if ("problems" in result && result.problems.length > 0) return { kind: "refused", problems: result.problems };
    refresh();
    return "outcome" in result ? { kind: "done", outcome: result.outcome } : { kind: "done" };
  } catch (error) {
    unstable_rethrow(error); // hostFetch redirects to the login page when the session has ended.
    return { kind: "failed", error: failure };
  }
}
