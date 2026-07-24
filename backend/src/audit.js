const cheerio = require("cheerio");
const { AuditError } = require("./AuditError");
const { validateUrl } = require("./validateUrl");

const FETCH_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 5 * 1024 * 1024;

async function fetchWithLimits(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const startedAt = Date.now();

  let response;
  try {
    response = await fetch(url.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        // A normal browser-ish UA — some sites block requests with no UA at all.
        "User-Agent":
          "Mozilla/5.0 (compatible; URLAuditBot/1.0; +https://digitalheroesco.com)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw new AuditError(
        "TIMEOUT",
        `The page didn't respond within ${FETCH_TIMEOUT_MS / 1000} seconds.`,
        504
      );
    }
    throw new AuditError(
      "UNREACHABLE",
      "Couldn't reach that URL. Check the address and try again.",
      502,
      { cause: err.message }
    );
  } finally {
    clearTimeout(timeout);
  }

  const responseTimeMs = Date.now() - startedAt;
  const contentType = response.headers.get("content-type") || "";
  const contentLength = Number(response.headers.get("content-length") || 0);

  if (contentLength > MAX_BODY_BYTES) {
    throw new AuditError(
      "TOO_LARGE",
      "That page is too large to audit (over 5 MB).",
      413,
      { status: response.status, responseTimeMs, contentType }
    );
  }

  if (!contentType.includes("text/html")) {
    throw new AuditError(
      "NON_HTML",
      `That URL returned "${contentType || "an unknown content type"}", not an HTML page.`,
      415,
      { status: response.status, responseTimeMs, contentType }
    );
  }

  const reader = response.body?.getReader();
  const chunks = [];
  let bytesRead = 0;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytesRead += value.length;
      if (bytesRead > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => { });
        throw new AuditError(
          "TOO_LARGE",
          "That page is too large to audit (over 5 MB).",
          413,
          { status: response.status, responseTimeMs, contentType }
        );
      }
      chunks.push(value);
    }
  }

  const html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString(
    "utf-8"
  );

  return {
    html,
    status: response.status,
    ok: response.ok,
    responseTimeMs,
    contentType,
    finalUrl: response.url || url.toString(),
  };
}

function analyzeHtml(html) {
  const $ = cheerio.load(html);

  $("script, style, noscript, template").remove();
  const bodyText = $("body").text() || $.root().text();
  const wordCount = bodyText
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const title = $("title").first().text().trim() || null;
  const metaDescription =
    $('meta[name="description"]').attr("content")?.trim() || null;

  const h1Count = $("h1").length;

  const images = $("img");
  let missingAlt = 0;
  images.each((_, el) => {
    const alt = $(el).attr("alt");
    if (alt === undefined) missingAlt += 1;
  });

  return {
    title,
    metaDescription,
    h1Count,
    images: {
      total: images.length,
      missingAlt,
    },
    wordCount,
  };
}

async function auditUrl(rawUrl) {
  const url = validateUrl(rawUrl);
  const fetched = await fetchWithLimits(url);
  const analysis = analyzeHtml(fetched.html);

  return {
    requestedUrl: rawUrl,
    finalUrl: fetched.finalUrl,
    status: fetched.status,
    responseTimeMs: fetched.responseTimeMs,
    contentType: fetched.contentType,
    ...analysis,
  };
}

module.exports = {
  auditUrl,
  analyzeHtml,
  fetchWithLimits,
  MAX_BODY_BYTES,
  FETCH_TIMEOUT_MS,
};
