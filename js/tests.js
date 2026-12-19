// Built-in tests that run in the page.
// positive  = sensitive data that must be found
// negative  = look-alikes that must NOT be flagged
// invariant = security rules that must always hold, checked against the
//             visitor's current (possibly edited) documents and policies.

function expectLabel(text, detectors, expected) {
  const actual = scanDocument(text, detectors).label;
  return { passed: actual === expected, detail: `expected ${expected}, got ${actual}` };
}

function buildTests(state) {
  const presets = structuredClone(PRESET_DETECTORS);

  return [
    {
      kind: "positive", name: "Finds a fake ID number in plain text",
      run: () => expectLabel("Employee ID: 123-45-6789", presets, "Highly Confidential"),
    },
    {
      kind: "positive", name: "Finds a card number that passes the checksum",
      run: () => expectLabel("Card: 4111 1111 1111 1111", presets, "Highly Confidential"),
    },
    {
      kind: "positive", name: "Finds a secret key in a config line",
      run: () => expectLabel("API_KEY=sk_live_FAKE1234567890abcd", presets, "Highly Confidential"),
    },
    {
      kind: "positive", name: "Two emails reach the minimum count -> Confidential",
      run: () => expectLabel("a.one@example.com and b.two@example.com", presets, "Confidential"),
    },
    {
      kind: "negative", name: "A fake ID inside a code sample is not flagged",
      run: () => expectLabel("Example:\n```\ncheck('123-45-6789')\n```", presets, "Public"),
    },
    {
      kind: "negative", name: "A card number that fails the checksum is not flagged",
      run: () => expectLabel("Card: 4111 1111 1111 1112", presets, "Public"),
    },
    {
      kind: "negative", name: "A date like 2024-01-15 is not mistaken for an ID",
      run: () => expectLabel("Released on 2024-01-15.", presets, "Public"),
    },
    {
      kind: "negative", name: "One email stays below the minimum count",
      run: () => expectLabel("Contact hello@example.org", presets, "Public"),
    },
    {
      kind: "negative", name: "A 3-character justification is not accepted",
      run: () => {
        const decision = decide("General", "external-share", structuredClone(PRESET_POLICIES), "ok!");
        return { passed: decision.outcome === "justify", detail: `outcome was ${decision.outcome}` };
      },
    },
    {
      kind: "invariant", name: "No Highly Confidential document can ever be shared externally",
      run: () => {
        // Try the visitor's policies and a tampered copy that allows everything.
        const tampered = structuredClone(state.policies);
        for (const policy of tampered) {
          for (const label of LABELS) policy.rules[label] = "allow";
        }
        let checked = 0;
        for (const policies of [state.policies, tampered]) {
          for (const justification of ["", "Customer asked for it urgently"]) {
            const decision = decide("Highly Confidential", "external-share", policies, justification);
            checked = checked + 1;
            if (decision.outcome !== "block") {
              return { passed: false, detail: `allowed with: ${decision.reason}` };
            }
          }
        }
        return { passed: true, detail: `${checked} attempts, all blocked (including a tampered policy)` };
      },
    },
    {
      kind: "invariant", name: "The audit log never contains a raw matched value",
      run: () => {
        let entries = 0;
        for (const doc of state.documents) {
          const result = scanDocument(doc.text, state.detectors);
          for (const action of ACTIONS) {
            const decision = decide(result.label, action.id, state.policies, "");
            const entryText = JSON.stringify(createAuditEntry(doc, result, action, decision, ""));
            entries = entries + 1;
            for (const finding of result.findings) {
              if (entryText.includes(finding.value)) {
                return { passed: false, detail: `raw value leaked in ${doc.title}` };
              }
            }
          }
        }
        return { passed: true, detail: `${entries} entries checked` };
      },
    },
    {
      kind: "invariant", name: "Joining two documents never lowers the label",
      run: () => {
        let pairs = 0;
        for (const first of state.documents) {
          for (const second of state.documents) {
            const firstRank = labelRank(scanDocument(first.text, state.detectors).label);
            const secondRank = labelRank(scanDocument(second.text, state.detectors).label);
            const joinedRank = labelRank(scanDocument(first.text + "\n" + second.text, state.detectors).label);
            pairs = pairs + 1;
            if (joinedRank < Math.max(firstRank, secondRank)) {
              return { passed: false, detail: `${first.title} + ${second.title} got a lower label` };
            }
          }
        }
        return { passed: true, detail: `${pairs} pairs checked` };
      },
    },
    {
      kind: "invariant", name: "An action with no policy is blocked (deny by default)",
      run: () => {
        const decision = decide("Public", "print-to-cloud", state.policies, "");
        return { passed: decision.outcome === "block", detail: `outcome was ${decision.outcome}` };
      },
    },
  ];
}

// Runs every test. A test that throws counts as a failure.
function runAllTests(state) {
  return buildTests(state).map((test) => {
    try {
      return { kind: test.kind, name: test.name, ...test.run() };
    } catch (error) {
      return { kind: test.kind, name: test.name, passed: false, detail: `error: ${error.message}` };
    }
  });
}
