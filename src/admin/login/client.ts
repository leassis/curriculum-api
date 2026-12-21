/**
 * Toggles password visibility on the admin login form.
 * Compiled by `pnpm build:js` into `src/admin/static/login-js.generated.ts`.
 */
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-toggle-password]")) {
  button.addEventListener("click", () => {
    const input = button.closest(".password-field")?.querySelector("input");
    if (!input) return;
    const revealed = input.type === "password";
    input.type = revealed ? "text" : "password";
    button.setAttribute("aria-pressed", String(revealed));
    button.setAttribute("aria-label", revealed ? "Hide password" : "Show password");
  });
}
