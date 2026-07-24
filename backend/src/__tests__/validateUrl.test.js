const { validateUrl } = require("../validateUrl");
const { AuditError } = require("../AuditError");

describe("validateUrl", () => {
  // --- Happy path -----------------------------------------------------

  test("accepts a well-formed https URL", () => {
    const result = validateUrl("https://example.com/page?query=1");
    expect(result).toBeInstanceOf(URL);
    expect(result.href).toBe("https://example.com/page?query=1");
  });

  test("defaults a bare domain (no scheme) to https://", () => {
    const result = validateUrl("example.com");
    expect(result.protocol).toBe("https:");
    expect(result.hostname).toBe("example.com");
  });

  // --- Failure cases ----------------------------------------------------

  test("rejects an empty or whitespace-only URL", () => {
    expect(() => validateUrl("")).toThrow(AuditError);
    expect(() => validateUrl("   ")).toThrow(AuditError);
    try {
      validateUrl("");
    } catch (err) {
      expect(err.code).toBe("INVALID_URL");
      expect(err.httpStatus).toBe(400);
    }
  });

  test("rejects a string that isn't a parseable URL", () => {
    expect(() => validateUrl("not a url!! ??")).toThrow(AuditError);
    try {
      validateUrl("not a url!! ??");
    } catch (err) {
      expect(err.code).toBe("INVALID_URL");
    }
  });

  test("rejects non-http(s) protocols", () => {
    expect(() => validateUrl("ftp://example.com")).toThrow(AuditError);
    expect(() => validateUrl("javascript:alert(1)")).toThrow(AuditError);
    try {
      validateUrl("file:///etc/passwd");
    } catch (err) {
      expect(err.code).toBe("INVALID_URL");
    }
  });

  test("blocks localhost and loopback addresses", () => {
    for (const host of ["http://localhost", "http://127.0.0.1", "http://[::1]"]) {
      expect(() => validateUrl(host)).toThrow(AuditError);
    }
    try {
      validateUrl("http://localhost:3000");
    } catch (err) {
      expect(err.code).toBe("BLOCKED_HOST");
    }
  });

  test("blocks private network ranges (basic SSRF guard)", () => {
    const privateHosts = [
      "http://10.0.0.5",
      "http://192.168.1.1",
      "http://172.16.0.1",
      "http://169.254.169.254", // cloud metadata endpoint
    ];

    for (const host of privateHosts) {
      expect(() => validateUrl(host)).toThrow(AuditError);
    }
  });

  test("does not block public IPs that merely resemble private ranges", () => {
    // e.g. 172.32.x.x is public — only 172.16-31.x.x is private.
    expect(() => validateUrl("http://172.32.0.1")).not.toThrow();
  });
});
