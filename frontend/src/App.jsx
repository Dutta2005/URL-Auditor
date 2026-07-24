import { useState } from "react";
import UrlForm from "./components/UrlForm";
import ReportPanel from "./components/ReportPanel";
import ErrorPanel from "./components/ErrorPanel";
import { runAudit } from "./api";

export default function App() {
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(url) {
    setStatus("loading");
    setError(null);
    setReport(null);

    const result = await runAudit(url);

    if (result.success) {
      setReport(result.report);
      setStatus("success");
    } else {
      setError(result.error);
      setStatus("error");
    }
  }

  return (
    <div className="page">
      <main className="shell">
        <header className="shell__intro">
          <span className="shell__eyebrow">DIAGNOSTIC TOOL</span>
          <h1 className="shell__title">URL Auditor</h1>
          <p className="shell__tagline">
            Fetch any page and get a quick read on status, speed, and basic
            on-page SEO signals.
          </p>
        </header>

        <UrlForm onSubmit={handleSubmit} isLoading={status === "loading"} />

        <div className="shell__results">
          {status === "loading" && (
            <div className="loading-panel" aria-live="polite">
              <span className="loading-panel__spinner" aria-hidden="true" />
              Running audit…
            </div>
          )}
          {status === "error" && <ErrorPanel error={error} />}
          {status === "success" && report && <ReportPanel report={report} />}
        </div>
      </main>

      <footer className="site-footer">
        Built for{" "}
        <a
          href="https://digitalheroesco.com"
          target="_blank"
          rel="noreferrer noopener"
        >
          Digital Heroes Training Task
        </a>
      </footer>
    </div>
  );
}
