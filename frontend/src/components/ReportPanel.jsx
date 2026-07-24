import StatusDot from "./StatusDot";

function statusTone(status) {
  if (status >= 200 && status < 300) return "pass";
  if (status >= 300 && status < 400) return "warn";
  return "fail";
}

function timingTone(ms) {
  if (ms < 1000) return "pass";
  if (ms < 3000) return "warn";
  return "fail";
}

function h1Tone(count) {
  return count === 1 ? "pass" : "warn";
}

function altTone(missing) {
  return missing === 0 ? "pass" : "fail";
}

function presenceTone(value) {
  return value ? "pass" : "warn";
}

function MetricRow({ label, tone, value, note }) {
  return (
    <div className="metric-row">
      <StatusDot tone={tone} />
      <span className="metric-row__label">{label}</span>
      <span className="metric-row__value">{value}</span>
      {note && <span className="metric-row__note">{note}</span>}
    </div>
  );
}

export default function ReportPanel({ report }) {
  const {
    finalUrl,
    status,
    responseTimeMs,
    title,
    metaDescription,
    h1Count,
    images,
    wordCount,
  } = report;

  return (
    <section className="report-panel" aria-label="Audit report">
      <header className="report-panel__header">
        <span className="report-panel__eyebrow">AUDIT REPORT</span>
        <a
          className="report-panel__url"
          href={finalUrl}
          target="_blank"
          rel="noreferrer noopener"
        >
          {finalUrl}
        </a>
      </header>

      <div className="report-panel__body">
        <MetricRow
          label="HTTP status"
          tone={statusTone(status)}
          value={status}
        />
        <MetricRow
          label="Response time"
          tone={timingTone(responseTimeMs)}
          value={`${responseTimeMs} ms`}
        />
        <MetricRow
          label="Page title"
          tone={presenceTone(title)}
          value={title || "Missing"}
        />
        <MetricRow
          label="Meta description"
          tone={presenceTone(metaDescription)}
          value={metaDescription || "Missing"}
        />
        <MetricRow
          label="H1 count"
          tone={h1Tone(h1Count)}
          value={h1Count}
          note={h1Count === 1 ? "ideal" : h1Count === 0 ? "no H1 found" : "multiple H1s"}
        />
        <MetricRow
          label="Images missing alt text"
          tone={altTone(images.missingAlt)}
          value={`${images.missingAlt} of ${images.total}`}
        />
        <MetricRow
          label="Approx. word count"
          tone="neutral"
          value={wordCount.toLocaleString()}
        />
      </div>
    </section>
  );
}
