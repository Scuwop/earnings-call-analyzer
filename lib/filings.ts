import { earningsFilings, type EarningsFiling, type SubmissionRecent } from "./edgar";
import { secFetch, submissionsUrl } from "./sec";

type SubmissionsDocument = {
  filings?: {
    recent?: SubmissionRecent;
    files?: Array<{ name?: string }>;
  };
};

type MaybeRecent = SubmissionRecent & {
  filings?: { recent?: SubmissionRecent };
};

/**
 * Item 2.02 filings, walking older submission pages when the newest page
 * does not cover eight quarters. Banks file enough other 8-Ks that one page
 * is often only a year.
 */
export async function gatherEarningsFilings(cik: string, limit: number): Promise<EarningsFiling[]> {
  const response = await secFetch(submissionsUrl(cik));
  if (!response.ok) throw new Error(`submissions ${response.status}`);
  const document = (await response.json()) as SubmissionsDocument;
  const chunks: SubmissionRecent[] = [];
  if (document.filings?.recent?.form) chunks.push(document.filings.recent);
  let found = earningsFilings(concatRecent(chunks), limit);
  for (const file of document.filings?.files ?? []) {
    if (found.length >= limit || !file.name) break;
    const extraResponse = await secFetch(`https://data.sec.gov/submissions/${file.name}`);
    if (!extraResponse.ok) continue;
    const extra = (await extraResponse.json()) as MaybeRecent;
    const recent = Array.isArray(extra.form) ? extra : extra.filings?.recent;
    if (recent?.form) chunks.push(recent);
    found = earningsFilings(concatRecent(chunks), limit);
  }
  return found;
}

function concatRecent(chunks: SubmissionRecent[]): SubmissionRecent {
  const merged: SubmissionRecent = {
    form: [],
    filingDate: [],
    reportDate: [],
    accessionNumber: [],
    items: [],
    primaryDocument: [],
  };
  for (const chunk of chunks) {
    merged.form.push(...chunk.form);
    merged.filingDate.push(...chunk.filingDate);
    merged.reportDate.push(...chunk.reportDate);
    merged.accessionNumber.push(...chunk.accessionNumber);
    merged.items.push(...chunk.items);
    merged.primaryDocument.push(...chunk.primaryDocument);
  }
  return merged;
}
