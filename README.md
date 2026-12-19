# Label Lens

A small browser playground that scans sample documents for sensitive data (ID numbers,
card numbers, emails, secret keys), gives each document a sensitivity label, and then
checks whether sharing actions on that document are allowed, blocked or need a
justification.

**Live:** https://ssikder2.github.io/sensitive-data-labeler/

*Inspired by problems in data protection and information governance. This is an
independent learning project and is not affiliated with any company. All data is made up.*

## What you can do

- **Discover & classify:** pick one of 10 sample documents, edit its text, and watch
  findings get highlighted and the label change as you type.
- **Protect:** see right away whether *Share externally*, *Email outside the org* and
  *Download to personal device* are allowed for the current document. Request an action
  to add it to an **audit log** that masks every matched value (`***-**-6789`).
- **Edit detectors:** turn detectors on and off, change their patterns, labels and
  minimum counts. Broken patterns show an error instead of crashing.
- **Edit policies:** change what each policy does for each label.
- **Run tests:** 13 positive, negative and invariant tests run in the page.

## How it works

```
 document text
      │
      ▼
 ┌──────────────┐  each enabled detector finds matches
 │  detectors   │  (regex or keyword list), then drops:
 │              │   - matches inside ``` code blocks (if the detector skips code)
 │              │   - card numbers that fail the Luhn checksum
 └──────┬───────┘
        ▼
 ┌──────────────┐  a detector counts only if matches >= its min count;
 │    label     │  the most sensitive counting detector wins; none -> Public
 └──────┬───────┘
        ▼
 ┌──────────────┐  1. guardrails (cannot be edited)
 │   decide()   │  2. the policy for the action: allow / justify / block
 │              │  3. anything unknown -> block (deny by default)
 └──────┬───────┘
        ▼
 ┌──────────────┐  values masked, justification text not stored
 │  audit log   │
 └──────────────┘
```

Labels, from least to most sensitive: **Public → General → Confidential → Highly Confidential**.

### Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `styles.css` | Styling, including phone layout |
| `js/data.js` | Sample documents, 6 preset detectors, 3 preset policies |
| `js/detectors.js` | Scanning, code-block skipping, Luhn checksum, labeling rule |
| `js/policy.js` | Guardrails and the `decide()` policy engine |
| `js/audit.js` | Value masking and audit log entries |
| `js/tests.js` | In-page test suite |
| `js/app.js` | UI wiring only; no business logic |

### Tests

- **Positive:** a fake ID, a valid card number, a secret key and two emails are found.
- **Negative:** an ID inside a code sample, a card that fails the checksum, a date like
  `2024-01-15`, a single email below the minimum count, and a too-short justification
  are all rejected.
- **Invariants** (run against your current edits): no Highly Confidential document can
  be shared externally, even with a policy tampered to allow everything; no audit entry
  contains a raw matched value; joining two documents never lowers the label; an action
  with no policy is blocked.

Try breaking things: set the external sharing policy to `allow` for Highly Confidential
(the guardrail still blocks it), or lower a detector's minimum count and re-run the tests.

## How to run

Open `index.html` in a browser. No build step, no install, no network requests.

To serve it locally instead: `python3 -m http.server` and visit `http://localhost:8000`.

## Design decisions and tradeoffs

- **Plain scripts instead of ES modules.** Browsers block module imports from `file://`,
  so classic `<script>` tags (loaded in order) keep "just open index.html" working. The
  cost is that the files share one global scope, so names are kept distinct.
- **Highest label wins, with a minimum count.** Easy to explain and to test. One stray
  email in a blog post should not make it Confidential; one ID number should.
- **Context matters.** Code blocks are skipped by most detectors (fewer false positives
  in docs and wikis), but the secret-key detector still scans them, since leaked keys
  often live in code.
- **Guardrails over configuration.** The most important rule is hard-coded so a bad policy
  edit cannot open a hole. Unknown actions and rules are denied by default.
- **Telemetry is private by design.** The audit log stores masked values and only the
  length of a justification, because people paste sensitive details into free text.
- **Regex limits.** Detectors run user-edited regular expressions on the main thread; a
  pathological pattern could slow the page. Fine for a demo, not for production.

## What I'd do next

- Add confidence levels (e.g. a nearby keyword like "SSN" raises confidence).
- Let visitors add their own detectors and documents, and save them in `localStorage`.
- Run scans in a Web Worker with a timeout to guard against slow patterns.
- Support label downgrades with a required justification, recorded in the audit log.
- Export the audit log as JSON.

## Built with Claude Code

This project was built with [Claude Code](https://claude.com/claude-code) (AI-assisted)
by Shams Sikder, who reviewed the code and can walk through every file.
