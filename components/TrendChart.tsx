import type { Analysis } from "@/lib/schema";

export function TrendChart({ analyses }: { analyses: Analysis[] }) {
  const points = [...analyses].sort((a, b) => a.announcementDate.localeCompare(b.announcementDate));
  if (points.length === 0) return null;
  const width = 640;
  const height = 168;
  const padX = 28;
  const padY = 18;
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : padX + (index * (width - padX * 2)) / (points.length - 1);
    const y = padY + ((100 - point.overallScore) * (height - padY * 2)) / 100;
    return { x, y, point };
  });
  const line = coords.map((coord, index) => `${index === 0 ? "M" : "L"} ${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`).join(" ");

  return (
    <figure>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" className="w-full" aria-labelledby="trend-title">
        <title id="trend-title">Score trend from older filings on the left to the latest on the right</title>
        {[0, 50, 100].map((mark) => {
          const y = padY + ((100 - mark) * (height - padY * 2)) / 100;
          return (
            <g key={mark}>
              <line x1={padX} x2={width - padX} y1={y} y2={y} stroke="var(--border)" strokeWidth="1" />
              <text x="0" y={y + 4} fill="var(--muted)" fontSize="11">
                {mark}
              </text>
            </g>
          );
        })}
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
        {coords.map((coord) => (
          <a key={coord.point.id} href={`/reports/${coord.point.ticker}/${coord.point.accession}`}>
            <circle cx={coord.x} cy={coord.y} r="5" fill="var(--bg)" stroke="var(--accent)" strokeWidth="2.5" />
          </a>
        ))}
      </svg>
      <figcaption className="sr-only">
        {points.map((point) => `${point.periodLabel} scored ${point.overallScore} on ${point.announcementDate}.`).join(" ")}
      </figcaption>
    </figure>
  );
}
