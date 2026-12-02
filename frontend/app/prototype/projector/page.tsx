// PROTOTYPE, throwaway (branch prototype/projector-screen). Never merge to main.
// Question: what should the Projector screen look like through a whole Masterclass, from a small window to 4K?
// Four variants via ?variant=A|B|C|D; scenes and awkward cases via the purple bar (?bar=0 hides it). No backend.
// Verdict: D (the default): one stage that never moves, plus a side column that changes with the moment.
import QRCode from "qrcode";
import { Suspense } from "react";
import { ProjectorPrototype } from "./prototype";

export default async function Page() {
  const qrSvg = await QRCode.toString("https://quiz.example.com/?code=482913", { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return (
    <Suspense>
      <ProjectorPrototype qrSvg={qrSvg} />
    </Suspense>
  );
}
