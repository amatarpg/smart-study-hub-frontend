import { NextResponse, type NextRequest } from "next/server";
import {
  BackendUnavailable,
  backendDetail,
  callBackend,
  refreshTokens,
  type Tokens,
} from "@/lib/server/backend";
import { COOKIE, applySessionCookies, clearSessionCookies, sameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const ALLOWED_ROOTS = new Set([
  "schools",
  "users",
  "subjects",
  "classes",
  "expertise-programs",
  "academic-years",
  "academic-periods",
  "class-offerings",
  "teaching-assignments",
  "coordination-groups",
  "students",
  "student",
  "student-enrollments",
  "teachers",
  "school-admins",
  "academic-audit",
  "questions",
  "exam-modules",
  "module-versions",
  "class-exams",
  "exam-attempts",
  "jobs",
  "auth",
]);

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type Context = { params: Promise<{ path: string[] }> };

function readCookie(request: NextRequest, name: string): string | undefined {
  const value = request.cookies.get(name)?.value;
  return value ? decodeURIComponent(value) : undefined;
}

async function handle(request: NextRequest, context: Context) {
  const { path } = await context.params;
  if (!path?.length) {
    return NextResponse.json({ detail: "Endpoint tidak valid" }, { status: 400 });
  }
  if (!ALLOWED_ROOTS.has(path[0])) {
    return NextResponse.json({ detail: "Endpoint tidak diizinkan" }, { status: 403 });
  }
  if (path.some((segment) => segment === "." || segment === ".." || !/^[A-Za-z0-9._~-]+$/.test(segment))) {
    return NextResponse.json({ detail: "Endpoint tidak valid" }, { status: 400 });
  }
  if (MUTATING.has(request.method) && !sameOrigin(request)) {
    return NextResponse.json({ detail: "Permintaan ditolak" }, { status: 403 });
  }

  const access = readCookie(request, COOKIE.access);
  const refresh = readCookie(request, COOKIE.refresh);
  const schoolId = readCookie(request, COOKIE.school);
  if (!access) {
    return NextResponse.json({ detail: "Sesi berakhir" }, { status: 401 });
  }

  let body: string | undefined;
  if (MUTATING.has(request.method) && request.method !== "DELETE") {
    body = await request.text();
    if (body.length > 1_000_000) {
      return NextResponse.json({ detail: "Data terlalu besar" }, { status: 413 });
    }
  }

  const query = request.nextUrl.search;
  const target = `${path.join("/")}${query}`;
  const idempotencyKey = request.headers.get("idempotency-key");
  const headers: Record<string, string> = {};
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  try {
    let result = await callBackend(target, {
      method: request.method,
      token: access,
      schoolId,
      body,
      headers,
    });
    let rotated: Tokens | null = null;

    if (result.status === 401) {
      if (refresh) {
        rotated = await refreshTokens(refresh);
        if (rotated) {
          result = await callBackend(target, {
            method: request.method,
            token: rotated.access_token,
            schoolId,
            body,
            headers,
          });
        }
      }
    }

    if (result.status === 401) {
      const response = NextResponse.json({ detail: "Sesi berakhir. Masuk kembali." }, { status: 401 });
      clearSessionCookies(response, request);
      return response;
    }

    if (result.status === 503 && !result.data) {
      return NextResponse.json(
        { detail: "Layanan akademik sedang tidak dapat dijangkau. Coba lagi." },
        { status: 502 },
      );
    }
    if (result.status === 410 || result.status === 502 || result.status === 503 || result.status === 504) {
      return NextResponse.json(
        { detail: "Layanan akademik sedang tidak dapat dijangkau. Coba lagi sebentar lagi." },
        { status: 502 },
      );
    }

    const response = new NextResponse(result.status === 204 ? null : result.text, {
      status: result.status,
      headers: {
        "Content-Type": result.contentType ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
    if (rotated) applySessionCookies(response, request, rotated, schoolId);
    return response;
  } catch (error) {
    if (error instanceof BackendUnavailable) {
      return NextResponse.json(
        {
          detail:
            error.message.includes("dijangkau")
              ? "Layanan akademik sedang tidak dapat dijangkau. Coba lagi sebentar lagi."
              : backendDetail(null, 502),
        },
        { status: 502 },
      );
    }
    return NextResponse.json({ detail: "Permintaan gagal diproses" }, { status: 500 });
  }
}

export async function GET(request: NextRequest, context: Context) {
  return handle(request, context);
}
export async function POST(request: NextRequest, context: Context) {
  return handle(request, context);
}
export async function PUT(request: NextRequest, context: Context) {
  return handle(request, context);
}
export async function PATCH(request: NextRequest, context: Context) {
  return handle(request, context);
}
export async function DELETE(request: NextRequest, context: Context) {
  return handle(request, context);
}
