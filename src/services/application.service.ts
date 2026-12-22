import { matchesStoredMinute, wallClockToInstant } from "../lib/timezone.js";
import type {
  ApplicationRepo,
  ApplicationStatusRow,
  ApplicationTimelineEntry,
  CurrentApplicationStatus,
} from "../repositories/application.repository.js";
import { NotFoundError, ValidationError } from "./errors.js";
import type { SettingsService } from "./settings.service.js";

export type { ApplicationStatusRow, ApplicationTimelineEntry, CurrentApplicationStatus };

export const MAX_APPLICATION_COMMENT_CHARS = 2000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ApplicationUpdateInput {
  statusId?: string;
  occurredAt?: string;
  comment?: string;
}

export interface GroupedStatuses {
  active: ApplicationStatusRow[];
  archived: ApplicationStatusRow[];
}

function invalid(field: string, reason: string): never {
  throw new ValidationError(`${field}: ${reason}`, { [field]: reason });
}

function normalizeComment(raw: string | undefined): string {
  const comment = (raw ?? "").replace(/\r\n?/g, "\n").trim();
  if ([...comment].length > MAX_APPLICATION_COMMENT_CHARS) {
    invalid("comment", `must be at most ${MAX_APPLICATION_COMMENT_CHARS} characters`);
  }
  return comment;
}

/** Manages Application Statuses and per-resume Application Timelines. Admin-only; never sent to LLMs. */
export class ApplicationService {
  constructor(
    private readonly repo: ApplicationRepo,
    private readonly settings: SettingsService,
  ) {}

  async statuses(): Promise<GroupedStatuses> {
    const all = await this.repo.listStatuses();
    return {
      active: all.filter((s) => s.archivedAt === null),
      archived: all.filter((s) => s.archivedAt !== null),
    };
  }

  async activeStatuses(): Promise<ApplicationStatusRow[]> {
    return (await this.statuses()).active;
  }

  async timeline(resumeId: string): Promise<ApplicationTimelineEntry[]> {
    await this.requireResume(resumeId);
    return this.repo.timeline(resumeId);
  }

  currentStatuses(resumeIds?: string[]): Promise<Map<string, CurrentApplicationStatus>> {
    return this.repo.currentStatuses(resumeIds);
  }

  async add(resumeId: string, input: ApplicationUpdateInput): Promise<ApplicationTimelineEntry[]> {
    await this.requireResume(resumeId);
    const statusId = await this.checkStatus(input.statusId);
    const timezone = await this.settings.timezone();
    const occurredAt = this.parseOccurredAt(input.occurredAt, timezone);
    const comment = normalizeComment(input.comment);
    await this.repo.insertUpdate({ resumeId, statusId, occurredAt, comment });
    return this.repo.timeline(resumeId);
  }

  async requireUpdate(resumeId: string, updateId: string): Promise<ApplicationTimelineEntry> {
    const list = await this.timeline(resumeId);
    const found = UUID.test(updateId) ? list.find((e) => e.id === updateId) : undefined;
    if (!found) throw new NotFoundError("Application Update not found");
    return found;
  }

  async update(
    resumeId: string,
    updateId: string,
    input: ApplicationUpdateInput,
  ): Promise<ApplicationTimelineEntry[]> {
    const existing =
      UUID.test(resumeId) && UUID.test(updateId)
        ? await this.repo.findUpdate(resumeId, updateId)
        : null;
    if (!existing) throw new NotFoundError("Application Update not found");
    const statusId = await this.checkStatus(input.statusId, existing.statusId);
    const timezone = await this.settings.timezone();
    const rawWhen = (input.occurredAt ?? "").trim();
    const occurredAt = matchesStoredMinute(rawWhen, existing.occurredAt, timezone)
      ? existing.occurredAt
      : this.parseOccurredAt(rawWhen, timezone);
    const comment = normalizeComment(input.comment);
    const updated = await this.repo.updateUpdate(resumeId, updateId, {
      statusId,
      occurredAt,
      comment,
    });
    if (!updated) throw new NotFoundError("Application Update not found");
    return this.repo.timeline(resumeId);
  }

  async remove(resumeId: string, updateId: string): Promise<ApplicationTimelineEntry[]> {
    await this.requireResume(resumeId);
    const deleted = UUID.test(updateId) ? await this.repo.deleteUpdate(resumeId, updateId) : false;
    if (!deleted) throw new NotFoundError("Application Update not found");
    return this.repo.timeline(resumeId);
  }

  private async requireResume(resumeId: string): Promise<void> {
    if (!UUID.test(resumeId) || !(await this.repo.resumeExists(resumeId))) {
      throw new NotFoundError("Tailored Resume not found");
    }
  }

  private async checkStatus(raw: string | undefined, allowedArchivedId?: string): Promise<string> {
    const statusId = (raw ?? "").trim();
    const status = UUID.test(statusId) ? await this.repo.findStatus(statusId) : null;
    if (!status) invalid("statusId", "status not found");
    if (status.archivedAt !== null && status.id !== allowedArchivedId) {
      invalid("statusId", "status is archived");
    }
    return status.id;
  }

  private parseOccurredAt(raw: string | undefined, timezone: string): Date {
    const value = (raw ?? "").trim();
    if (value === "") invalid("occurredAt", "must not be empty");
    const instant = wallClockToInstant(value, timezone);
    if (!instant) invalid("occurredAt", "must be a valid date and time (YYYY-MM-DDTHH:mm)");
    return instant;
  }
}
