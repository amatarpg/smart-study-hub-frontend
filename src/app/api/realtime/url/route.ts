import { NextResponse } from "next/server";
import { API_URL } from "@/lib/server/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!API_URL) {
    return NextResponse.json({ detail: "STUDYHUB_API_URL belum diatur" }, { status: 503 });
  }
  const url = `${API_URL.replace(/^http/i, "ws")}/ws`;
  return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
}
