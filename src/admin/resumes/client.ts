/**
 * The resume editor's behaviour (CSP `script-src 'self'`, so no inline handlers):
 * - tabs: `?tab=` links that work without JS, switched in place here (keeps unsaved edits);
 * - the requirement filter of the Job analysis tab (`?req=` links, filtered in place here);
 * - the Job details save bar, shown while `#resume-form` differs from what was saved;
 * - character counts, the questions' Answered/Open badges and the regenerate question;
 * - a failed generate lands in the status line instead of being dropped.
 * Compiled by `pnpm build:js` into `src/admin/static/resumes-js.generated.ts`.
 */
import "../career/client";
import { type BeforeSwapEvent, swapErrorsInto } from "../static/htmx-client";
import { answersLine, customLine } from "./confirm-text";

// Let 400 validation fragments for the Application section swap back into it directly.
document.addEventListener("htmx:beforeSwap", (e) => {
  const { detail } = e as BeforeSwapEvent;
  if (detail.xhr.status === 400 && detail.target.id === "application-section") {
    detail.shouldSwap = true;
    detail.isError = false;
  }
});

swapErrorsInto("editor-status");

const editor = () => document.getElementById("editor");

/** Rewrites one query parameter of the address bar without a navigation. */
function setParam(name: string, value: string | null): void {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}

// ---------- Tabs ----------

function tabs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('#editor [role="tab"]')];
}

function selectTab(id: string, focus = false): boolean {
  const all = tabs();
  const target = all.find((t) => t.dataset.tab === id);
  if (!target) return false;
  for (const tab of all) {
    const on = tab === target;
    tab.setAttribute("aria-selected", on ? "true" : "false");
    tab.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
    if (panel) panel.hidden = !on;
  }
  const root = editor();
  if (root) root.dataset.tab = id;
  setParam("tab", id === "resume" ? null : id);
  if (id !== "analysis") setParam("req", null);
  if (focus) target.focus();
  return true;
}

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
    return;
  }
  const link = (e.target as Element).closest<HTMLElement>(
    "#editor [data-tab], #editor [data-tab-link]",
  );
  if (!link) return;
  const id = link.dataset.tab ?? link.dataset.tabLink ?? "";
  if (selectTab(id, link.dataset.tabLink !== undefined)) {
    e.preventDefault();
    if (link.dataset.tabLink !== undefined) window.scrollTo({ top: 0 });
  }
});

document.addEventListener("keydown", (e) => {
  const tab = (e.target as Element).closest<HTMLElement>('#editor [role="tab"]');
  if (!tab) return;
  const all = tabs();
  const at = all.indexOf(tab);
  const next =
    e.key === "ArrowRight"
      ? all[(at + 1) % all.length]
      : e.key === "ArrowLeft"
        ? all[(at - 1 + all.length) % all.length]
        : e.key === "Home"
          ? all[0]
          : e.key === "End"
            ? all[all.length - 1]
            : undefined;
  if (next?.dataset.tab) {
    e.preventDefault();
    selectTab(next.dataset.tab, true);
  }
});

// ---------- Requirement filter ----------

document.addEventListener("click", (e) => {
  const link = (e.target as Element).closest<HTMLElement>("#editor [data-req-filter]");
  if (!link || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  const filter = link.dataset.reqFilter ?? "all";
  for (const seg of document.querySelectorAll<HTMLElement>("#editor [data-req-filter]")) {
    if (seg === link) seg.setAttribute("aria-current", "true");
    else seg.removeAttribute("aria-current");
  }
  for (const row of document.querySelectorAll<HTMLElement>("#requirements tr[data-priority]")) {
    row.hidden = filter !== "all" && row.dataset.priority !== filter;
  }
  setParam("req", filter === "all" ? null : filter);
});

// ---------- Counts, answers and the regenerate question ----------

function updateCount(field: HTMLTextAreaElement | HTMLInputElement): void {
  const out = document.getElementById(field.dataset.count ?? "");
  if (!out) return;
  const max = field.getAttribute("maxlength");
  out.textContent = `${field.value.length}${max ? ` / ${max}` : ""}${field.dataset.countSuffix ?? ""}`;
}

function updateAnswers(): void {
  const form = document.getElementById("questions-form");
  const fields = form
    ? [...form.querySelectorAll<HTMLTextAreaElement>("textarea[name^='answer.']")]
    : [];
  let answered = 0;
  for (const field of fields) {
    const done = field.value.trim() !== "";
    if (done) answered++;
    const badge = field.closest("[data-question]")?.querySelector("[data-answer-badge]");
    if (badge) {
      badge.textContent = done ? "Answered" : "Open";
      badge.classList.toggle("badge-success", done);
      badge.classList.toggle("badge-neutral", !done);
    }
  }
  const chip = document.querySelector("[data-questions-chip]");
  if (chip && fields.length > 0) {
    chip.firstChild?.replaceWith(document.createTextNode(`${answered}/${fields.length}`));
    chip.classList.toggle("badge-warning", answered < fields.length);
  }
  const custom = document.getElementById("custom-instructions") as HTMLTextAreaElement | null;
  const hasCustom = (custom?.value ?? "").trim() !== "";
  for (const el of document.querySelectorAll<HTMLElement>("[data-confirm-template]")) {
    const question = (el.dataset.confirmTemplate ?? "")
      .replace("{answers}", answersLine(answered, fields.length))
      .replace("{custom}", customLine(hasCustom));
    el.setAttribute("hx-confirm", question);
  }
}

// ---------- Job details save bar ----------

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function formFields(form: HTMLFormElement): Field[] {
  return [...form.elements].filter(
    (el): el is Field =>
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement,
  );
}

function isDirty(form: HTMLFormElement): boolean {
  return formFields(form).some((el) =>
    el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")
      ? el.checked !== el.defaultChecked
      : el instanceof HTMLSelectElement
        ? [...el.options].some((o) => o.selected !== o.defaultSelected)
        : el.value !== el.defaultValue,
  );
}

function syncSaveBar(form: HTMLFormElement): void {
  const bar = form.querySelector<HTMLElement>("[data-save-bar]");
  if (bar) bar.hidden = !isDirty(form);
}

/** After a save, what is in the form becomes the saved state Discard returns to. */
function markSaved(form: HTMLFormElement): void {
  for (const el of formFields(form)) {
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      el.defaultChecked = el.checked;
    } else if (el instanceof HTMLSelectElement) {
      for (const o of el.options) o.defaultSelected = o.selected;
    } else {
      el.defaultValue = el.value;
    }
  }
  syncSaveBar(form);
}

function onEdit(e: Event): void {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;
  if (
    (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) &&
    target.dataset.count
  ) {
    updateCount(target);
  }
  if (target.closest("#questions-form") || target.id === "custom-instructions") updateAnswers();
  const form = target.closest<HTMLFormElement>("form[data-dirty-form]");
  if (form) syncSaveBar(form);
}

document.addEventListener("input", onEdit);
document.addEventListener("change", onEdit);

document.addEventListener("reset", (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement) || !form.matches("[data-dirty-form]")) return;
  // The reset event fires before the values are restored.
  setTimeout(() => {
    for (const field of form.querySelectorAll<HTMLTextAreaElement>("[data-count]")) {
      updateCount(field);
    }
    updateAnswers();
    syncSaveBar(form);
  });
});

document.addEventListener("htmx:afterRequest", (e) => {
  const { elt, successful } = (e as CustomEvent<{ elt: Element; successful: boolean }>).detail;
  if (!successful || !elt.matches("[data-save]")) return;
  const form = elt.closest<HTMLFormElement>("form[data-dirty-form]");
  if (form) markSaved(form);
});

window.addEventListener("beforeunload", (e) => {
  const form = document.querySelector<HTMLFormElement>("form[data-dirty-form]");
  if (form && isDirty(form)) e.preventDefault();
});

// ---------- After a swap ----------

/** Generate and analyze swap the whole editor: keep the address bar on the tab it opened. */
document.addEventListener("htmx:afterSwap", () => {
  const root = editor();
  if (!root?.dataset.tab) return;
  const url = new URL(window.location.href);
  const tab = root.dataset.tab;
  if ((url.searchParams.get("tab") ?? "resume") !== tab) {
    setParam("tab", tab === "resume" ? null : tab);
    setParam("req", null);
  }
});
