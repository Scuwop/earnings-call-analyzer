import Link from "next/link";

export function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-sm text-muted">
      <Link href="/" className="hover:text-fg">
        Julian Menjivar
      </Link>
      <p>Not investment advice. Educational reading of SEC filings.</p>
    </footer>
  );
}
