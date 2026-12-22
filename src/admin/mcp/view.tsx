import { formatDateTime } from "../../lib/timezone.js";
import { Layout, PageHeader } from "../layout.js";

export interface McpStatusView {
  createdAt: Date;
  lastUsedAt: Date | null;
}

/** The Claude Code command and the Gemini snippet, carrying the real token or `<your token>`. */
export interface SnippetsView {
  command: string;
  gemini: string;
}

/** A token just generated; shown once. */
export interface IssuedTokenView {
  token: string;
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

const ActionForm = ({
  action,
  label,
  confirm,
  confirmOk,
  danger,
}: {
  action: string;
  label: string;
  confirm?: string;
  confirmOk?: string;
  danger?: boolean;
}) => (
  <form
    method="post"
    action={action}
    hx-post={action}
    hx-target="#mcp-panel"
    hx-swap="outerHTML"
    hx-confirm={confirm}
    data-confirm-ok={confirmOk}
    data-confirm-danger={danger ? "" : undefined}
  >
    <button type="submit" class={danger ? "btn-ghost btn-danger" : "btn"}>
      {label}
    </button>
  </form>
);

export const McpPanel = ({
  basePath,
  status,
  issued,
  snippets,
  timezone = "UTC",
}: {
  basePath: string;
  status: McpStatusView | null;
  issued?: IssuedTokenView;
  /** Present while a token exists. */
  snippets?: SnippetsView;
  timezone?: string;
}) => {
  const tokenUrl = `${basePath}/admin/mcp/token`;
  return (
    <div id="mcp-panel" class="flex flex-col gap-6">
      {issued && snippets ? (
        <section class="card-pad flex flex-col gap-4">
          <h2 class="section-title">Your token</h2>
          <p class="field-help">
            Copy it now: it is shown only once and the app keeps only its hash.
          </p>
          <pre id="mcp-token" class="code-block">
            {issued.token}
          </pre>
          <Snippets snippets={snippets} />
        </section>
      ) : snippets ? (
        <section class="card-pad flex flex-col gap-4">
          <h2 class="section-title">Connect an agent</h2>
          <p class="field-help">
            Replace <code>&lt;your token&gt;</code> with your token. It is not shown again, so
            regenerate it if you lost it.
          </p>
          <Snippets snippets={snippets} />
        </section>
      ) : null}
      <section class="card-pad flex flex-col gap-4">
        <h2 class="section-title">Access token</h2>
        {status ? (
          <>
            <dl class="m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
              <dt class="field-label">Created</dt>
              <dd class="m-0 mono">{stamp(status.createdAt, timezone)}</dd>
              <dt class="field-label">Last used</dt>
              <dd class="m-0 mono">
                {status.lastUsedAt ? stamp(status.lastUsedAt, timezone) : "Never"}
              </dd>
            </dl>
            <div class="actions">
              <ActionForm
                action={tokenUrl}
                label="Regenerate token"
                confirm="Regenerate the token? The old token stops working at once."
                confirmOk="Regenerate"
              />
              <ActionForm
                action={`${tokenUrl}/revoke`}
                label="Revoke"
                confirm="Revoke the token? Agents that use it lose access at once."
                confirmOk="Revoke"
                danger
              />
            </div>
          </>
        ) : (
          <>
            <p class="field-help">
              No token yet. Generate one to let Claude Code or Gemini CLI read your Career Library
              and write Tailored Resumes.
            </p>
            <div class="actions">
              <ActionForm action={tokenUrl} label="Generate token" />
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export const McpPage = (props: {
  basePath: string;
  faviconUrl?: string;
  status: McpStatusView | null;
  issued?: IssuedTokenView;
  snippets?: SnippetsView;
  timezone?: string;
}) => (
  <Layout title="MCP access" basePath={props.basePath} faviconUrl={props.faviconUrl} section="mcp">
    <PageHeader
      eyebrow="Agents"
      title="MCP access"
      sub="A bearer token lets your own agent read the Career Library and write Tailored Resumes over HTTP."
    />
    <McpPanel
      basePath={props.basePath}
      status={props.status}
      issued={props.issued}
      snippets={props.snippets}
      timezone={props.timezone}
    />
  </Layout>
);
