import { describe, expect, it } from "vitest";
import { earlyCareerIds, layoutRules } from "../../../../src/services/tailor/layout";
import { item } from "../../../support/career";

const role = (endYear: number | null, extra = {}) =>
  item("experience", { title: `Role ${endYear}`, startYear: 1990, endYear, ...extra });

describe("early career layout", () => {
  it("picks ended roles whose end year is at or before the setting", () => {
    const old = role(2003);
    const edge = role(2007);
    const recent = role(2013);
    expect(earlyCareerIds([old, edge, recent], 2007)).toEqual(new Set([old.id, edge.id]));
  });

  it("picks a role ending in the setting year", () => {
    const edge = role(2007);
    expect(earlyCareerIds([edge], 2007).has(edge.id)).toBe(true);
    expect(earlyCareerIds([edge], 2006).has(edge.id)).toBe(false);
  });

  it("never picks a current role or one without an end year", () => {
    const current = role(2000, { current: true });
    const open = role(null);
    expect(earlyCareerIds([current, open], 2007).size).toBe(0);
  });

  it("only picks experience items", () => {
    const edu = item("education", { endYear: 2000 });
    expect(earlyCareerIds([edu], 2007).size).toBe(0);
  });

  it("picks nothing while the setting is off", () => {
    expect(earlyCareerIds([role(1999)], null).size).toBe(0);
  });

  it("lists the early career tags and asks one highlight bullet each", () => {
    const text = layoutRules({ earlyCareerTags: ["c3", "c7"], maxOlderBullets: null });
    expect(text).toContain("c3");
    expect(text).toContain("c7");
    expect(text).toMatch(/Early Career/);
    expect(text).toMatch(/exactly one bullet/i);
    expect(text).toMatch(/one sentence/i);
  });

  it("asks for 1 to N bullets on older roles when set", () => {
    const text = layoutRules({ earlyCareerTags: ["c3"], maxOlderBullets: 2 });
    expect(text).toMatch(/1 to 2 bullets/);
    expect(text).toMatch(/neither the current role nor/i);
  });

  it("adds no older role bullet rule when unset", () => {
    const text = layoutRules({ earlyCareerTags: ["c3"], maxOlderBullets: null });
    expect(text).not.toMatch(/older/i);
    expect(text).not.toMatch(/1 to \d+ bullets/);
  });

  it("holds no early career block without early career roles", () => {
    const text = layoutRules({ earlyCareerTags: [], maxOlderBullets: null });
    expect(text).not.toMatch(/Early Career/);
  });

  it("asks for regrouped skills and allows leaving courses out", () => {
    const text = layoutRules({ earlyCareerTags: [], maxOlderBullets: null });
    expect(text).toMatch(/skill_groups/);
    expect(text).toMatch(/course/i);
  });
});
