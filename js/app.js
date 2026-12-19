// UI wiring: keeps the page in sync with the state below.
// All logic lives in detectors.js, policy.js, audit.js and tests.js.

const OUTCOME_TEXT = { allow: "Allowed", justify: "Needs justification", block: "Blocked" };

const state = {
  documents: [],
  detectors: [],
  policies: [],
  selectedId: "",
  auditLog: [],
};

function byId(id) {
  return document.getElementById(id);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function labelClass(label) {
  return "label-" + labelRank(label);
}

function labelBadge(label) {
  return `<span class="badge ${labelClass(label)}">${escapeHtml(label)}</span>`;
}

function selectedDocument() {
  return state.documents.find((doc) => doc.id === state.selectedId);
}

// ---------- Documents ----------

function renderDocumentList(results) {
  const list = byId("doc-list");
  list.innerHTML = "";
  state.documents.forEach((doc, index) => {
    const button = document.createElement("button");
    button.className = "doc-item" + (doc.id === state.selectedId ? " selected" : "");
    button.innerHTML = `<span class="doc-title">${escapeHtml(doc.title)}</span>${labelBadge(results[index].label)}`;
    button.addEventListener("click", () => {
      state.selectedId = doc.id;
      byId("doc-editor").value = doc.text;
      refresh();
    });
    list.appendChild(button);
  });
}

// Rebuilds the text with <mark> around each finding.
function renderPreview(doc, result) {
  let html = "";
  let position = 0;
  for (const finding of result.findings) {
    const markClass = finding.counted ? labelClass(finding.label) : "below-min";
    html += escapeHtml(doc.text.slice(position, finding.start));
    html += `<mark class="${markClass}" title="${escapeHtml(finding.detectorName)}">${escapeHtml(finding.value)}</mark>`;
    position = finding.end;
  }
  html += escapeHtml(doc.text.slice(position));
  byId("doc-preview").innerHTML = html;
  byId("current-label").innerHTML = labelBadge(result.label);
}

function renderReasons(result) {
  const table = byId("reasons");
  if (result.summary.length === 0) {
    table.innerHTML = `<tr><td>No detector matched, so the label is Public.</td></tr>`;
    return;
  }
  const rows = result.summary.map((item) => `
    <tr class="${item.counted ? "" : "muted"}">
      <td>${escapeHtml(item.detectorName)}</td>
      <td>${item.count} found / min ${item.minCount}</td>
      <td>${item.counted ? labelBadge(item.label) : "below minimum, ignored"}</td>
    </tr>`);
  table.innerHTML = `<thead><tr><th>Detector</th><th>Matches</th><th>Effect</th></tr></thead><tbody>${rows.join("")}</tbody>`;
}

// ---------- Policy simulator and audit log ----------

function renderDecisions(doc, result) {
  const justification = byId("justification").value;
  byId("decision-doc").innerHTML = `${escapeHtml(doc.title)} is ${labelBadge(result.label)}`;
  byId("decision-chips").innerHTML = ACTIONS.map((action) => {
    const decision = decide(result.label, action.id, state.policies, justification);
    return `<div class="chip outcome-${decision.outcome}" title="${escapeHtml(decision.reason)}">
      <strong>${escapeHtml(action.name)}</strong><span>${OUTCOME_TEXT[decision.outcome]}</span></div>`;
  }).join("");
}

function requestAction() {
  const doc = selectedDocument();
  const result = scanDocument(doc.text, state.detectors);
  const action = ACTIONS.find((item) => item.id === byId("action-select").value);
  const justification = byId("justification").value;
  const decision = decide(result.label, action.id, state.policies, justification);

  state.auditLog.unshift(createAuditEntry(doc, result, action, decision, justification));
  byId("request-result").className = "result outcome-" + decision.outcome;
  byId("request-result").textContent = `${OUTCOME_TEXT[decision.outcome]}: ${decision.reason}`;
  renderAuditLog();
}

function renderAuditLog() {
  const list = byId("audit-log");
  if (state.auditLog.length === 0) {
    list.innerHTML = `<li class="empty">No requests yet. Pick an action and press "Request action".</li>`;
    return;
  }
  list.innerHTML = state.auditLog.map((entry) => `
    <li>
      <div><span class="time">${escapeHtml(entry.time)}</span>
        <span class="outcome-text outcome-${entry.outcome}">${OUTCOME_TEXT[entry.outcome]}</span>
        ${escapeHtml(entry.action)} - ${escapeHtml(entry.document)} (${escapeHtml(entry.label)})</div>
      <div class="small">${escapeHtml(entry.reason)}. Justification: ${escapeHtml(entry.justification)}</div>
      <div class="mono small">${escapeHtml(entry.maskedFindings.join(" | ") || "no findings")}</div>
    </li>`).join("");
}

// ---------- Detector and policy editors ----------

function labelSelectHtml(selected) {
  const options = LABELS.map((label) =>
    `<option ${label === selected ? "selected" : ""}>${escapeHtml(label)}</option>`);
  return `<select data-field="label" aria-label="Label">${options.join("")}</select>`;
}

function buildDetectorTable() {
  const table = byId("detector-table");
  table.innerHTML = `<thead><tr><th>On</th><th>Detector</th><th>Pattern or keywords</th>
    <th>Label</th><th>Min count</th><th>Status</th></tr></thead>`;
  const body = document.createElement("tbody");
  for (const detector of state.detectors) {
    const notes = [detector.type];
    if (detector.checksum) notes.push("checksum");
    if (detector.skipCodeBlocks) notes.push("skips code blocks");
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><input type="checkbox" data-field="enabled" ${detector.enabled ? "checked" : ""}
        aria-label="Enable ${escapeHtml(detector.name)}"></td>
      <td>${escapeHtml(detector.name)}<div class="small">${notes.join(", ")}</div></td>
      <td><input type="text" class="mono" data-field="pattern" value="${escapeHtml(detector.pattern)}"
        aria-label="Pattern" spellcheck="false"></td>
      <td>${labelSelectHtml(detector.label)}</td>
      <td><input type="number" min="1" data-field="minCount" value="${detector.minCount}" aria-label="Min count"></td>
      <td class="status" id="status-${detector.id}"></td>`;
    row.addEventListener("input", (event) => {
      const field = event.target.dataset.field;
      if (field === "enabled") detector.enabled = event.target.checked;
      else if (field === "minCount") detector.minCount = Number(event.target.value);
      else detector[field] = event.target.value;
      refresh();
    });
    body.appendChild(row);
  }
  table.appendChild(body);
}

// Shows "Invalid pattern" errors or how many documents a detector labels.
function renderDetectorStatus(results) {
  for (const detector of state.detectors) {
    const cell = byId("status-" + detector.id);
    const error = validateDetector(detector);
    const docCount = results.filter((result) =>
      result.summary.some((item) => item.detectorId === detector.id && item.counted)).length;
    cell.className = "status" + (error ? " error" : "");
    cell.textContent = error || (detector.enabled ? `labels ${docCount} doc(s)` : "off");
  }
}

function buildPolicyTable() {
  const table = byId("policy-table");
  const header = LABELS.map((label) => `<th>${labelBadge(label)}</th>`).join("");
  table.innerHTML = `<thead><tr><th>Policy</th>${header}</tr></thead>`;
  const body = document.createElement("tbody");
  for (const policy of state.policies) {
    const action = ACTIONS.find((item) => item.id === policy.action);
    const row = document.createElement("tr");
    const cells = LABELS.map((label) => {
      const options = ["allow", "justify", "block"].map((rule) =>
        `<option value="${rule}" ${policy.rules[label] === rule ? "selected" : ""}>${rule}</option>`);
      const locked = GUARDRAILS.some((g) => g.action === policy.action && g.label === label);
      return `<td><select data-label="${escapeHtml(label)}" aria-label="${escapeHtml(policy.name)} for ${escapeHtml(label)}">
        ${options.join("")}</select>${locked ? `<div class="small">guardrail: always blocked</div>` : ""}</td>`;
    });
    row.innerHTML = `<td>${escapeHtml(policy.name)}<div class="small">${escapeHtml(action.name)}</div></td>${cells.join("")}`;
    row.addEventListener("input", (event) => {
      policy.rules[event.target.dataset.label] = event.target.value;
      refresh();
    });
    body.appendChild(row);
  }
  table.appendChild(body);
}

// ---------- Tests ----------

function renderTests() {
  const results = runAllTests(state);
  const passedCount = results.filter((result) => result.passed).length;
  byId("test-summary").textContent = `${passedCount} of ${results.length} tests passed.`;
  byId("test-summary").className = passedCount === results.length ? "outcome-allow" : "outcome-block";
  byId("test-results").innerHTML = results.map((result) => `
    <li class="${result.passed ? "pass" : "fail"}">
      <span class="test-mark">${result.passed ? "PASS" : "FAIL"}</span>
      <span class="kind">${result.kind}</span>
      <span>${escapeHtml(result.name)}<div class="small">${escapeHtml(result.detail)}</div></span>
    </li>`).join("");
}

// ---------- Startup ----------

// Re-scans every document and redraws everything that depends on the result.
function refresh() {
  const results = state.documents.map((doc) => scanDocument(doc.text, state.detectors));
  const doc = selectedDocument();
  const result = results[state.documents.indexOf(doc)];
  renderDocumentList(results);
  renderPreview(doc, result);
  renderReasons(result);
  renderDecisions(doc, result);
  renderDetectorStatus(results);
}

function resetState() {
  state.documents = structuredClone(PRESET_DOCUMENTS);
  state.detectors = structuredClone(PRESET_DETECTORS);
  state.policies = structuredClone(PRESET_POLICIES);
  state.selectedId = state.documents[0].id;
  state.auditLog = [];
  byId("doc-editor").value = selectedDocument().text;
  byId("justification").value = "";
  byId("request-result").textContent = "";
  buildDetectorTable();
  buildPolicyTable();
  renderAuditLog();
  refresh();
}

function start() {
  byId("action-select").innerHTML = ACTIONS.map((action) =>
    `<option value="${action.id}">${escapeHtml(action.name)}</option>`).join("");
  byId("doc-editor").addEventListener("input", (event) => {
    selectedDocument().text = event.target.value;
    refresh();
  });
  byId("justification").addEventListener("input", refresh);
  byId("request-button").addEventListener("click", requestAction);
  byId("run-tests").addEventListener("click", renderTests);
  byId("reset-button").addEventListener("click", resetState);
  resetState();
}

start();
