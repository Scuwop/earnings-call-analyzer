import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/calendar", label: "Calendar" },
  { href: "/companies", label: "Companies" },
  { href: "/method", label: "Method" },
];

export function Header() {
  return (
    <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
      <Link href="/" aria-label="Earnings desk home" className="text-fg">
        <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="currentColor" />
          <circle cx="16" cy="16" r="11" fill="none" stroke="var(--accent)" strokeWidth="1.6" />
          <path
            d="M10.4 10.6h11.2M10.4 10.6v10.8M10.4 16h7.2M10.4 21.4h11.2"
            fill="none"
            stroke="var(--bg)"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </Link>
      <nav className="order-3 flex w-full flex-wrap gap-x-4 gap-y-1 text-sm sm:order-none sm:w-auto" aria-label="pages">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="text-muted hover:text-fg">
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto">
        <ThemeToggle />
      </div>
    </header>
  );
}
