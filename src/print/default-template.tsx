import { raw } from "hono/html";
import { groupByKind, metaLine } from "../services/career/display.js";
import { Inline } from "./inline.js";
import { printCss } from "./style.js";
import type { PrintItem, PrintTemplate } from "./template.js";
import { Text } from "./text.js";

function ItemView({ item }: { item: PrintItem }) {
  if (item.kind === "skill_group") {
    return (
      <>
        <h3>{item.title}</h3>
        <p>{item.skills.join(", ")}</p>
      </>
    );
  }
  if (item.kind === "language") {
    return (
      <h3 class="line">
        {item.title}
        {item.level ? (
          <>
            {" "}
            <span class="level">{item.level}</span>
          </>
        ) : null}
      </h3>
    );
  }
  const meta = metaLine(item);
  if (item.kind === "certification" || item.kind === "course") {
    return (
      <>
        <h3 class="line">
          {item.title}
          {meta ? (
            <>
              {" "}
              <span class="level">{meta}</span>
            </>
          ) : null}
        </h3>
        <Text text={item.text} />
        {item.bullets.length > 0 ? (
          <ul>
            {item.bullets.map((bullet) => (
              <li>
                <Inline text={bullet} />
              </li>
            ))}
          </ul>
        ) : null}
      </>
    );
  }
  return (
    <>
      <h3>{item.title}</h3>
      {meta ? (
        <p>
          <em>{meta}</em>
        </p>
      ) : null}
      <Text text={item.text} />
      {item.bullets.length > 0 ? (
        <ul>
          {item.bullets.map((bullet) => (
            <li>
              <Inline text={bullet} />
            </li>
          ))}
        </ul>
      ) : null}
      {item.skills.length > 0 ? <p>Stack: {item.skills.join(", ")}</p> : null}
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
        <style>{raw(printCss(data.pageSize === "Letter" ? "Letter" : "A4"))}</style>
      </head>
      <body>
        {chrome}
        <header>
          <h1>{data.fullName}</h1>
          <ul class="contact">
            {data.header.map((field) => (
              <li>
                {field.label}: {field.value}
              </li>
            ))}
          </ul>
        </header>
        <main>
          {data.empty ? (
            <p>This resume is empty</p>
          ) : (
            <>
              <Text text={data.headline} />
              <Text text={data.summary} />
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
