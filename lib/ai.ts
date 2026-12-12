import { generateText, Output } from "ai";
import { aiDraftSchema, DEFAULT_MODEL, type AiDraft } from "./schema";

const SYSTEM = `You score an SEC earnings press release for a student research desk.
Read only the filing text you are given. Do not invent numbers, quotes, or guidance.
Quotes in greenFlags and redFlags must be copied verbatim from the filing.
Score each dimension from 0 to 100:
- guidanceDirection: 80+ if guidance was raised, about 60 if reaffirmed, about 30 if lowered, about 15 if withdrawn, 50 if unclear.
- toneAndConfidence: higher when management sounds specific and confident, lower when the body is dominated by caution.
- resultsVsPrior: higher when revenue or EPS grew versus the prior year, lower when they shrank.
- risksAndHedging: higher when risks are specific and limited, lower when hedging and unresolved risks pile up. Ignore the standard safe-harbor paragraph.
- capitalReturn: higher for dividend increases and buybacks, lower for cuts, near 45 if capital return is absent.
Write the summary in plain English, two or three sentences, with no jargon and no investment advice.
Return every dimension key exactly once.`;

export function aiConfigured(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
}

export function activeModel(): string {
  return process.env.AI_GATEWAY_MODEL || DEFAULT_MODEL;
}

/** One structured call. Returns null when the gateway is unavailable or the draft fails. */
export async function draftWithAi(input: {
  company: string;
  ticker: string;
  periodLabel: string;
  text: string;
}): Promise<AiDraft | null> {
  if (!aiConfigured()) return null;
  const excerpt = input.text.slice(0, 16_000);
  try {
    const { output } = await generateText({
      model: activeModel(),
      output: Output.object({
        schema: aiDraftSchema,
        name: "earnings_analysis",
        description: "Scores and evidence from one SEC earnings exhibit",
      }),
      system: SYSTEM,
      prompt: `Company: ${input.company} (${input.ticker})
Period: ${input.periodLabel}
Filing text:
${excerpt}`,
      maxOutputTokens: 1800,
    });
    const parsed = aiDraftSchema.safeParse(output);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown AI error";
    console.error(`AI draft failed for ${input.ticker}: ${message}`);
    return null;
  }
}
