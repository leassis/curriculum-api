import { ErrorFragment } from "../error-fragment.js";
import { Icon } from "../icons.js";
import { Layout } from "../layout.js";
import { LOGIN_JS } from "../static/login-js.generated.js";

/** Cache-buster for the immutable-cached /static/login.js (host-agnostic FNV-1a, no node:crypto). */
const LOGIN_JS_VERSION = (() => {
  let h = 0x811c9dc5;
  for (let i = 0; i < LOGIN_JS.length; i++) h = Math.imul(h ^ LOGIN_JS.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
})();

export const LoginPage = ({
  basePath,
  faviconUrl,
  error,
}: {
  basePath: string;
  faviconUrl?: string;
  error?: string;
}) => (
  <Layout title="Sign in" basePath={basePath} faviconUrl={faviconUrl} bare>
    <div class="card-pad mx-auto w-full max-w-sm">
      <h1 class="section-title">Sign in</h1>
      {error ? <ErrorFragment message={error} /> : null}
      <form class="form" method="post" action={`${basePath}/admin/login`}>
        <div class="field">
          <label class="field-label" for="login-password">
            Password
          </label>
          <div class="password-field">
            <input
              id="login-password"
              class="input"
              type="password"
              name="password"
              autocomplete="current-password"
              required
            />
            <button
              type="button"
              class="password-toggle"
              data-toggle-password
              aria-label="Show password"
              aria-pressed="false"
              aria-controls="login-password"
            >
              <span class="password-toggle-icon-show">
                <Icon name="eye" />
              </span>
              <span class="password-toggle-icon-hide">
                <Icon name="eyeOff" />
              </span>
            </button>
          </div>
        </div>
        <button type="submit" class="btn">
          Sign in
        </button>
      </form>
    </div>
    <script src={`${basePath}/admin/static/login.js?v=${LOGIN_JS_VERSION}`} defer />
  </Layout>
);
