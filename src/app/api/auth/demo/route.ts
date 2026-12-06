import { NextResponse } from "next/server";
import { loginWithPassword } from "@/lib/server/auth";
import { sameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const DEMO_ACCOUNTS: Record<string, string> = {
  admin: "admin@demo.sshf",
  teacher: "teacher@demo.sshf",
  student: "s1@demo.sshf",
};

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: { message: "Permintaan ditolak" } }, { status: 403 });
  }

  let body: { role?: unknown };
  try {
    body = (await request.json()) as { role?: unknown };
  } catch {
    return NextResponse.json({ error: { message: "Format permintaan tidak valid" } }, { status: 400 });
  }

  const email = typeof body.role === "string" ? DEMO_ACCOUNTS[body.role] : undefined;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) {
    return NextResponse.json(
      { error: { message: "Akun demo tidak tersedia di lingkungan ini." } },
      { status: 503 },
    );
  }

  return loginWithPassword(request, email, password);
}
