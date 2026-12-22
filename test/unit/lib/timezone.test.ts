import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatDateTimeInput,
  isValidTimeZone,
  matchesStoredMinute,
  resolveTimeZone,
  timeZoneOptions,
  wallClockToInstant,
} from "../../../src/lib/timezone";

describe("timezone helpers", () => {
  it("validates zones accepted by Intl and rejects unknown or padded strings", () => {
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Europe/Madrid")).toBe(true);
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone(" UTC ")).toBe(false);
  });

  it("falls back to UTC for an invalid stored timezone", () => {
    expect(resolveTimeZone(null)).toBe("UTC");
    expect(resolveTimeZone(undefined)).toBe("UTC");
    expect(resolveTimeZone("Mars/Olympus")).toBe("UTC");
    expect(resolveTimeZone("Europe/Madrid")).toBe("Europe/Madrid");
  });

  it("puts UTC first and appends a stored zone missing from supportedValuesOf", () => {
    const options = timeZoneOptions("Asia/Kolkata");
    expect(options[0]).toBe("UTC");
    expect(options).toContain("Europe/Madrid");
    expect(options).toContain("Asia/Kolkata");
    expect(new Set(options).size).toBe(options.length);
  });

  it("formats dates and times in the configured timezone", () => {
    const instant = new Date("2026-12-22T23:30:00Z");
    expect(formatDate(instant, "Europe/Madrid")).toBe("2026-12-23");
    expect(formatDateTime(instant, "Europe/Madrid")).toBe("2026-12-23 00:30");
    expect(formatDateTimeInput(instant, "Europe/Madrid")).toBe("2026-12-23T00:30");
    expect(formatDate(instant, "UTC")).toBe("2026-12-22");
    expect(formatDateTime(instant, "UTC")).toBe("2026-12-22 23:30");
    expect(formatDateTime(instant, "Mars/Olympus")).toBe("2026-12-22 23:30");
  });

  it("converts wall-clock times with the compatible DST rule (criterion 27)", () => {
    expect(wallClockToInstant("2027-03-28T02:30", "Europe/Madrid")?.toISOString()).toBe(
      "2027-03-28T01:30:00.000Z",
    );
    expect(wallClockToInstant("2026-10-25T02:30", "Europe/Madrid")?.toISOString()).toBe(
      "2026-10-25T00:30:00.000Z",
    );
    expect(wallClockToInstant("2027-01-10T14:00", "UTC")?.toISOString()).toBe(
      "2027-01-10T14:00:00.000Z",
    );
    expect(wallClockToInstant("2027-01-15T18:00", "America/Sao_Paulo")?.toISOString()).toBe(
      "2027-01-15T21:00:00.000Z",
    );
  });

  it("rejects empty, malformed and impossible calendar values (criterion 6)", () => {
    for (const bad of [
      "",
      "tomorrow",
      "2027-02-30T10:00",
      "2027-02-29T10:00",
      "2027-13-01T10:00",
      "2027-01-10T24:00",
      "2027-01-10T14:60",
      "2027-01-10 14:00",
      "2027-01-10T14:00:00Z",
    ]) {
      expect(wallClockToInstant(bad, "UTC"), bad).toBeNull();
    }
    expect(wallClockToInstant("2024-02-29T10:00", "UTC")?.toISOString()).toBe(
      "2024-02-29T10:00:00.000Z",
    );
  });

  it("matches an unchanged wall-clock value at minute precision (criterion 28)", () => {
    const secondPass = new Date("2026-10-25T01:30:45.000Z");
    expect(matchesStoredMinute("2026-10-25T02:30", secondPass, "Europe/Madrid")).toBe(true);
    expect(matchesStoredMinute("2026-10-25T02:31", secondPass, "Europe/Madrid")).toBe(false);
    expect(matchesStoredMinute("2026-10-25T02:30", null, "Europe/Madrid")).toBe(false);
  });
});
