import type { LimitName, ResolvedConfig } from "../config.js";
import { isValidTimeZone, resolveTimeZone } from "../lib/timezone.js";
import { isReasoningEffort, REASONING_EFFORTS, type ReasoningEffort } from "../llm/reasoning.js";
import type { SettingsRepo } from "../repositories/settings.repository.js";
import { MAX_YEAR, MIN_YEAR } from "./career/item.js";
import { ConfigError, ValidationError } from "./errors.js";
import {
  DEFAULT_EARLY_CAREER_YEAR,
  EARLY_CAREER_OFF,
  EARLY_CAREER_YEAR_KEY,
  limitKey,
  MAX_OLDER_ROLE_BULLETS,
  type ModelArea,
  modelKey,
  OLDER_ROLE_BULLETS_KEY,
  PAGE_SIZE_KEY,
  PAGE_SIZES,
  type PageSize,
  reasoningKey,
  SETTINGS_KEYS,
  TIMEZONE_KEY,
  temperatureKey,
} from "./settings-keys.js";

const TEMPERATURE_PATTERN = /^\d+(\.\d+)?$/;

function parseTemperature(value: string): number | undefined {
  if (!TEMPERATURE_PATTERN.test(value)) return undefined;
  const n = Number(value);
  return n >= 0 && n <= 2 ? n : undefined;
}

/** Reads overrides from the database on every call, so a change applies without a restart. */
export class SettingsService {
  constructor(
    private readonly repo: SettingsRepo,
    private readonly config: ResolvedConfig,
  ) {}

  async model(area: ModelArea): Promise<string> {
    const override = await this.repo.get(modelKey(area));
    if (override) return override;
    const fallback = this.config.models[area];
    if (fallback) return fallback;
    // Job analysis uses the tailor model until the Owner picks one for it (AREA-01).
    if (area === "analyze") {
      const tailor = await this.model("tailor").catch(() => undefined);
      if (tailor) return tailor;
    }
    if (this.config.models.default) return this.config.models.default;
    throw new ConfigError([modelKey(area)]);
  }

  async limit(name: LimitName): Promise<number> {
    const override = await this.repo.get(limitKey(name));
    if (override !== null) {
      const value = Number(override);
      if (Number.isInteger(value) && value > 0) return value;
    }
    return this.config.limits[name];
  }

  /**
   * Sampling temperature for an area: a valid override, else the config value, else undefined.
   * Undefined sends no temperature, so the model uses its own default (some models reject one).
   */
  async temperature(area: ModelArea): Promise<number | undefined> {
    const override = await this.repo.get(temperatureKey(area));
    const value = override === null ? undefined : parseTemperature(override);
    return value ?? this.config.temperatures[area];
  }

  /**
   * Reasoning effort for an area: a valid override, else undefined, which sends no effort, so the
   * model uses its own default.
   */
  async reasoningEffort(area: ModelArea): Promise<ReasoningEffort | undefined> {
    const override = await this.repo.get(reasoningKey(area));
    return override !== null && isReasoningEffort(override) ? override : undefined;
  }

  async pageSize(): Promise<PageSize> {
    const override = await this.repo.get(PAGE_SIZE_KEY);
    return PAGE_SIZES.find((p) => p === override) ?? "A4";
  }

  /** Configured admin timezone, falling back to `UTC` when unset or rejected by `Intl`. */
  async timezone(): Promise<string> {
    return resolveTimeZone(await this.repo.get(TIMEZONE_KEY));
  }

  /** Year up to which an ended role goes to Early Career; null when the Owner turned it off. */
  async earlyCareerYear(): Promise<number | null> {
    const override = await this.repo.get(EARLY_CAREER_YEAR_KEY);
    if (override === EARLY_CAREER_OFF) return null;
    if (override !== null && /^\d+$/.test(override)) {
      const year = Number(override);
      if (year >= MIN_YEAR && year <= MAX_YEAR) return year;
    }
    return DEFAULT_EARLY_CAREER_YEAR;
  }

  /** Most bullets asked for on an older role; null means no limit. */
  async olderRoleBullets(): Promise<number | null> {
    const override = await this.repo.get(OLDER_ROLE_BULLETS_KEY);
    if (override !== null && /^\d+$/.test(override)) {
      const n = Number(override);
      if (n >= 1 && n <= MAX_OLDER_ROLE_BULLETS) return n;
    }
    return null;
  }

  async set(key: string, value: string): Promise<void> {
    if (!SETTINGS_KEYS.includes(key)) {
      throw new ValidationError(`Unknown setting: ${key}`, { key: "unknown setting" });
    }
    if (value === "") {
      await this.repo.delete(key);
      return;
    }
    if (key.startsWith("limits.") && !/^[1-9]\d*$/.test(value)) {
      throw new ValidationError(`${key} must be a positive integer`, { [key]: "positive integer" });
    }
    if (key.startsWith("temperature.") && parseTemperature(value) === undefined) {
      throw new ValidationError(`${key} must be a number from 0 to 2`, { [key]: "0 to 2" });
    }
    if (key.startsWith("reasoning.") && !isReasoningEffort(value)) {
      throw new ValidationError(`${key} must be ${REASONING_EFFORTS.join(", ")}`, {
        [key]: "reasoning effort",
      });
    }
    if (key === PAGE_SIZE_KEY && !PAGE_SIZES.some((p) => p === value)) {
      throw new ValidationError(`${key} must be A4 or Letter`, { [key]: "A4 or Letter" });
    }
    if (key === TIMEZONE_KEY && !isValidTimeZone(value)) {
      throw new ValidationError(`${key} must be a valid IANA timezone`, {
        [key]: "valid IANA timezone",
      });
    }
    if (key === EARLY_CAREER_YEAR_KEY && value !== EARLY_CAREER_OFF) {
      const year = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      if (!(year >= MIN_YEAR && year <= MAX_YEAR)) {
        throw new ValidationError(
          `Early Career up to year must be a whole number from ${MIN_YEAR} to ${MAX_YEAR}, or off`,
          { [key]: `${MIN_YEAR} to ${MAX_YEAR}, or off` },
        );
      }
    }
    if (key === OLDER_ROLE_BULLETS_KEY) {
      const n = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      if (!(n >= 1 && n <= MAX_OLDER_ROLE_BULLETS)) {
        throw new ValidationError(
          `Max bullets for older roles must be a whole number from 1 to ${MAX_OLDER_ROLE_BULLETS}`,
          { [key]: `1 to ${MAX_OLDER_ROLE_BULLETS}` },
        );
      }
    }
    await this.repo.set(key, value);
  }

  overrides(): Promise<Record<string, string>> {
    return this.repo.all();
  }
}
