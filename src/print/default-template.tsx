import { raw } from "hono/html";
import { groupByKind, metaLine } from "../services/career/display.js";
import { Inline } from "./inline.js";
import { printCss } from "./style.js";
import type { PrintItem, PrintTemplate } from "./template.js";
import { Text } from "./text.js";

function ItemView({ item }: { item: PrintItem }) {
  if (item.kind === "skill_group") {
    return (
      <p>
        <strong>{item.title}:</strong> {item.skills.join(", ")}
      </p>
    );
  }
  if (item.kind === "language") {
    return item.level ? (
      <p>
        <strong>{item.title}:</strong> {item.level}
      </p>
    ) : (
      <p>
        <strong>{item.title}</strong>
      </p>
    );
  }
  const meta = metaLine(item);
  const head = (
    <>
      <h3>{item.title}</h3>
      {meta ? <p class="meta">{meta}</p> : null}
      {item.kind === "course" ? null : <Text text={item.text} />}
    </>
  );
  if (item.kind === "certification" || item.kind === "course") return head;
  return (
    <>
      {head}
      {item.bullets.length > 0 ? (
        <ul>
          {item.bullets.map((bullet) => (
            <li>
              <Inline text={bullet} />
            </li>
          ))}
        </ul>
      ) : null}
      {item.skills.length > 0 ? (
        <p class="stack">
          <strong>Stack:</strong> {item.skills.join(", ")}
        </p>
      ) : null}
    </>
  );
}

/** The built-in print page: the layout the package always had, built from `PrintData`. */
export const defaultTemplate =
  (faviconUrl?: string): PrintTemplate =>
  ({ data, chrome }) => (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <title>{data.fullName || "Resume"}</title>
        {faviconUrl ? <link rel="icon" href={faviconUrl} /> : null}
        <style>{raw(printCss(data.pageSize === "Letter" ? "Letter" : "A4", data.fullName))}</style>
      </head>
      <body>
        {chrome}
        <header>
          <h1>{data.fullName}</h1>
          {data.headline ? <p class="headline">{data.headline}</p> : null}
          {data.header.length > 0 ? (
            <p class="contact">{data.header.map((field) => field.value).join(" · ")}</p>
          ) : null}
        </header>
        <main>
          {data.empty ? (
            <p>This resume is empty</p>
          ) : (
            <>
              {data.summary.trim() ? (
                <>
                  <h2>Professional Summary</h2>
                  <Text text={data.summary} />
                </>
              ) : null}
              {groupByKind(data.items)
                .filter((group) => group.items.length > 0)
                .map((group) => (
                  <>
                    <h2>{group.section}</h2>
                    {group.items.map((item) => (
                      <ItemView item={item} />
                    ))}
                  </>
                ))}
            </>
          )}
        </main>
      </body>
    </html>
  );
