import { NextResponse } from "next/server";
import { loginWithPassword } from "@/lib/server/auth";
import { sameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

interface LoginBody {
  email?: unknown;
  password?: unknown;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: { message: "Permintaan ditolak" } }, { status: 403 });
  }

  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: { message: "Format permintaan tidak valid" } }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json(
      { error: { message: "Email dan kata sandi wajib diisi" } },
      { status: 400 },
    );
  }
  if (email.length > 320 || password.length > 128) {
    return NextResponse.json({ error: { message: "Email atau kata sandi tidak valid" } }, { status: 400 });
  }

  return loginWithPassword(request, email, password);
}
