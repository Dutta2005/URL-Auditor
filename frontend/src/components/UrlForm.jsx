import { useState } from "react";

export default function UrlForm({ onSubmit, isLoading }) {
  const [value, setValue] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  }

  return (
    <form className="url-form" onSubmit={handleSubmit}>
      <label htmlFor="audit-url" className="url-form__label">
        Target URL
      </label>
      <div className="url-form__row">
        <span className="url-form__prompt" aria-hidden="true">
          &gt;
        </span>
        <input
          id="audit-url"
          className="url-form__input"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck="false"
          placeholder="example.com or https://example.com/page"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={isLoading}
        />
        <button className="url-form__submit" type="submit" disabled={isLoading || !value.trim()}>
          {isLoading ? "Auditing…" : "Run audit"}
        </button>
      </div>
    </form>
  );
}
