import { headers } from "next/headers";
import QRCode from "qrcode";

// Server-side only: where phones join a Masterclass, for the Join invitation on today's live screen and
// the Projector screen.

/** The Join link with its Join code (`url`), the address to type (`address`) and its QR code as SVG. */
export type JoinLink = { url: string; address: string; qrSvg: string };

export async function joinLink(joinCode: string): Promise<JoinLink> {
  const url = `${await siteOrigin()}/?code=${joinCode}`;
  const qrSvg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { url, address: url.replace(/^https?:\/\//, "").replace(/\/\?.*$/, ""), qrSvg };
}

// The address phones use: the browser's host as seen through Caddy (which sets x-forwarded-proto).
async function siteOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  return `${protocol}://${host}`;
}
