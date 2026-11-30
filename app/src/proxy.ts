import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convexAuth";

// Público por defecto: solo /cuenta (y lo que cuelgue de ella) exige sesión.
const isPrivate = (p: string) => p === "/cuenta" || p.startsWith("/cuenta/");

export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const pathname = request.nextUrl.pathname.replace(/\/$/, "");
  if (isPrivate(pathname) && !(await isAuthenticated())) return nextjsProxyRedirect(request, "/login/");
  if (pathname === "/login" && (await isAuthenticated())) return nextjsProxyRedirect(request, "/cuenta/");
});

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|img/).*)"] };
