import { describe, expect, it } from "vitest";
import {
  earlyCareerLine,
  educationLine,
  languagesLine,
  resumeSections,
} from "../../../src/print/sections";
import type { PrintItem } from "../../../src/print/template";

const printItem = (overrides: Partial<PrintItem>): PrintItem => ({
  kind: "experience",
  title: "",
  organisation: "",
  location: "",
  startYear: null,
  startMonth: null,
  endYear: null,
  endMonth: null,
  current: false,
  text: "",
  bullets: [],
  skills: [],
  level: "",
  earlyCareer: false,
  ...overrides,
});

const crefisa = (overrides: Partial<PrintItem> = {}) =>
  printItem({
    title: "Software Engineer",
    organisation: "Crefisa S/A",
    location: "São Paulo",
    startYear: 2003,
    endYear: 2007,
    bullets: ["Built the web platform", "Second bullet"],
    earlyCareer: true,
    ...overrides,
  });

describe("resume print sections", () => {
  it("writes an early career line with the first bullet", () => {
    expect(earlyCareerLine(crefisa())).toBe(
      "**Software Engineer**, Crefisa S/A, São Paulo (2003 – 2007): Built the web platform",
    );
  });

  it("writes an early career line without a colon when it has no bullet", () => {
    expect(earlyCareerLine(crefisa({ bullets: [] }))).toBe(
      "**Software Engineer**, Crefisa S/A, São Paulo (2003 – 2007)",
    );
  });

  it("leaves the city out of an early career line without location", () => {
    expect(earlyCareerLine(crefisa({ location: "" }))).toBe(
      "**Software Engineer**, Crefisa S/A (2003 – 2007): Built the web platform",
    );
  });

  it("writes education and certification lines", () => {
    const dated = printItem({
      kind: "education",
      title: "Bachelor of Computer Science",
      organisation: "Universidade Ibirapuera",
      startYear: 2001,
      endYear: 2004,
    });
    expect(educationLine(dated)).toBe(
      "**Bachelor of Computer Science**, Universidade Ibirapuera (2001 – 2004)",
    );
    const single = printItem({
      kind: "certification",
      title: "Sun Certified Java Programmer",
      organisation: "Sun Microsystems",
      startYear: 2008,
    });
    expect(educationLine(single)).toBe(
      "**Sun Certified Java Programmer**, Sun Microsystems (2008)",
    );
    const undated = printItem({ kind: "certification", title: "AWS", organisation: "Amazon" });
    expect(educationLine(undated)).toBe("**AWS**, Amazon");
  });

  it("writes years only, without months or No expiry", () => {
    const monthly = crefisa({ startMonth: 2, endMonth: 5 });
    expect(earlyCareerLine(monthly)).toContain("(2003 – 2007)");
    expect(earlyCareerLine(monthly)).not.toContain("Feb");
    const ongoing = printItem({
      kind: "certification",
      title: "Java Programmer",
      organisation: "Sun Microsystems",
      startYear: 2008,
      startMonth: 6,
      current: true,
    });
    expect(educationLine(ongoing)).toBe("**Java Programmer**, Sun Microsystems (2008)");
    expect(educationLine(ongoing)).not.toContain("No expiry");
    const sameYear = printItem({
      kind: "education",
      title: "Course",
      startYear: 2010,
      endYear: 2010,
    });
    expect(educationLine(sameYear)).toBe("**Course** (2010)");
    const endOnly = printItem({ kind: "education", title: "Course", endYear: 2012 });
    expect(educationLine(endOnly)).toBe("**Course** (2012)");
  });

  it("joins languages on one line", () => {
    const languages = [
      printItem({ kind: "language", title: "English", level: "C1" }),
      printItem({ kind: "language", title: "Portuguese", level: "Native" }),
      printItem({ kind: "language", title: "Dutch" }),
    ];
    expect(languagesLine(languages)).toBe("English (C1) · Portuguese (Native) · Dutch");
  });

  it("escapes markdown characters in a title so it prints as written", () => {
    expect(earlyCareerLine(crefisa({ title: "Lead *Dev*" }))).toContain("**Lead \\*Dev\\***");
  });

  it("puts early career after experience and merges education with certification", () => {
    const items = [
      printItem({ title: "UOL" }),
      crefisa(),
      printItem({ kind: "project", title: "CLI" }),
      printItem({ kind: "certification", title: "AWS" }),
      printItem({ kind: "education", title: "BSc" }),
      printItem({ kind: "course", title: "Kotlin" }),
      printItem({ kind: "skill_group", title: "Backend", skills: ["Go"] }),
      printItem({ kind: "language", title: "English" }),
    ];
    const sections = resumeSections(items);
    expect(sections.map((s) => s.heading)).toEqual([
      "Experience",
      "Early Career",
      "Projects",
      "Education & Certification",
      "Courses",
      "Skills",
      "Languages",
    ]);
    expect(sections[0]?.items.map((i) => i.title)).toEqual(["UOL"]);
    expect(sections[1]?.items.map((i) => i.title)).toEqual(["Software Engineer"]);
    expect(sections[3]?.items.map((i) => i.title)).toEqual(["BSc", "AWS"]);
    expect(sections.map((s) => s.key)).toEqual([
      "experience",
      "early_career",
      "project",
      "education_certification",
      "course",
      "skill_group",
      "language",
    ]);
  });

  it("drops empty sections: no early career, education or certification, no heading", () => {
    const sections = resumeSections([printItem({ title: "UOL" })]);
    expect(sections.map((s) => s.heading)).toEqual(["Experience"]);
    const onlyCert = resumeSections([printItem({ kind: "certification", title: "AWS" })]);
    expect(onlyCert.map((s) => s.heading)).toEqual(["Education & Certification"]);
  });
});
