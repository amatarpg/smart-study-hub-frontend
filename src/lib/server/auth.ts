import "server-only";
import { NextResponse } from "next/server";
import { BackendUnavailable, callBackend, type Tokens } from "./backend";
import { applySessionCookies } from "./session";
import type { School } from "@/lib/types";

export async function loginWithPassword(
  request: Request,
  email: string,
  password: string,
): Promise<NextResponse> {
  try {
    const login = await callBackend("auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (login.status !== 200 || !login.data) {
      if (login.status === 429) {
        return NextResponse.json(
          { error: { message: "Terlalu banyak percobaan masuk. Tunggu satu menit lalu coba lagi." } },
          { status: 429 },
        );
      }
      if (login.status === 410 || login.status >= 500) {
        return NextResponse.json(
          { error: { message: "Layanan akademik sedang berhenti atau tidak dapat dijangkau. Coba lagi sebentar lagi." } },
          { status: 503 },
        );
      }
      if (login.status === 400 || login.status === 401 || login.status === 403) {
        return NextResponse.json(
          { error: { message: "Email atau kata sandi tidak cocok" } },
          { status: 401 },
        );
      }
      console.error("[auth] unexpected login status", login.status, login.text.slice(0, 200));
      return NextResponse.json(
        { error: { message: "Layanan akademik tidak dapat memproses permintaan masuk. Coba lagi atau hubungi admin sekolah." } },
        { status: 502 },
      );
    }

    const tokens = login.data as Tokens;
    const schoolsResult = await callBackend("schools?limit=100", { token: tokens.access_token });
    if (schoolsResult.status !== 200) {
      return NextResponse.json(
        { error: { message: "Akun berhasil diverifikasi, tetapi sekolah tidak dapat dimuat. Coba lagi." } },
        { status: 502 },
      );
    }
    const schools = (Array.isArray(schoolsResult.data) ? schoolsResult.data : []) as School[];
    if (schools.length === 0) {
      return NextResponse.json(
        { error: { message: "Akun ini belum terhubung ke sekolah mana pun. Hubungi admin sekolah." } },
        { status: 403 },
      );
    }

    const school = schools[0];
    const response = NextResponse.json({ ok: true, school, schools });
    applySessionCookies(response, request, tokens, school.id);
    return response;
  } catch (error) {
    if (error instanceof BackendUnavailable) {
      return NextResponse.json(
        { error: { message: "Layanan akademik sedang tidak dapat dijangkau. Coba lagi sebentar lagi." } },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: { message: "Terjadi kesalahan tak terduga" } }, { status: 500 });
  }
}
