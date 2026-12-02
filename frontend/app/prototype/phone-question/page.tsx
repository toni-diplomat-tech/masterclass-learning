// PROTOTYPE, throwaway (branch prototype/phone-question). Never merge to main.
// Question: how should the phone's Question screen look so it fits without page scroll?
// Three variants of the compact Workshop · Question n of N · Difficulty row, switchable via ?variant=A|B|C,
// inside an app-like shell (fixed header: logo mark + Nickname; pinned meta + countdown; inner scroll).
// ?long=1 swaps in a long Question with long options to test the inner scroll.
import { PhoneQuestionPrototype } from "./prototype";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { variant, long } = await searchParams;
  return <PhoneQuestionPrototype variant={typeof variant === "string" ? variant : "A"} long={long === "1"} />;
}
