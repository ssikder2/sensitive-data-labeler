// Audit log entries ("telemetry") that never contain raw sensitive values.

// Masks letters and digits but keeps separators, so the shape stays readable.
// Long values keep their last 4 letters/digits: "123-45-6789" -> "***-**-6789".
// Short values (under 8 letters/digits) are fully masked.
function maskValue(value) {
  const alphanumericCount = value.replace(/[^A-Za-z0-9]/g, "").length;
  const keepCount = alphanumericCount >= 8 ? 4 : 0;
  let kept = 0;
  let masked = "";
  for (let i = value.length - 1; i >= 0; i--) {
    const character = value[i];
    const isAlphanumeric = /[A-Za-z0-9]/.test(character);
    if (isAlphanumeric && kept < keepCount) {
      masked = character + masked;
      kept = kept + 1;
    } else if (isAlphanumeric) {
      masked = "*" + masked;
    } else {
      masked = character + masked;
    }
  }
  return masked;
}

// Builds one log entry. The justification text itself is not stored, only its
// length, because people sometimes paste sensitive details into free text.
function createAuditEntry(documentItem, scanResult, action, decision, justification) {
  const justificationText = (justification || "").trim();
  return {
    time: new Date().toLocaleTimeString(),
    document: documentItem.title,
    action: action.name,
    label: scanResult.label,
    outcome: decision.outcome,
    reason: decision.reason,
    justification: justificationText ? `given (${justificationText.length} chars, text not stored)` : "none",
    maskedFindings: scanResult.findings.map((finding) => `${finding.detectorName}: ${maskValue(finding.value)}`),
  };
}
