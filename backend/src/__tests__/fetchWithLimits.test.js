const { fetchWithLimits } = require("../audit");
const { AuditError } = require("../AuditError");

function mockHtmlResponse(html, { status = 200, headers = {} } = {}) {
  const encoder = new TextEncoder();
  const chunk = encoder.encode(html);
  let sent = false;

  return {
    status,
    ok: status >= 200 && status < 300,
    url: "https://example.com/",
    headers: {
      get: (key) => headers[key.toLowerCase()] ?? null,
    },
    body: {
      getReader: () => ({
        read: async () => {
          if (sent) return { done: true, value: undefined };
          sent = true;
          return { done: false, value: chunk };
        },
        cancel: async () => {},
      }),
    },
  };
}

describe("fetchWithLimits", () => {
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  // --- Happy path -----------------------------------------------------

  test("returns html, status, timing, and content type for a normal HTML response", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      mockHtmlResponse("<html><title>Hi</title></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    );

    const result = await fetchWithLimits(new URL("https://example.com"));

    expect(result.status).toBe(200);
    expect(result.html).toContain("<title>Hi</title>");
    expect(result.contentType).toBe("text/html; charset=utf-8");
    expect(typeof result.responseTimeMs).toBe("number");
  });

  // --- Failure cases ----------------------------------------------------

  test("throws NON_HTML for a JSON response instead of trying to parse it", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      mockHtmlResponse('{"ok":true}', {
        headers: { "content-type": "application/json" },
      })
    );

    await expect(fetchWithLimits(new URL("https://api.example.com"))).rejects.toMatchObject(
      { code: "NON_HTML" }
    );
  });

  test("throws UNREACHABLE when the underlying fetch fails (DNS/connection error)", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("fetch failed"));

    await expect(fetchWithLimits(new URL("https://does-not-resolve.invalid"))).rejects.toMatchObject(
      { code: "UNREACHABLE" }
    );
  });

  test("throws TIMEOUT when the request is aborted", async () => {
    const abortError = new Error("The operation was aborted");
    abortError.name = "AbortError";
    global.fetch = jest.fn().mockRejectedValue(abortError);

    await expect(fetchWithLimits(new URL("https://slow.example.com"))).rejects.toMatchObject(
      { code: "TIMEOUT" }
    );
  });

  test("throws TOO_LARGE when Content-Length exceeds the cap, without reading the body", async () => {
    const oversized = mockHtmlResponse("<html></html>", {
      headers: {
        "content-type": "text/html",
        "content-length": String(10 * 1024 * 1024), // 10MB > 5MB cap
      },
    });
    const readSpy = jest.fn();
    oversized.body.getReader = () => ({ read: readSpy, cancel: async () => {} });
    global.fetch = jest.fn().mockResolvedValue(oversized);

    await expect(fetchWithLimits(new URL("https://big.example.com"))).rejects.toMatchObject(
      { code: "TOO_LARGE" }
    );
    expect(readSpy).not.toHaveBeenCalled();
  });

  test("every thrown error is an AuditError with a code and http status", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("network down"));

    try {
      await fetchWithLimits(new URL("https://example.com"));
      throw new Error("expected fetchWithLimits to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(AuditError);
      expect(err.code).toBeTruthy();
      expect(err.httpStatus).toBeGreaterThanOrEqual(400);
    }
  });
});
