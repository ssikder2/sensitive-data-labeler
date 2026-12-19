// Discover and classify: run detectors over a document and pick a label.
//
// Labeling rule:
//   1. Each enabled detector finds its matches.
//   2. A detector "counts" only if it found at least `minCount` matches.
//   3. The document gets the most sensitive label among counting detectors.
//   4. No counting detectors means the document is "Public".

// Position of a label in LABELS. Higher number = more sensitive.
function labelRank(label) {
  return LABELS.indexOf(label);
}

// Returns an error message for a broken detector, or "" if it is fine.
function validateDetector(detector) {
  if (!(detector.minCount >= 1)) return "Min count must be 1 or more";
  if (detector.pattern.trim() === "") return "Pattern is empty";
  if (detector.type === "pattern") {
    try {
      new RegExp(detector.pattern, "g");
    } catch (error) {
      return "Invalid pattern";
    }
  }
  return "";
}

// Finds the start/end of every ``` fenced code block.
function findCodeBlocks(text) {
  const ranges = [];
  for (const match of text.matchAll(/```[\s\S]*?```/g)) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

function isInsideRanges(position, ranges) {
  return ranges.some((range) => position >= range.start && position < range.end);
}

function findPatternMatches(detector, text) {
  const matches = [];
  const regex = new RegExp(detector.pattern, "g");
  for (const match of text.matchAll(regex)) {
    if (match[0] === "") continue; // ignore empty matches
    matches.push({ start: match.index, end: match.index + match[0].length, value: match[0] });
  }
  return matches;
}

// Case-insensitive search for each keyword in a comma-separated list.
function findKeywordMatches(detector, text) {
  const matches = [];
  const lowerText = text.toLowerCase();
  const keywords = detector.pattern.split(",").map((word) => word.trim().toLowerCase());
  for (const keyword of keywords) {
    if (keyword === "") continue;
    let index = lowerText.indexOf(keyword);
    while (index !== -1) {
      matches.push({ start: index, end: index + keyword.length, value: text.slice(index, index + keyword.length) });
      index = lowerText.indexOf(keyword, index + keyword.length);
    }
  }
  return matches;
}

// Luhn checksum used by real card numbers. Walking from the right, every
// second digit is doubled (subtract 9 if that gives more than 9), then all
// digits are added up. Valid numbers have a total that ends in 0.
function passesChecksum(value) {
  const digits = value.replace(/\D/g, "");
  let total = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit = digit * 2;
      if (digit > 9) digit = digit - 9;
    }
    total = total + digit;
  }
  return total % 10 === 0;
}

// Keeps findings in reading order and drops any that overlap an earlier one,
// so the highlighted preview never nests or repeats text.
function removeOverlaps(findings) {
  const sorted = [...findings].sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  let lastEnd = 0;
  for (const finding of sorted) {
    if (finding.start >= lastEnd) {
      kept.push(finding);
      lastEnd = finding.end;
    }
  }
  return kept;
}

// Scans one document. Returns the label, the findings to highlight and a
// per-detector summary that explains the label.
function scanDocument(text, detectors) {
  const codeBlocks = findCodeBlocks(text);
  const allFindings = [];
  const summary = [];

  for (const detector of detectors) {
    if (!detector.enabled || validateDetector(detector) !== "") continue;

    let matches = detector.type === "keywords"
      ? findKeywordMatches(detector, text)
      : findPatternMatches(detector, text);
    if (detector.skipCodeBlocks) {
      matches = matches.filter((match) => !isInsideRanges(match.start, codeBlocks));
    }
    if (detector.checksum) {
      matches = matches.filter((match) => passesChecksum(match.value));
    }
    if (matches.length === 0) continue;

    const counted = matches.length >= detector.minCount;
    summary.push({
      detectorId: detector.id, detectorName: detector.name, label: detector.label,
      count: matches.length, minCount: detector.minCount, counted,
    });
    for (const match of matches) {
      allFindings.push({ ...match, detectorName: detector.name, label: detector.label, counted });
    }
  }

  let label = "Public";
  for (const item of summary) {
    if (item.counted && labelRank(item.label) > labelRank(label)) label = item.label;
  }
  return { label, findings: removeOverlaps(allFindings), summary };
}
