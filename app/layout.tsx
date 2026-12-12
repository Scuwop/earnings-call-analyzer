import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Earnings desk · Julian Menjivar",
    template: "%s · Earnings desk",
  },
  description:
    "Earnings calendar and filing scores for the largest US companies. Julian Menjivar reads what management filed with the SEC.",
  authors: [{ name: "Julian Menjivar", url: "https://julian-menjivar.vercel.app" }],
  applicationName: "Earnings desk",
};

const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"){document.documentElement.classList.add("light-mode");document.documentElement.style.colorScheme="light"}else{document.documentElement.style.colorScheme="dark"}}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-bg focus:px-3 focus:py-1"
        >
          Skip to content
        </a>
        <Header />
        <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-5 pb-16">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
