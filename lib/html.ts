const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  bull: " ",
  middot: " ",
};

export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
    })
    .replace(/&([a-z]+);/gi, (full, name: string) => NAMED[name.toLowerCase()] ?? full);
}

/** Turn an EDGAR exhibit (HTML or SGML-wrapped HTML) into readable text. */
export function htmlToText(raw: string): string {
  let source = raw;
  const wrapped = source.match(/<TEXT>([\s\S]*?)<\/TEXT>/i);
  if (wrapped) source = wrapped[1] ?? source;
  source = source.replace(/<script[\s\S]*?<\/script>/gi, " ");
  source = source.replace(/<style[\s\S]*?<\/style>/gi, " ");
  source = source.replace(/<ix:header[\s\S]*?<\/ix:header>/gi, " ");
  source = source.replace(/<br\s*\/?>/gi, "\n");
  source = source.replace(/<\/(p|div|tr|h1|h2|h3|h4|li|table|section)>/gi, "\n");
  source = source.replace(/<\/t[dh]>/gi, " ");
  source = source.replace(/<[^>]+>/g, " ");
  source = decodeEntities(source);
  source = source.replace(/\r/g, "");
  source = source.replace(/[ \t]+\n/g, "\n");
  source = source.replace(/\n{3,}/g, "\n\n");
  source = source.replace(/[ \t]{2,}/g, " ");
  return source
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^(document|type|sequence|filename|description)$/i.test(line))
    .join("\n")
    .trim();
}

/** Drop the safe-harbor block so boilerplate hedging does not dominate the risk score. */
export function managementBody(text: string): string {
  const cut = text.search(/\b(forward[- ]looking statements|cautionary statement regarding forward|safe harbor statement)\b/i);
  if (cut > 700) return text.slice(0, cut).trim();
  return text.trim();
}

export function sentencesOf(text: string): string[] {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return [];
  return flat
    .split(/(?<=[.!?])\s+(?=[A-Z“"$])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 24 && sentence.length <= 420);
}

export function clipQuote(sentence: string): string {
  if (sentence.length <= 320) return sentence;
  const slice = sentence.slice(0, 320);
  const space = slice.lastIndexOf(" ");
  return space > 180 ? slice.slice(0, space) : slice;
}

export function quoteInText(text: string, quote: string): boolean {
  const norm = (value: string) => value.replace(/\s+/g, " ").trim();
  return norm(text).includes(norm(quote));
}
