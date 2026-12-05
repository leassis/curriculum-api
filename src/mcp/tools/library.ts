import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { NotFoundError } from "../../services/errors.js";
import { runTool } from "../result.js";
import type { McpContext } from "../server.js";

export function registerLibraryTools(server: McpServer, ctx: McpContext): void {
  const { services, logger } = ctx;

  server.registerTool(
    "get_career_library",
    {
      description:
        "Read the Owner's Career Library: the Profile headline, summary and Additional Information, the Career Items as the markdown the admin's markdown editor shows (edit it and send it back with save_career_library), and each Career Item with its id, kind, title, organisation and dates. Item ids are the ids create_resume and update_resume expect. Personal contact data and the Owner's name are never returned.",
    },
    () =>
      runTool(logger, "get_career_library", async () => {
        const profile = await services.profile.get().catch((error: unknown) => {
          if (error instanceof NotFoundError) return null;
          throw error;
        });
        const { items } = await services.career.library();
        return {
          headline: profile?.headline ?? "",
          summary: profile?.summary ?? "",
          additionalInformation: profile?.additionalInformation ?? "",
          markdown: await services.career.markdown(),
          items: items.map((i) => ({
            id: i.id,
            kind: i.kind,
            title: i.title,
            organisation: i.organisation,
            startYear: i.startYear,
            startMonth: i.startMonth,
            endYear: i.endYear,
            endMonth: i.endMonth,
            current: i.current,
          })),
        };
      }),
  );

  server.registerTool(
    "save_career_library",
    {
      description:
        "Replace the Career Items with the given markdown, exactly as saving it in the admin's markdown editor does: items that match an existing one keep their id, the rest are new, and items missing from the markdown are removed. Send the whole markdown that get_career_library returns, edited. The Profile headline, summary and Additional Information are not changed. The markdown must not hold the Owner's name or contact data.",
      inputSchema: {
        markdown: z
          .string()
          .describe("The full Career Items markdown, as get_career_library returns it"),
      },
    },
    ({ markdown }) =>
      runTool(logger, "save_career_library", async () => {
        await services.career.saveMarkdown(markdown);
        return { saved: true, itemCount: (await services.career.library()).items.length };
      }),
  );
}
