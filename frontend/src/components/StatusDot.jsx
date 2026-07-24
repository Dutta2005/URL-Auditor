// tone: "pass" | "warn" | "fail" | "neutral"
export default function StatusDot({ tone = "neutral" }) {
  return <span className={`status-dot status-dot--${tone}`} aria-hidden="true" />;
}
