import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login"];

const PROTECTED_PATHS = ["/", "/akun", "/audit", "/direktori", "/katalog", "/laporan", "/pengguna", "/ujian"];

function matches(pathname: string, paths: string[]) {
  return paths.some((path) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`),
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession =
    request.cookies.has("ssh_at") || request.cookies.has("ssh_rt");

  if (matches(pathname, PUBLIC_PATHS)) {
    if (hasSession) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (!hasSession && matches(pathname, PROTECTED_PATHS)) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icons|robots.txt).*)"],
};
