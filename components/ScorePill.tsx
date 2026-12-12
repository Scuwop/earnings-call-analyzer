import { scoreBand } from "@/lib/rubric";

const CLASS_NAME = {
  high: "text-accent",
  mid: "text-gold",
  low: "text-coral",
} as const;

export function ScorePill({ score, size = "md" }: { score: number | null; size?: "md" | "lg" }) {
  if (score == null) {
    return <span className="text-sm text-muted">Not scored</span>;
  }
  const band = scoreBand(score);
  const sizeClass = size === "lg" ? "text-6xl leading-none" : "text-xl leading-none";
  return (
    <span className={`font-display font-medium ${sizeClass} ${CLASS_NAME[band]}`}>
      <span className="sr-only">Score </span>
      {score}
    </span>
  );
}
