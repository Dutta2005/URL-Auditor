const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { auditUrl } = require("./src/audit");
const { AuditError } = require("./src/AuditError");

const app = express();
const PORT = process.env.PORT || 3000;
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
}));
app.use(express.json({ limit: "10kb" }));

const auditLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many audits from this client. Please wait a moment and try again.",
    },
  },
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/audit", auditLimiter, async (req, res) => {
  const { url } = req.body ?? {};

  try {
    const report = await auditUrl(url);
    res.json({ success: true, report });
  } catch (err) {
    if (err instanceof AuditError) {
      return res.status(err.httpStatus).json({
        success: false,
        error: { code: err.code, message: err.message, ...err.details },
      });
    }

    console.error("Unexpected audit error:", err);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong while auditing that page. Please try again.",
      },
    });
  }
});

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "That endpoint doesn't exist." },
  });
});

app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Unexpected server error." },
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`URL audit API listening on port ${PORT}`);
  });
}

module.exports = app;
