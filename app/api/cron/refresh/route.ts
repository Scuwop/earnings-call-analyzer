import { refreshLatest } from "@/lib/refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await refreshLatest();
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "refresh failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
