import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convexAuth";

const isPublic = (p: string) => p === "/login" || p === "/sign-in-with-link" || p === "/privacidad" || p.startsWith("/auth/");

export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const { pathname } = request.nextUrl;
  const authed = await isAuthenticated();
  if (!isPublic(pathname) && !authed) return nextjsProxyRedirect(request, "/login");
  if (pathname === "/login" && authed) return nextjsProxyRedirect(request, "/");
});

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
