import { describe, expect, it } from "vitest";
import { checkSkillGroups } from "../../../../src/services/tailor/skills";
import { item } from "../../../support/career";

const library = [
  item("experience", { title: "Dev", skills: ["PostgreSQL", "TypeScript"] }),
  item("skill_group", { title: "Backend", skills: ["Node.js", "Go"] }),
  item("skill_group", { title: "Tools", skills: ["Git", "Docker"] }),
];
const shape = (items: ReturnType<typeof checkSkillGroups>) =>
  items.map((i) => ({ title: i.title, skills: i.skills }));

describe("resume skill groups", () => {
  it("keeps the model's group titles and order", () => {
    const out = checkSkillGroups(
      [
        { title: "Leadership", skills: ["Go"] },
        { title: "Backend", skills: ["Node.js", "TypeScript"] },
      ],
      library,
    );
    expect(shape(out)).toEqual([
      { title: "Leadership", skills: ["Go"] },
      { title: "Backend", skills: ["Node.js", "TypeScript"] },
    ]);
    expect(out.every((i) => i.kind === "skill_group" && i.sourceId === null)).toBe(true);
    expect(new Set(out.map((i) => i.id)).size).toBe(2);
  });

  it("drops an entry the library does not hold", () => {
    const out = checkSkillGroups(
      [{ title: "Backend", skills: ["Go", "Kubernetes Wizardry"] }],
      library,
    );
    expect(shape(out)).toEqual([{ title: "Backend", skills: ["Go"] }]);
  });

  it("writes the library spelling", () => {
    const out = checkSkillGroups([{ title: "Data", skills: ["postgresql", " DOCKER "] }], library);
    expect(shape(out)).toEqual([{ title: "Data", skills: ["PostgreSQL", "Docker"] }]);
  });

  it("drops a duplicate inside a group", () => {
    const out = checkSkillGroups([{ title: "Data", skills: ["Go", "go", "Go"] }], library);
    expect(shape(out)).toEqual([{ title: "Data", skills: ["Go"] }]);
  });

  it("drops a group left empty", () => {
    const out = checkSkillGroups(
      [
        { title: "Magic", skills: ["Sorcery"] },
        { title: "Tools", skills: ["Git"] },
      ],
      library,
    );
    expect(shape(out)).toEqual([{ title: "Tools", skills: ["Git"] }]);
  });

  it("falls back to the library groups when none survive", () => {
    const out = checkSkillGroups([{ title: "Magic", skills: ["Sorcery"] }], library);
    expect(shape(out)).toEqual([
      { title: "Backend", skills: ["Node.js", "Go"] },
      { title: "Tools", skills: ["Git", "Docker"] },
    ]);
    expect(out.map((i) => i.sourceId)).toEqual([library[1]?.id, library[2]?.id]);
    const again = checkSkillGroups([], library);
    expect(shape(again)).toEqual(shape(out));
  });
});
