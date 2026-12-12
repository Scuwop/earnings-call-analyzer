export type SubmissionRecent = {
  form: string[];
  filingDate: string[];
  reportDate: string[];
  accessionNumber: string[];
  items: string[];
  primaryDocument: string[];
};

export type EarningsFiling = {
  form: string;
  filingDate: string;
  reportDate: string;
  accessionNumber: string;
  items: string[];
  primaryDocument: string;
};

export function itemTokens(items: string | null | undefined): string[] {
  if (!items) return [];
  return items
    .split(/[,;\s]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function isEarningsItem(items: string | null | undefined): boolean {
  return itemTokens(items).includes("2.02");
}

/**
 * Item 2.02 8-Ks are the earnings release. Prefer the original 8-K over an amendment
 * for the same period, and keep the newest announcements first.
 */
export function earningsFilings(recent: SubmissionRecent, limit = 12): EarningsFiling[] {
  const length = recent.form?.length ?? 0;
  const found: EarningsFiling[] = [];
  for (let index = 0; index < length; index += 1) {
    const form = recent.form[index] ?? "";
    if (form !== "8-K" && form !== "8-K/A") continue;
    const items = itemTokens(recent.items[index]);
    if (!items.includes("2.02")) continue;
    const filingDate = recent.filingDate[index] ?? "";
    const reportDate = recent.reportDate[index] || filingDate;
    const accessionNumber = recent.accessionNumber[index] ?? "";
    if (!filingDate || !accessionNumber) continue;
    found.push({
      form,
      filingDate,
      reportDate,
      accessionNumber,
      items,
      primaryDocument: recent.primaryDocument[index] ?? "",
    });
  }

  const byPeriod = new Map<string, EarningsFiling>();
  for (const filing of found) {
    const key = filing.reportDate || filing.accessionNumber;
    const previous = byPeriod.get(key);
    if (!previous) {
      byPeriod.set(key, filing);
      continue;
    }
    if (previous.form === "8-K/A" && filing.form === "8-K") byPeriod.set(key, filing);
  }

  return [...byPeriod.values()]
    .sort((a, b) => b.filingDate.localeCompare(a.filingDate) || b.accessionNumber.localeCompare(a.accessionNumber))
    .slice(0, limit);
}

export type IndexFile = {
  type?: string;
  doc?: string;
  "doc-href"?: string;
  desc?: string;
  file?: IndexFile;
};

export type FilingIndex = {
  filingDocs?: {
    "format-files"?: { files?: IndexFile[] };
  };
};

export type ExhibitRef = {
  type: string;
  name: string;
  description: string;
  url: string;
};

function unwrap(file: IndexFile): IndexFile {
  return file.file ?? file;
}

function exhibitRank(exhibit: ExhibitRef): number {
  const blob = `${exhibit.type} ${exhibit.description} ${exhibit.name}`.toLowerCase();
  if (exhibit.type === "EX-99.1") return 0;
  if (/remark|prepared|conference|script|shareholder letter/.test(blob)) return 1;
  if (exhibit.type === "EX-99.2") return 2;
  return 3 + (Number(exhibit.type.split(".")[1]) || 9);
}

/** Earnings releases and prepared remarks are filed as Exhibit 99. */
export function pickEarningExhibits(index: FilingIndex): ExhibitRef[] {
  const files = index.filingDocs?.["format-files"]?.files ?? [];
  const exhibits: ExhibitRef[] = [];
  for (const entry of files) {
    const file = unwrap(entry);
    const type = (file.type ?? "").toUpperCase().trim();
    if (!type.startsWith("EX-99")) continue;
    const url = file["doc-href"];
    if (!url) continue;
    const description = (file.desc ?? type).replace(/<[^>]+>/g, "").trim();
    if (/\.(jpg|jpeg|png|gif)$/i.test(file.doc ?? "")) continue;
    exhibits.push({
      type,
      name: file.doc ?? type,
      description,
      url,
    });
  }
  exhibits.sort((a, b) => exhibitRank(a) - exhibitRank(b) || a.type.localeCompare(b.type));
  const seen = new Set<string>();
  return exhibits.filter((exhibit) => {
    if (seen.has(exhibit.url)) return false;
    seen.add(exhibit.url);
    return true;
  }).slice(0, 3);
}
