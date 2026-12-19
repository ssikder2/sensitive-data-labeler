// Protect: decide whether an action on a labeled document is allowed.
//
// Order of checks (first one that applies wins):
//   1. Guardrails - fixed rules that no policy edit can override.
//   2. The policy for the action - "allow", "justify" or "block" per label.
//   3. Anything unknown (no policy, unknown rule) is blocked: deny by default.

const MIN_JUSTIFICATION_LENGTH = 10;

const GUARDRAILS = [
  {
    action: "external-share", label: "Highly Confidential",
    reason: "Guardrail: Highly Confidential files can never be shared externally",
  },
];

// Returns { outcome: "allow" | "justify" | "block", reason }.
function decide(label, actionId, policies, justification) {
  for (const guardrail of GUARDRAILS) {
    if (guardrail.action === actionId && guardrail.label === label) {
      return { outcome: "block", reason: guardrail.reason };
    }
  }

  const policy = policies.find((item) => item.action === actionId);
  if (!policy) {
    return { outcome: "block", reason: "No policy covers this action (deny by default)" };
  }

  const rule = policy.rules[label];
  if (rule === "allow") {
    return { outcome: "allow", reason: `${policy.name} allows ${label}` };
  }
  if (rule === "justify") {
    const text = (justification || "").trim();
    if (text.length >= MIN_JUSTIFICATION_LENGTH) {
      return { outcome: "allow", reason: `${policy.name} allows ${label} with a justification` };
    }
    return {
      outcome: "justify",
      reason: `${policy.name} needs a business justification (${MIN_JUSTIFICATION_LENGTH}+ characters)`,
    };
  }
  if (rule === "block") {
    return { outcome: "block", reason: `${policy.name} blocks ${label}` };
  }
  return { outcome: "block", reason: "Unknown rule (deny by default)" };
}
