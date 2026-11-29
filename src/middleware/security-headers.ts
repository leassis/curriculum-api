import { createMiddleware } from "hono/factory";

export const ADMIN_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'";

/** The print pages also load their inlined Carlito fonts from `data:` URIs. */
export const PRINT_CSP = ADMIN_CSP.replace(
  "default-src 'self';",
  "default-src 'self'; font-src 'self' data:;",
);

/** Base headers on every response; a strict CSP on `<basePath>/admin/*`. */
export function securityHeaders(basePath = "") {
  const adminPrefix = `${basePath}/admin`;
  return createMiddleware(async (c, next) => {
    await next();
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "same-origin");
    c.header("X-Content-Type-Options", "nosniff");
    const path = c.req.path;
    if (path === adminPrefix || path.startsWith(`${adminPrefix}/`)) {
      const rest = path.slice(adminPrefix.length);
      const isPrint = rest === "/profile/print" || /^\/resumes\/[^/]+\/print$/.test(rest);
      c.header("Content-Security-Policy", isPrint ? PRINT_CSP : ADMIN_CSP);
    }
  });
}
