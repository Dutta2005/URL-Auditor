const { analyzeHtml } = require("../audit");

describe("analyzeHtml (parsing logic)", () => {
  // --- Happy path -----------------------------------------------------

  test("extracts title, meta description, h1 count, alt-text gaps, and word count from a well-formed page", () => {
    const html = `
      <html>
        <head>
          <title>  Acme Widgets — Home  </title>
          <meta name="description" content="We make the finest widgets.">
        </head>
        <body>
          <h1>Welcome to Acme</h1>
          <p>Widgets built to last a lifetime, shipped worldwide.</p>
          <img src="/hero.jpg" alt="A shiny widget">
          <img src="/logo.png" alt="">
          <img src="/spacer.gif">
        </body>
      </html>
    `;

    const result = analyzeHtml(html);

    expect(result.title).toBe("Acme Widgets — Home"); // whitespace trimmed
    expect(result.metaDescription).toBe("We make the finest widgets.");
    expect(result.h1Count).toBe(1);
    expect(result.images.total).toBe(3);
    // Only the <img> with no alt attribute at all counts as missing.
    // alt="" is a valid "decorative image" marker and should NOT count.
    expect(result.images.missingAlt).toBe(1);
    expect(result.wordCount).toBeGreaterThan(0);
    // "Welcome to Acme Widgets built to last a lifetime, shipped worldwide."
    expect(result.wordCount).toBe(11);
  });

  // --- Failure / edge cases --------------------------------------------

  test("returns nulls instead of throwing when title and meta description are absent", () => {
    const html = `
      <html>
        <head></head>
        <body>
          <p>No title, no description, just body copy here.</p>
        </body>
      </html>
    `;

    const result = analyzeHtml(html);

    expect(result.title).toBeNull();
    expect(result.metaDescription).toBeNull();
    expect(result.h1Count).toBe(0);
    expect(result.images.total).toBe(0);
    expect(result.images.missingAlt).toBe(0);
    expect(result.wordCount).toBeGreaterThan(0);
  });

  test("does not crash on malformed/incomplete HTML and still extracts what it can", () => {
    // Properly closed <title> (required, since <title> is RCDATA and can't
    // contain nested tags) but everything else is unclosed/mismatched:
    // no <html>/<body> wrapper, an unclosed <p>, and a stray </div>.
    const brokenHtml = `
      <title>Broken Page</title>
      <h1>Heading One
      <img src="a.jpg">
      <p>Some text without a closing paragraph tag
      </div>
    `;

    expect(() => analyzeHtml(brokenHtml)).not.toThrow();

    const result = analyzeHtml(brokenHtml);
    expect(result.title).toBe("Broken Page");
    expect(result.h1Count).toBe(1);
    expect(result.images.missingAlt).toBe(1);
  });

  test("ignores script and style content when computing word count", () => {
    const html = `
      <html>
        <head>
          <style>.hero { color: red; font-family: "not real words"; }</style>
        </head>
        <body>
          <script>const wordCountShouldNotSeeThis = "twelve tokens of javascript noise here today";</script>
          <p>Only these four words count.</p>
        </body>
      </html>
    `;

    const result = analyzeHtml(html);
    // "Only", "these", "four", "words", "count." — 5 whitespace-delimited tokens
    expect(result.wordCount).toBe(5);
  });

  test("handles an empty document without throwing", () => {
    const result = analyzeHtml("");

    expect(() => analyzeHtml("")).not.toThrow();
    expect(result.title).toBeNull();
    expect(result.metaDescription).toBeNull();
    expect(result.h1Count).toBe(0);
    expect(result.images).toEqual({ total: 0, missingAlt: 0 });
    expect(result.wordCount).toBe(0);
  });

  test("counts multiple H1s rather than assuming there is exactly one", () => {
    const html = `
      <body>
        <h1>First heading</h1>
        <h1>Second heading, accidentally duplicated</h1>
      </body>
    `;

    const result = analyzeHtml(html).h1Count;
    expect(result).toBe(2);
  });
});
