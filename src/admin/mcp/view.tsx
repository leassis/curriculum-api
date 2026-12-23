import { formatDateTime } from "../../lib/timezone.js";
import { Icon } from "../icons.js";
import { Layout, PageHeader } from "../layout.js";

export interface McpTokenView {
  id: string;
  label: string;
  tokenPrefix: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  useCount: number;
  revokedAt: Date | null;
}

/** The Claude Code command and the Gemini snippet, carrying the real token or `<your token>`. */
export interface SnippetsView {
  command: string;
  gemini: string;
}

/** A token just created; shown once. */
export interface IssuedTokenView {
  token: string;
  label: string;
}

const Snippets = ({ snippets }: { snippets: SnippetsView }) => (
  <>
    <h3 class="field-label">Claude Code</h3>
    <pre id="claude-command" class="code-block">
      {snippets.command}
    </pre>
    <h3 class="field-label">Gemini CLI (settings.json)</h3>
    <pre id="gemini-config" class="code-block">
      {snippets.gemini}
    </pre>
  </>
);

const stamp = (d: Date, timezone = "UTC") => formatDateTime(d, timezone);
const prefixHint = (prefix: string) => (prefix ? `${prefix}…` : "cmcp_…");

export const McpPanel = ({
  basePath,
  active,
  revoked = [],
  issued,
  snippets,
  error,
  labelInput = "",
  timezone = "UTC",
}: {
  basePath: string;
  active: McpTokenView[];
  revoked?: McpTokenView[];
  issued?: IssuedTokenView;
  /** Present while at least one active token exists. */
  snippets?: SnippetsView;
  error?: string;
  labelInput?: string;
  timezone?: string;
}) => {
  const tokensUrl = `${basePath}/admin/mcp/tokens`;
  return (
    <div id="mcp-panel" class="flex flex-col gap-6" data-swap-errors>
      {issued && snippets ? (
        <section
          id="mcp-issued"
          class="card-pad flex flex-col gap-4"
          data-scroll-into-view=""
          tabindex={-1}
        >
          <h2 class="section-title">Your token for {issued.label}</h2>
          <p class="field-help">
            Copy it now: it is shown only once and the app keeps only its hash.
          </p>
          <div class="flex items-center gap-2">
            <pre
              id="mcp-token"
              class="code-block"
              style="flex: 1 1 0%; min-width: 0; display: flex; align-items: center; min-height: 2.25rem; padding: 0 0.75rem; white-space: nowrap;"
            >
              {issued.token}
            </pre>
            <button
              type="button"
              class="icon-btn"
              data-copy={issued.token}
              aria-label="Copy token"
              title="Copy token"
            >
              <Icon name="copy" />
            </button>
          </div>
          <Snippets snippets={snippets} />
        </section>
      ) : snippets ? (
        <section class="card-pad flex flex-col gap-4">
          <h2 class="section-title">Connect an agent</h2>
          <p class="field-help">
            Replace <code>&lt;your token&gt;</code> with one of your active tokens. It is not shown
            again, so create a new token if you lost it.
          </p>
          <Snippets snippets={snippets} />
        </section>
      ) : null}

      <section class="card-pad flex flex-col gap-4" aria-labelledby="active-tokens-title">
        <h2 id="active-tokens-title" class="section-title">
          Active tokens
        </h2>
        {active.length > 0 ? (
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Prefix</th>
                  <th>Created</th>
                  <th>Last used</th>
                  <th>Requests</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {active.map((token) => {
                  const revokeUrl = `${tokensUrl}/${token.id}/revoke`;
                  return (
                    <tr>
                      <td>{token.label}</td>
                      <td class="mono muted">{prefixHint(token.tokenPrefix)}</td>
                      <td class="mono">{stamp(token.createdAt, timezone)}</td>
                      <td class="mono">
                        {token.lastUsedAt ? stamp(token.lastUsedAt, timezone) : "Never"}
                      </td>
                      <td class="mono">{token.useCount}</td>
                      <td>
                        <form
                          method="post"
                          action={revokeUrl}
                          hx-post={revokeUrl}
                          hx-target="#mcp-panel"
                          hx-swap="outerHTML"
                          hx-confirm={`Revoke token "${token.label}"? Agents that use it lose access at once.`}
                          data-confirm-ok="Revoke"
                          data-confirm-danger=""
                        >
                          <button
                            type="submit"
                            class="icon-btn"
                            aria-label={`Revoke token ${token.label}`}
                            title="Revoke"
                          >
                            <Icon name="revoke" />
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p class="field-help">
            No active tokens yet. Create one to let Claude Code or Gemini CLI read your Career
            Library and write Tailored Resumes.
          </p>
        )}

        <form
          method="post"
          action={tokensUrl}
          hx-post={tokensUrl}
          hx-target="#mcp-panel"
          hx-swap="outerHTML"
          class="flex flex-col gap-3"
          style="border-top: 1px solid var(--color-line); padding-top: 1rem;"
        >
          {error ? (
            <p class="error m-0" role="alert">
              {error}
            </p>
          ) : null}
          <div class="actions" style="align-items: flex-end;">
            <div class="field" style="flex: 1 1 220px; max-width: 24rem;">
              <label for="token-label" class="field-label">
                Label
              </label>
              <input
                id="token-label"
                name="label"
                type="text"
                required
                maxlength={80}
                placeholder="e.g. Claude Code (laptop)"
                value={labelInput}
                class="input"
              />
            </div>
            <button type="submit" class="btn">
              Create token
            </button>
          </div>
        </form>
      </section>

      {revoked.length > 0 ? (
        <section class="card-pad flex flex-col gap-4" aria-labelledby="revoked-tokens-title">
          <h2 id="revoked-tokens-title" class="section-title">
            Revoked
          </h2>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Prefix</th>
                  <th>Created</th>
                  <th>Last used</th>
                  <th>Requests</th>
                  <th>Revoked</th>
                </tr>
              </thead>
              <tbody>
                {revoked.map((token) => (
                  <tr>
                    <td>{token.label}</td>
                    <td class="mono muted">{prefixHint(token.tokenPrefix)}</td>
                    <td class="mono">{stamp(token.createdAt, timezone)}</td>
                    <td class="mono">
                      {token.lastUsedAt ? stamp(token.lastUsedAt, timezone) : "Never"}
                    </td>
                    <td class="mono">{token.useCount}</td>
                    <td class="mono">{token.revokedAt ? stamp(token.revokedAt, timezone) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
};

export const McpPage = (props: {
  basePath: string;
  faviconUrl?: string;
  active: McpTokenView[];
  revoked?: McpTokenView[];
  issued?: IssuedTokenView;
  snippets?: SnippetsView;
  error?: string;
  labelInput?: string;
  timezone?: string;
}) => (
  <Layout title="MCP access" basePath={props.basePath} faviconUrl={props.faviconUrl} section="mcp">
    <PageHeader
      eyebrow="Agents"
      title="MCP access"
      sub="Bearer tokens let your own agents read the Career Library and write Tailored Resumes over HTTP."
    />
    <McpPanel
      basePath={props.basePath}
      active={props.active}
      revoked={props.revoked}
      issued={props.issued}
      snippets={props.snippets}
      error={props.error}
      labelInput={props.labelInput}
      timezone={props.timezone}
    />
  </Layout>
);
