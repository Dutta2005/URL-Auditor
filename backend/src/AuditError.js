class AuditError extends Error {
  constructor(code, message, httpStatus = 400, details = {}) {
    super(message);
    this.name = "AuditError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

module.exports = { AuditError };
