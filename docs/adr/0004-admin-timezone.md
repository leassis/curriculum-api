# Admin timezone stored in `settings` (`admin.timezone`)

All timestamps in the database stay `timestamptz` (UTC instants). The Owner selects a display and input timezone in Settings under key `admin.timezone`.

## Decision

- `admin.timezone` accepts any zone name accepted by `new Intl.DateTimeFormat("en", { timeZone })`, not only the subset listed by `Intl.supportedValuesOf("timeZone")`. A runtime upgrade that renames or drops an alias (such as `Asia/Kolkata` vs `Asia/Calcutta`) therefore never resets the stored zone or blocks saving unrelated settings.
- The Settings `<select>` offers `UTC` first, then every entry from `Intl.supportedValuesOf("timeZone")`, plus the stored value whenever the runtime list lacks it.
- When `admin.timezone` is absent or rejected by `Intl`, `SettingsService.timezone()` falls back to `UTC` so admin pages continue returning 200.
- The Settings route validates `admin.timezone` before writing any key from the form submission; an invalid zone rejects the entire submit with 400.
- Every admin date display (resumes list `Updated` and `Status`, resume editor `Updated`, Application Timeline, chats list `Expires` and `Last used`, chat message timestamps, MCP token `Created` and `Last used`) formats in `admin.timezone`.
- Every admin `datetime-local` input (Application Updates and Recruiter Chat expiry) parses wall-clock `YYYY-MM-DDTHH:mm` values in `admin.timezone` with Temporal's `compatible` DST disambiguation rule (gap shifts forward; repeated hour chooses the earlier instant). Pure conversion lives in `src/lib/timezone.ts` with no new runtime dependency.
- Saving an entry or chat expiry whose submitted wall-clock value matches the stored instant at minute precision in `admin.timezone` keeps the exact stored instant, avoiding accidental shifts in a repeated DST hour and letting expired chats be edited without moving their expiry.

## Considered Options

- **Store wall-clock timestamps without a timezone**: loses the true instant across timezone changes and DST transitions.
- **Validate against `Intl.supportedValuesOf("timeZone")` only**: breaks or resets stored valid aliases after Node/ICU updates.
- **Add `date-fns-tz` or a Temporal polyfill**: adds a runtime dependency for one small conversion helper.
