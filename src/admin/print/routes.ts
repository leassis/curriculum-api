import { type Context, Hono } from "hono";
import type { Env } from "../../env.js";
import { defaultTemplate } from "../../print/default-template.js";
import type { PrintTemplate } from "../../print/template.js";
import { PRINT_JS } from "../static/print-js.generated.js";
import { printChrome } from "./chrome.js";

const template = (c: Context<Env>): PrintTemplate =>
  c.var.config.printTemplate ?? defaultTemplate(c.var.config.faviconUrl);

/** Pages a tailored resume should fit; the page note warns above it. */
const RESUME_PAGE_TARGET = 2;

const noindex = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

/** Mounted at `/admin`. Defines `/profile/print` and the resume print and download routes. */
export const printRouter = new Hono<Env>();

printRouter.get("/print/print.js", (c) =>
  c.body(PRINT_JS, 200, { "Content-Type": "text/javascript; charset=utf-8" }),
);

printRouter.get("/profile/print", async (c) => {
  const data = await c.var.services.resumes.profilePrintData();
  c.header("Cache-Control", noindex["Cache-Control"]);
  c.header("X-Robots-Tag", noindex["X-Robots-Tag"]);
  const basePath = c.var.config.basePath;
  const back = { href: `${basePath}/admin/profile`, label: "Back to profile" };
  const chrome = printChrome({ basePath, back, warnings: data.warnings, target: null });
  return c.html(await template(c)({ data, chrome }));
});

printRouter.get("/resumes/:id/print", async (c) => {
  const id = c.req.param("id");
  const data = await c.var.services.resumes.printData(id);
  c.header("Cache-Control", noindex["Cache-Control"]);
  c.header("X-Robots-Tag", noindex["X-Robots-Tag"]);
  const basePath = c.var.config.basePath;
  const back = { href: `${basePath}/admin/resumes/${id}`, label: "Back to resume" };
  const chrome = printChrome({
    basePath,
    back,
    warnings: data.warnings,
    target: RESUME_PAGE_TARGET,
  });
  return c.html(await template(c)({ data, chrome }));
});

printRouter.get("/resumes/:id/download.md", async (c) => {
  const { filename, text } = await c.var.services.resumes.download(c.req.param("id"));
  return c.body(text, 200, {
    "Content-Type": "text/markdown; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    ...noindex,
  });
});
