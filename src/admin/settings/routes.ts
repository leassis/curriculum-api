import { Hono } from "hono";
import type { Env } from "../../env.js";
import { REASONING_EFFORTS } from "../../llm/reasoning.js";
import { ValidationError } from "../../services/errors.js";
import {
  DEFAULT_EARLY_CAREER_YEAR,
  EARLY_CAREER_YEAR_KEY,
  LIMIT_NAMES,
  limitKey,
  MODEL_AREAS,
  modelKey,
  OLDER_ROLE_BULLETS_KEY,
  PAGE_SIZE_KEY,
  PAGE_SIZES,
  reasoningKey,
  SETTINGS_KEYS,
  temperatureKey,
} from "../../services/settings-keys.js";
import { type Row, SettingsForm, SettingsPage } from "./view.js";

const LIMIT_LABELS: Record<(typeof LIMIT_NAMES)[number], string> = {
  publicQuestionsPerIpPerDay: "Public questions per IP per day",
  recruiterQuestionsDefault: "Recruiter questions (default)",
  publicMaxOutputTokens: "Public max output tokens",
  recruiterMaxOutputTokens: "Recruiter max output tokens",
  tailorMaxOutputTokens: "Tailor max output tokens",
  analyzeMaxOutputTokens: "Job analysis max output tokens",
  importMaxOutputTokens: "Import max output tokens",
  maxQuestionChars: "Max question characters",
  maxHistoryMessages: "Max history messages",
  sessionTtlMinutes: "Session TTL (minutes)",
};

const AREA_TITLES: Partial<Record<(typeof MODEL_AREAS)[number], string>> = {
  analyze: "Job analysis",
};

/** Mounted at `/admin`. */
export const settingsRouter = new Hono<Env>();

async function rowsFor(c: { var: Env["Variables"] }, submitted?: Record<string, string>) {
  const { config, services } = c.var;
  const stored = await services.settings.overrides();
  const pick = (key: string) => submitted?.[key] ?? stored[key] ?? "";
  const models = MODEL_AREAS.map((area) => ({
    area,
    title: AREA_TITLES[area] ?? `${area[0]?.toUpperCase()}${area.slice(1)}`,
    model: {
      key: modelKey(area),
      override: pick(modelKey(area)),
      fallback:
        config.models[area] ??
        (area === "analyze" ? config.models.tailor : undefined) ??
        config.models.default ??
        "",
    },
    temperature: {
      key: temperatureKey(area),
      override: pick(temperatureKey(area)),
      fallback: String(config.temperatures[area] ?? "not sent"),
    },
    reasoning: {
      key: reasoningKey(area),
      override: pick(reasoningKey(area)),
      fallback: "not sent",
    },
  }));
  const limits: Row[] = LIMIT_NAMES.map((name) => ({
    key: limitKey(name),
    label: LIMIT_LABELS[name],
    override: pick(limitKey(name)),
    fallback: String(config.limits[name]),
  }));
  return {
    models,
    limits,
    pageSizes: PAGE_SIZES,
    reasoningEfforts: REASONING_EFFORTS,
    pageSize: { key: PAGE_SIZE_KEY, override: pick(PAGE_SIZE_KEY), fallback: "A4" },
    earlyCareerYear: {
      key: EARLY_CAREER_YEAR_KEY,
      label: "Early Career up to year",
      override: pick(EARLY_CAREER_YEAR_KEY),
      fallback: String(DEFAULT_EARLY_CAREER_YEAR),
    },
    olderRoleBullets: {
      key: OLDER_ROLE_BULLETS_KEY,
      label: "Max bullets for older roles",
      override: pick(OLDER_ROLE_BULLETS_KEY),
      fallback: "No limit",
    },
  };
}

settingsRouter.get("/settings", async (c) =>
  c.html(
    SettingsPage({
      basePath: c.var.config.basePath,
      faviconUrl: c.var.config.faviconUrl,
      ...(await rowsFor(c)),
      saved: c.req.query("saved") === "1",
    }),
  ),
);

settingsRouter.post("/settings", async (c) => {
  const basePath = c.var.config.basePath;
  const body = await c.req.parseBody();
  const submitted: Record<string, string> = {};
  for (const key of SETTINGS_KEYS) {
    const raw = body[key];
    if (typeof raw === "string") submitted[key] = raw.trim();
  }
  const htmx = c.req.header("HX-Request") === "true";
  const reject = async (message: string) =>
    htmx
      ? c.html(SettingsForm({ basePath, ...(await rowsFor(c, submitted)), error: message }), 400)
      : c.html(
          SettingsPage({
            basePath,
            faviconUrl: c.var.config.faviconUrl,
            ...(await rowsFor(c, submitted)),
            error: message,
          }),
          400,
        );

  for (const [key, value] of Object.entries(submitted)) {
    if (key.startsWith("limits.") && value !== "" && !/^[1-9]\d*$/.test(value)) {
      return reject(`${key} must be a positive integer`);
    }
    if (
      key.startsWith("temperature.") &&
      value !== "" &&
      !(/^\d+(\.\d+)?$/.test(value) && Number(value) <= 2)
    ) {
      return reject(`${key} must be a number from 0 to 2`);
    }
    if (
      key.startsWith("reasoning.") &&
      value !== "" &&
      !REASONING_EFFORTS.some((e) => e === value)
    ) {
      return reject(`${key} must be a reasoning effort`);
    }
    if (key === PAGE_SIZE_KEY && value !== "" && !PAGE_SIZES.some((p) => p === value)) {
      return reject(`${key} must be A4 or Letter`);
    }
  }
  try {
    for (const [key, value] of Object.entries(submitted)) {
      await c.var.services.settings.set(key, value);
    }
  } catch (error) {
    if (error instanceof ValidationError) return reject(error.message);
    throw error;
  }
  // htmx swaps just the form (with the "Saved" toast marker); a plain POST uses Post/Redirect/Get
  // so a refresh does not resubmit.
  if (htmx) return c.html(SettingsForm({ basePath, ...(await rowsFor(c)), saved: true }));
  return c.redirect(`${basePath}/admin/settings?saved=1`, 303);
});
