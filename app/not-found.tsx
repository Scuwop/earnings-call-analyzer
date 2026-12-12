import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pt-10">
      <p className="text-sm font-medium text-accent">404</p>
      <h1 className="font-display mt-2 text-4xl tracking-tight">This page is not here.</h1>
      <p className="mt-4">
        <Link href="/" className="jm-link">
          Back to the desk
        </Link>
      </p>
    </div>
  );
}
