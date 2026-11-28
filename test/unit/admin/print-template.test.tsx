/** @jsxImportSource hono/jsx */
import { describe, expect, it, vi } from "vitest";
import type { PrintData, PrintTemplate } from "../../../src/print/template";
import { sampleDocumentV2 } from "../../support/career";
import { resumeApp } from "../../support/resumes";

const capture = () => {
  const calls: { data: PrintData; chrome: unknown }[] = [];
  const template: PrintTemplate = ({ data, chrome }) => {
    calls.push({ data, chrome });
    return (
      <html lang="en">
        <body>
          <main id="host">HOST {data.fullName}</main>
          {data.items.map((i) => (
            <h3 class="host-item">{i.title}</h3>
          ))}
          {chrome}
        </body>
      </html>
    );
  };
  return { calls, template };
};

async function setup(printTemplate: PrintTemplate) {
  const app = await resumeApp({ config: { printTemplate } });
  const { id } = await app.resumes.create({ title: "Backend / Acme", jobDescription: "jd" });
  return { ...app, id };
}

describe("print template", () => {
  it("renders the host template on the resume print route", async () => {
    const { calls, template } = capture();
    const { get, resumes, repo, id } = await setup(template);
    const doc = sampleDocumentV2();
    await repo.update(id, { structured: doc });
    const res = await get(`/admin/resumes/${id}/print`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<main id="host">HOST ');
    expect(doc.items.length).toBeGreaterThan(0);
    for (const item of doc.items) {
      expect(html).toContain(`<h3 class="host-item">${item.title}</h3>`);
    }
    expect(html).not.toContain("This resume is empty");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.data).toEqual(await resumes.printData(id));
  });

  it("renders the host template on the profile print route", async () => {
    const { calls, template } = capture();
    const { get, resumes } = await setup(template);
    const res = await get("/admin/profile/print");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<main id="host">HOST ');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.data).toEqual(await resumes.profilePrintData());
  });

  it("awaits an async template", async () => {
    const template: PrintTemplate = async () => {
      await Promise.resolve();
      return <p id="async">resolved later</p>;
    };
    const { get, id } = await setup(template);
    for (const path of [`/admin/resumes/${id}/print`, "/admin/profile/print"]) {
      const res = await get(path);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('<p id="async">resolved later</p>');
    }
  });

  it("keeps no-store and noindex with and without a custom template", async () => {
    const { template } = capture();
    const custom = await setup(template);
    const plain = await resumeApp();
    const { id: plainId } = await plain.resumes.create({ title: "T", jobDescription: "jd" });
    const targets = [
      [custom.get, `/admin/resumes/${custom.id}/print`],
      [custom.get, "/admin/profile/print"],
      [plain.get, `/admin/resumes/${plainId}/print`],
      [plain.get, "/admin/profile/print"],
    ] as const;
    for (const [get, path] of targets) {
      const res = await get(path);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
    }
  });

  it("responds 200 when the template omits chrome", async () => {
    const template: PrintTemplate = () => <p id="bare">no chrome here</p>;
    const { get, id } = await setup(template);
    for (const path of [`/admin/resumes/${id}/print`, "/admin/profile/print"]) {
      const res = await get(path);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain('<p id="bare">no chrome here</p>');
      expect(html).not.toContain("Print / Save as PDF");
    }
  });

  it("answers 500 when the template fails and does not fall back", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const throwing: PrintTemplate = () => {
        throw new Error("boom");
      };
      const rejecting: PrintTemplate = async () => {
        throw new Error("boom later");
      };
      for (const template of [throwing, rejecting]) {
        const { get, id } = await setup(template);
        for (const path of [`/admin/resumes/${id}/print`, "/admin/profile/print"]) {
          const res = await get(path);
          expect(res.status).toBe(500);
          const body = await res.text();
          expect(body).toContain("Something went wrong");
          expect(body).not.toContain("This resume is empty");
          expect(body).not.toContain("<h1>");
          expect(body).not.toContain("Print / Save as PDF");
        }
      }
    } finally {
      spy.mockRestore();
    }
  });
});
