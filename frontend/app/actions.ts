"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { textField } from "@/lib/form-data";
import type { ActionState } from "@/lib/form-feedback";
import { joinMasterclass, PARTICIPANT_COOKIE } from "@/lib/participant";

/** What the join form says: a failure, or nothing (joining redirects). Echoes the Join code so it isn't wiped. */
export type JoinState = ActionState & { joinCode?: string };

export async function join(_previous: JoinState, formData: FormData): Promise<JoinState> {
  const joinCode = textField(formData, "joinCode").replace(/\s/g, "");
  if (!/^[0-9]{6}$/.test(joinCode)) return { kind: "failed", joinCode, error: "A Join code has 6 digits." };

  let result;
  try {
    result = await joinMasterclass(joinCode);
  } catch {
    return { kind: "failed", joinCode, error: "The server can't be reached. Try again." };
  }
  if (result.kind === "refused") return { kind: "failed", joinCode, error: "No open Masterclass has this Join code." };

  // Behind Caddy the browser talks HTTPS, so the cookie can be Secure; plain HTTP locally.
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(PARTICIPANT_COOKIE, result.cookie.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    expires: result.cookie.expires,
  });
  redirect("/play");
}
