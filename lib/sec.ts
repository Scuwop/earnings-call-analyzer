/** SEC fair-access policy: identify the app and a contact in every request. */
export const SEC_USER_AGENT =
  process.env.SEC_USER_AGENT ??
  "EarningsDesk/1.0 (Julian Menjivar educational project; https://julian-menjivar.vercel.app)";

export const SEC_MIN_INTERVAL_MS = 140;

export function padCik(cik: string | number): string {
  return String(cik).replace(/\D/g, "").padStart(10, "0");
}

export function archiveCik(cik: string | number): string {
  return String(Number(String(cik).replace(/\D/g, "")));
}

export function submissionsUrl(cik: string | number): string {
  return `https://data.sec.gov/submissions/CIK${padCik(cik)}.json`;
}

export function companyFactsUrl(cik: string | number): string {
  return `https://data.sec.gov/api/xbrl/companyfacts/CIK${padCik(cik)}.json`;
}

export function filingIndexUrl(cik: string | number, accession: string): string {
  const compact = accession.replaceAll("-", "");
  return `https://www.sec.gov/Archives/edgar/data/${archiveCik(cik)}/${compact}/${accession}-index.json`;
}

export function filingIndexHtml(cik: string | number, accession: string): string {
  const compact = accession.replaceAll("-", "");
  return `https://www.sec.gov/Archives/edgar/data/${archiveCik(cik)}/${compact}/${accession}-index.html`;
}

let queue: Promise<void> = Promise.resolve();
let lastStart = 0;

export function paceSec(): Promise<void> {
  const run = queue.then(async () => {
    const wait = Math.max(0, lastStart + SEC_MIN_INTERVAL_MS - Date.now());
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastStart = Date.now();
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function secFetch(url: string, attempt = 0): Promise<Response> {
  await paceSec();
  const response = await fetch(url, {
    headers: {
      "User-Agent": SEC_USER_AGENT,
      Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
    },
    redirect: "follow",
  });
  if ((response.status === 429 || response.status === 503) && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    return secFetch(url, attempt + 1);
  }
  return response;
}
