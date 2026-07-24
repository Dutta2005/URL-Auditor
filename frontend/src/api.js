const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";

/**
 * Calls the backend audit endpoint.
 * Always resolves to { success, report } or { success: false, error }.
 * Never throws for expected API errors — only for genuine network failure,
 * which the caller wraps in its own try/catch.
 */
export async function runAudit(url) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/audit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
  } catch {
    return {
      success: false,
      error: {
        code: "NETWORK_ERROR",
        message: "Couldn't reach the audit service. Is the backend running?",
      },
    };
  }

  let data;
  try {
    data = await response.json();
  } catch {
    return {
      success: false,
      error: {
        code: "BAD_RESPONSE",
        message: "The server sent back something unexpected.",
      },
    };
  }

  return data;
}
