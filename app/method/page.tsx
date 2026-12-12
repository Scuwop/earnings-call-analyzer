import type { Metadata } from "next";
import { Disclaimer } from "@/components/Disclaimer";
import { DEFAULT_MODEL } from "@/lib/schema";
import { RUBRIC, rubricWeightTotal } from "@/lib/rubric";
import { SEC_USER_AGENT } from "@/lib/sec";

export const metadata: Metadata = { title: "Method" };

export default function MethodPage() {
  return (
    <>
      <p className="text-sm font-medium tracking-wide text-accent">how the number is made</p>
      <h1 className="font-display mt-3 text-4xl tracking-tight sm:text-5xl">Method</h1>
      <div className="mt-6 max-w-2xl space-y-4 text-lg">
        <p>
          Past dates come from the SEC submissions API. A report is included when the filing is an
          8-K or 8-K/A and item 2.02 is present. That item is how a company tells the SEC it
          published earnings.
        </p>
        <p>
          The text is the EX-99.1 earnings press release, plus prepared remarks when they are filed
          as another EX-99 exhibit. Full call transcripts are usually paywalled. This desk does not
          use them, and every report page says exactly which exhibit was read.
        </p>
        <p>
          Revenue context comes from the SEC companyfacts API. It is used when the release does not
          state a clean year-over-year percent, and the note on the score says so.
        </p>
        <p>
          Upcoming dates are estimated from the median gap between that company&apos;s own
          announcements, then snapped to the weekday it usually reports. They are labeled
          estimated. They are not a company-announced date.
        </p>
      </div>

      <section className="mt-10" aria-labelledby="weights-heading">
        <h2 id="weights-heading" className="font-display text-2xl">
          Rubric · {rubricWeightTotal()} points
        </h2>
        <ol className="mt-4 space-y-3">
          {RUBRIC.map((item) => (
            <li key={item.key} className="desk-card">
              <p className="text-xs tracking-wide text-accent uppercase">
                {item.label} · weight {item.weight}
              </p>
              <p className="mt-2 text-sm">{item.help}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-2xl text-sm text-muted">
          Overall score = round of the weighted average. A higher risks score means less hedging,
          not more. Capital return is higher when the filing discusses a dividend increase or a
          buyback.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="ai-heading">
        <h2 id="ai-heading" className="font-display text-2xl">
          Model and cache
        </h2>
        <p className="mt-3 max-w-2xl">
          When a key is available, one filing is sent once through the Vercel AI SDK and AI Gateway,
          using structured output. The default model is {DEFAULT_MODEL}. On Vercel the gateway
          authenticates with OIDC. Locally, set AI_GATEWAY_API_KEY. The overall score is still
          recomputed from the rubric weights.
        </p>
        <p className="mt-3 max-w-2xl">
          If the gateway is down, the deterministic fallback scorer uses the same rubric: percents
          and guidance verbs from the release, tone and hedge counts, and capital-return phrases.
          Those rows are marked deterministic fallback. Opening a page never starts a new analysis.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          SEC requests send this User-Agent: {SEC_USER_AGENT}. Set SEC_USER_AGENT to a contact email
          if you run the seed yourself.
        </p>
      </section>
      <Disclaimer />
    </>
  );
}
