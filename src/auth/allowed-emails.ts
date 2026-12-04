// Parses the ALLOWED_EMAILS setting: a comma-separated list, compared ignoring letter case.
export function parseAllowedEmails(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}
