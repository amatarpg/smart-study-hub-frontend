import { NextResponse } from "next/server";
import {
  BackendUnavailable,
  backendDetail,
  callBackend,
  refreshTokens,
  type Tokens,
} from "@/lib/server/backend";
import { COOKIE, applySessionCookies, clearSessionCookies, setSchoolCookie } from "@/lib/server/session";
import type { Capabilities, School, SessionData, User } from "@/lib/types";

export const dynamic = "force-dynamic";

function readCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];
  if (!raw) return undefined;
  try {
    return decodeURIComponent(raw);
  } catch {
    return undefined;
  }
}

export async function GET(request: Request) {
  const access = readCookie(request, COOKIE.access);
  const refresh = readCookie(request, COOKIE.refresh);
  const schoolCookie = readCookie(request, COOKIE.school);

  if (!access && !refresh) {
    return NextResponse.json({ error: { message: "Sesi tidak ditemukan" } }, { status: 401 });
  }

  try {
    let token = access;
    let rotated: Tokens | null = null;
    let me: User | null = null;
    let schools: School[] = [];

    const load = async (candidate: string) => {
      const [meResult, schoolsResult] = await Promise.all([
        callBackend("users/me", { token: candidate }),
        callBackend("schools?limit=100", { token: candidate }),
      ]);
      return { meResult, schoolsResult };
    };
    const succeeded = (result: { status: number }) => result.status >= 200 && result.status < 300;

    if (token) {
      const result = await load(token);
      if (succeeded(result.meResult) && succeeded(result.schoolsResult)) {
        me = result.meResult.data as User;
        schools = result.schoolsResult.data as School[];
      } else if (result.meResult.status !== 401 && result.schoolsResult.status !== 401) {
        throw new BackendUnavailable(backendDetail(result.meResult.data, result.meResult.status));
      }
    }

    if (!me && refresh) {
      rotated = await refreshTokens(refresh);
      if (rotated) {
        token = rotated.access_token;
        const result = await load(token);
        if (succeeded(result.meResult) && succeeded(result.schoolsResult)) {
          me = result.meResult.data as User;
          schools = result.schoolsResult.data as School[];
        }
      }
    }

    if (!me || !token) {
      const response = NextResponse.json({ error: { message: "Sesi berakhir" } }, { status: 401 });
      clearSessionCookies(response, request);
      return response;
    }

    if (schools.length === 0) {
      const response = NextResponse.json(
        { error: { message: "Akun belum terhubung ke sekolah mana pun" } },
        { status: 403 },
      );
      return response;
    }

    const requestedSchool = schoolCookie;
    const school = schools.find((item) => item.id === requestedSchool) ?? schools[0];

    const currentResult = await callBackend("schools/current", {
      token,
      schoolId: school.id,
    });
    if (!succeeded(currentResult)) {
      const response = NextResponse.json(
        { error: { message: backendDetail(currentResult.data, currentResult.status) } },
        { status: currentResult.status === 401 ? 401 : 502 },
      );
      if (currentResult.status === 401) clearSessionCookies(response, request);
      return response;
    }

    const current = currentResult.data as School & { capabilities: Capabilities };
    const session: SessionData = {
      user: me,
      schools,
      school: { ...school, ...current },
      capabilities: current.capabilities,
    };

    const response = NextResponse.json(session);
    if (rotated) applySessionCookies(response, request, rotated, school.id);
    else if (school.id !== requestedSchool) setSchoolCookie(response, request, school.id);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof BackendUnavailable) {
      return NextResponse.json(
        { error: { message: "Layanan akademik sedang tidak dapat dijangkau. Coba lagi." } },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: { message: "Gagal memuat sesi" } }, { status: 500 });
  }
}
