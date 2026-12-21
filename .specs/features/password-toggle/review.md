verified_sha: 8916137243da19276dc9ce372ec77337490328a6

Verdict: PASS

Checked commit `8916137243da19276dc9ce372ec77337490328a6` (the only commit after `7c208ec`; working tree is clean) against the user's request, the four accepted product decisions, CSP (`script-src 'self'`), and repository architecture rules.

Verification run:
- `pnpm exec tsx scripts/build-js.ts --check` (passed)
- `pnpm exec tsx scripts/check-architecture.ts` (passed)
- `./node_modules/.bin/tsc --noEmit` and `./node_modules/.bin/tsc --noEmit -p src/admin/tsconfig.client.json` (passed)
- `./node_modules/.bin/biome check` on all changed source/test files (passed)
- `./node_modules/.bin/vitest run --project unit test/unit/admin/login.test.tsx` (8/8 passed)
- Verified `src/admin/static/admin-css.generated.ts` contains `.password-field`, `.password-field .input`, `.password-field input[type=password]::-ms-reveal`, `.password-toggle`, and the `[aria-pressed]` icon-visibility rules.

## Findings

None.

## Notes

- `src/admin/login/view.tsx` duplicates the FNV-1a cache-buster helper already present in `src/admin/layout.tsx` (`TOAST_JS_VERSION`); harmless and matches the existing host-agnostic pattern.
- `src/admin/login/client.ts` toggles `input.type`, `aria-pressed`, and `aria-label` cleanly on repeat clicks, and `src/admin/login/view.tsx` always renders `type="password"`, `aria-pressed="false"`, and `aria-label="Show password"` on initial load, 401, and 429 responses.
- `src/admin/index.tsx` serves `/static/login.js` before `requireAdmin`, matching the CSP `script-src 'self'` header and keeping the login form functional with `type="password"` if JS fails to load.
- The `<button type="button">` change plus switching the outer `<label class="field">` to `<div class="field">` with `<label for="login-password">` prevents clicking the toggle from submitting the form or redirecting focus back to the input via label click.
