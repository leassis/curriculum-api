/** The screen-only part of the print page: warnings banner, page note, print button, back link, tip, script. */
export const printChrome = ({
  basePath,
  back,
  warnings,
  target = null,
}: {
  basePath: string;
  back: { href: string; label: string };
  warnings: string[];
  /** Pages the print should fit; the page note warns above it. `null` shows the count only. */
  target?: number | null;
}) => (
  <>
    {warnings.length > 0 ? (
      <div class="screen-only banner" role="alert">
        Warning: your {warnings.join(", ")} appears in the body. Keep contact data in Personal info.
      </div>
    ) : null}
    <p
      id="page-note"
      class="screen-only"
      data-target={target === null ? undefined : String(target)}
      hidden
    />
    <p class="screen-only">
      <button id="print-button" type="button">
        Print / Save as PDF
      </button>
    </p>
    <p class="screen-only">
      <a id="print-back" href={back.href}>
        {back.label}
      </a>
      {" · "}
      Tip: in the print dialog turn off Headers and footers so the browser adds no URL or date.
    </p>
    <script class="screen-only" src={`${basePath}/admin/print/print.js`} defer />
  </>
);
