import type { HeaderOption, ResumeView } from "./view.js";

export const SHORT_JD_MAX = 2000;

/**
 * The Job details tab: the tracking fields and generation options on the left, the Short Job
 * Description and the original Job Description on the right. One form (`#resume-form`), saved
 * by the save bar editor.js shows once a field changes.
 */
export const JobDetailsPanel = ({
  url,
  resume,
  options,
}: {
  url: string;
  resume: ResumeView;
  options: HeaderOption[];
}) => {
  const selected = resume.headerFields;
  const short = resume.jobDescriptionShort ?? "";
  return (
    <form id="resume-form" class="details-grid" data-dirty-form>
      <div class="card-pad">
        <h2 class="card-title">Job</h2>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="resume-company">
              Company
            </label>
            <input
              class="input"
              id="resume-company"
              type="text"
              name="company"
              value={resume.company ?? ""}
            />
          </div>
          <div class="field">
            <label class="field-label" for="recruiter-name">
              Recruiter name
            </label>
            <input
              class="input"
              id="recruiter-name"
              type="text"
              name="recruiterName"
              value={resume.recruiterName}
            />
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="job-link">
            Job link
          </label>
          <input class="input" id="job-link" type="url" name="jobLink" value={resume.jobLink} />
          {resume.jobLink ? (
            <a href={resume.jobLink} target="_blank" rel="noopener noreferrer">
              Open job link
            </a>
          ) : null}
        </div>
        <div class="field">
          <label class="field-label" for="notes">
            Notes <span class="field-note">· private, never sent to the model</span>
          </label>
          <textarea class="input" id="notes" name="notes" rows={4}>
            {resume.notes}
          </textarea>
        </div>
        <h2 class="card-title">Generation</h2>
        <div class="field">
          <label class="field-label" for="custom-instructions">
            Custom instructions
          </label>
          <textarea class="input" id="custom-instructions" name="customInstructions" rows={4}>
            {resume.customInstructions}
          </textarea>
          <p class="field-help">Tone, emphasis and length for the next generation.</p>
        </div>
        <fieldset class="checks" id="personal-header">
          <legend>Personal header</legend>
          {options.length === 0 ? (
            <span class="muted text-sm">No personal info fields yet.</span>
          ) : (
            options.map((o) => (
              <label class="check">
                <input
                  type="checkbox"
                  name="headerFields"
                  value={o.key}
                  checked={selected === null || selected.includes(o.key)}
                />{" "}
                {o.label}{" "}
              </label>
            ))
          )}
        </fieldset>
      </div>
      <div class="card-pad">
        <div class="card-head">
          <h2 class="card-title">Job Description</h2>
          <span class="char-count" id="short-jd-count">
            {short.length} / {SHORT_JD_MAX} characters
          </span>
        </div>
        <div class="field">
          <label class="field-label" for="job-description-short">
            Short Job Description{" "}
            <span class="field-note">
              · given to Recruiter Chats; the next generation replaces it
            </span>
          </label>
          <textarea
            class="input"
            id="job-description-short"
            name="jobDescriptionShort"
            rows={12}
            maxlength={SHORT_JD_MAX}
            data-count="short-jd-count"
            data-count-suffix=" characters"
          >
            {short}
          </textarea>
        </div>
        <details class="disclosure">
          <summary>Job Description (original, read-only)</summary>
          <pre>{resume.jobDescription}</pre>
        </details>
      </div>
      <section class="save-bar" aria-label="Unsaved changes" data-save-bar hidden>
        <span>Unsaved changes</span>
        <button type="reset" class="save-bar-discard">
          Discard
        </button>
        <button
          type="button"
          class="save-bar-save"
          hx-put={url}
          hx-include="#resume-form"
          hx-target="#editor-status"
          hx-swap="innerHTML"
          data-save
        >
          Save
        </button>
      </section>
    </form>
  );
};
