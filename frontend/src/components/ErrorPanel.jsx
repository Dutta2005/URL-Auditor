const CODE_LABELS = {
  INVALID_URL: "Invalid URL",
  BLOCKED_HOST: "Blocked host",
  TIMEOUT: "Timed out",
  UNREACHABLE: "Unreachable",
  NON_HTML: "Not an HTML page",
  TOO_LARGE: "Page too large",
  RATE_LIMITED: "Rate limited",
  NETWORK_ERROR: "Network error",
  BAD_RESPONSE: "Server error",
  INTERNAL_ERROR: "Server error",
};

export default function ErrorPanel({ error }) {
  const label = CODE_LABELS[error?.code] || "Audit failed";

  return (
    <section className="error-panel" role="alert">
      <span className="error-panel__label">{label}</span>
      <p className="error-panel__message">{error?.message || "Something went wrong."}</p>
    </section>
  );
}
