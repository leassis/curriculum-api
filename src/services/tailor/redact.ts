/** The Owner's full name must not reach the model; a Job Description that holds it says "the Candidate". */
export function redactFullName(text: string, fullName: string): string {
  const name = fullName.trim();
  if (name === "") return text;
  return text.replace(
    new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
    "the Candidate",
  );
}
