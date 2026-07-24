const { AuditError } = require("./AuditError");

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

const PRIVATE_IP_PATTERNS = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
];

function validateUrl(rawUrl) {
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0) {
    throw new AuditError("INVALID_URL", "Please provide a URL to audit.", 400);
  }

  const trimmed = rawUrl.trim();
  let parsed;

  try {
    const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(candidate);
  } catch {
    throw new AuditError(
      "INVALID_URL",
      `"${rawUrl}" doesn't look like a valid URL.`,
      400
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AuditError(
      "INVALID_URL",
      "Only http:// and https:// URLs are supported.",
      400
    );
  }

  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new AuditError(
      "BLOCKED_HOST",
      "That host can't be audited.",
      400
    );
  }

  if (PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(hostname))) {
    throw new AuditError(
      "BLOCKED_HOST",
      "Private/internal network addresses can't be audited.",
      400
    );
  }

  return parsed;
}

module.exports = { validateUrl };
