export const SECTORS = [
  "Technology",
  "Communication",
  "Consumer",
  "Financials",
  "Health care",
  "Energy",
  "Industrials",
] as const;

export type Sector = (typeof SECTORS)[number];

export type UniverseCompany = {
  ticker: string;
  name: string;
  cik: string;
  sector: Sector;
  bank: boolean;
  /** Approximate size rank for display. Not a live market-cap feed. */
  rank: number;
};

/**
 * Largest US listings as of late 2026, plus the major banks named in the brief
 * (JPM, GS, MS, BAC, C, WFC) when they sit near the edge of the top 50.
 * CIKs are the SEC company_tickers.json values.
 */
export const UNIVERSE: readonly UniverseCompany[] = [
  { ticker: "NVDA", name: "NVIDIA", cik: "1045810", sector: "Technology", bank: false, rank: 1 },
  { ticker: "AAPL", name: "Apple", cik: "320193", sector: "Technology", bank: false, rank: 2 },
  { ticker: "MSFT", name: "Microsoft", cik: "789019", sector: "Technology", bank: false, rank: 3 },
  { ticker: "GOOGL", name: "Alphabet", cik: "1652044", sector: "Communication", bank: false, rank: 4 },
  { ticker: "AMZN", name: "Amazon", cik: "1018724", sector: "Consumer", bank: false, rank: 5 },
  { ticker: "META", name: "Meta", cik: "1326801", sector: "Communication", bank: false, rank: 6 },
  { ticker: "AVGO", name: "Broadcom", cik: "1730168", sector: "Technology", bank: false, rank: 7 },
  { ticker: "TSLA", name: "Tesla", cik: "1318605", sector: "Consumer", bank: false, rank: 8 },
  { ticker: "BRK-B", name: "Berkshire Hathaway", cik: "1067983", sector: "Financials", bank: false, rank: 9 },
  { ticker: "LLY", name: "Eli Lilly", cik: "59478", sector: "Health care", bank: false, rank: 10 },
  { ticker: "JPM", name: "JPMorgan Chase", cik: "19617", sector: "Financials", bank: true, rank: 11 },
  { ticker: "WMT", name: "Walmart", cik: "104169", sector: "Consumer", bank: false, rank: 12 },
  { ticker: "V", name: "Visa", cik: "1403161", sector: "Financials", bank: false, rank: 13 },
  { ticker: "ORCL", name: "Oracle", cik: "1341439", sector: "Technology", bank: false, rank: 14 },
  { ticker: "UNH", name: "UnitedHealth", cik: "731766", sector: "Health care", bank: false, rank: 15 },
  { ticker: "XOM", name: "ExxonMobil", cik: "2115436", sector: "Energy", bank: false, rank: 16 },
  { ticker: "MA", name: "Mastercard", cik: "1141391", sector: "Financials", bank: false, rank: 17 },
  { ticker: "JNJ", name: "Johnson & Johnson", cik: "200406", sector: "Health care", bank: false, rank: 18 },
  { ticker: "COST", name: "Costco", cik: "909832", sector: "Consumer", bank: false, rank: 19 },
  { ticker: "HD", name: "Home Depot", cik: "354950", sector: "Consumer", bank: false, rank: 20 },
  { ticker: "PG", name: "Procter & Gamble", cik: "80424", sector: "Consumer", bank: false, rank: 21 },
  { ticker: "NFLX", name: "Netflix", cik: "1065280", sector: "Communication", bank: false, rank: 22 },
  { ticker: "ABBV", name: "AbbVie", cik: "1551152", sector: "Health care", bank: false, rank: 23 },
  { ticker: "BAC", name: "Bank of America", cik: "70858", sector: "Financials", bank: true, rank: 24 },
  { ticker: "KO", name: "Coca-Cola", cik: "21344", sector: "Consumer", bank: false, rank: 25 },
  { ticker: "CVX", name: "Chevron", cik: "93410", sector: "Energy", bank: false, rank: 26 },
  { ticker: "CRM", name: "Salesforce", cik: "1108524", sector: "Technology", bank: false, rank: 27 },
  { ticker: "AMD", name: "AMD", cik: "2488", sector: "Technology", bank: false, rank: 28 },
  { ticker: "MRK", name: "Merck", cik: "310158", sector: "Health care", bank: false, rank: 29 },
  { ticker: "PEP", name: "PepsiCo", cik: "77476", sector: "Consumer", bank: false, rank: 30 },
  { ticker: "CSCO", name: "Cisco", cik: "858877", sector: "Technology", bank: false, rank: 31 },
  { ticker: "TMO", name: "Thermo Fisher", cik: "97745", sector: "Health care", bank: false, rank: 32 },
  { ticker: "WFC", name: "Wells Fargo", cik: "72971", sector: "Financials", bank: true, rank: 33 },
  { ticker: "ABT", name: "Abbott", cik: "1800", sector: "Health care", bank: false, rank: 34 },
  { ticker: "MCD", name: "McDonald's", cik: "63908", sector: "Consumer", bank: false, rank: 35 },
  { ticker: "LIN", name: "Linde", cik: "1707925", sector: "Industrials", bank: false, rank: 36 },
  { ticker: "ACN", name: "Accenture", cik: "1467373", sector: "Technology", bank: false, rank: 37 },
  { ticker: "GE", name: "GE Aerospace", cik: "40545", sector: "Industrials", bank: false, rank: 38 },
  { ticker: "IBM", name: "IBM", cik: "51143", sector: "Technology", bank: false, rank: 39 },
  { ticker: "CAT", name: "Caterpillar", cik: "18230", sector: "Industrials", bank: false, rank: 40 },
  { ticker: "NOW", name: "ServiceNow", cik: "1373715", sector: "Technology", bank: false, rank: 41 },
  { ticker: "PM", name: "Philip Morris", cik: "1413329", sector: "Consumer", bank: false, rank: 42 },
  { ticker: "ISRG", name: "Intuitive Surgical", cik: "1035267", sector: "Health care", bank: false, rank: 43 },
  { ticker: "GS", name: "Goldman Sachs", cik: "886982", sector: "Financials", bank: true, rank: 44 },
  { ticker: "DIS", name: "Disney", cik: "1744489", sector: "Communication", bank: false, rank: 45 },
  { ticker: "INTU", name: "Intuit", cik: "896878", sector: "Technology", bank: false, rank: 46 },
  { ticker: "QCOM", name: "Qualcomm", cik: "804328", sector: "Technology", bank: false, rank: 47 },
  { ticker: "TXN", name: "Texas Instruments", cik: "97476", sector: "Technology", bank: false, rank: 48 },
  { ticker: "AMGN", name: "Amgen", cik: "318154", sector: "Health care", bank: false, rank: 49 },
  { ticker: "MS", name: "Morgan Stanley", cik: "895421", sector: "Financials", bank: true, rank: 50 },
  { ticker: "C", name: "Citigroup", cik: "831001", sector: "Financials", bank: true, rank: 51 },
  { ticker: "SPGI", name: "S&P Global", cik: "64040", sector: "Financials", bank: false, rank: 52 },
  { ticker: "BKNG", name: "Booking", cik: "1075531", sector: "Consumer", bank: false, rank: 53 },
  { ticker: "RTX", name: "RTX", cik: "101829", sector: "Industrials", bank: false, rank: 54 },
  { ticker: "PLTR", name: "Palantir", cik: "1321655", sector: "Technology", bank: false, rank: 55 },
  { ticker: "MU", name: "Micron", cik: "723125", sector: "Technology", bank: false, rank: 56 },
];

export function companyByTicker(ticker: string): UniverseCompany | undefined {
  const key = ticker.toUpperCase();
  return UNIVERSE.find((company) => company.ticker === key);
}
