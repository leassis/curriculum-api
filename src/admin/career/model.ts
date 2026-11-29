import { groupByKind, META_SEPARATOR, MONTHS, metaLine } from "../../services/career/display.js";
import { type FormValues, formValues } from "../../services/career/form.js";
import { type CareerItem, fieldLabel, KIND_META, type Kind } from "../../services/career/item.js";
import type { CardView, FieldView, FormView } from "./view.js";

/** A resume item may carry the Early Career mark; library items never do. */
type MarkedItem = CareerItem & { earlyCareer?: boolean };

const rowOf = (item: MarkedItem) => ({
  id: item.id,
  title: item.title,
  meta: [metaLine(item), ...(item.earlyCareer === true ? ["Early Career"] : [])]
    .filter(Boolean)
    .join(META_SEPARATOR),
});

export function cardsFrom(items: MarkedItem[], leftOut?: CareerItem[]): CardView[] {
  const left = leftOut ? groupByKind(leftOut) : [];
  return groupByKind(items).map(({ kind, section, items: group }) => ({
    kind,
    section,
    add: KIND_META[kind].add,
    rows: group.map(rowOf),
    ...(leftOut ? { leftOut: (left.find((g) => g.kind === kind)?.items ?? []).map(rowOf) } : {}),
  }));
}

function fieldsOf(kind: Kind): FieldView[] {
  const fields: FieldView[] = [];
  for (const field of KIND_META[kind].fields) {
    if (field === "current" || field === "bullets") continue;
    if (field === "text") fields.push({ name: "details", label: fieldLabel(kind, "text") });
    else if (field === "skills") {
      fields.push({
        name: kind === "skill_group" ? "skills" : "stack",
        label: fieldLabel(kind, "skills"),
      });
    } else fields.push({ name: field, label: fieldLabel(kind, field) });
  }
  return fields;
}

export function formFor(
  kind: Kind,
  options: {
    item?: MarkedItem;
    values?: FormValues;
    error?: string;
    /** The form belongs to a resume, so an experience item gets the Early Career checkbox. */
    resume?: boolean;
  } = {},
): FormView {
  const offered = options.resume === true && kind === "experience";
  const values = options.values ?? (options.item ? formValues(options.item) : {});
  return {
    kind,
    itemId: options.item?.id,
    fields: fieldsOf(kind),
    ongoing: KIND_META[kind].ongoing,
    months: MONTHS,
    ...(offered ? { earlyCareer: true } : {}),
    values:
      offered && !options.values && options.item?.earlyCareer === true
        ? { ...values, earlyCareer: "on" }
        : values,
    error: options.error,
  };
}
