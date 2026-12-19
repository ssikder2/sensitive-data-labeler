// Sample data: made-up documents, preset detectors and preset sharing policies.
// Every name, ID, card number, email and key in this file is fake.

// Labels from least to most sensitive. The position in this list is the "rank".
const LABELS = ["Public", "General", "Confidential", "Highly Confidential"];

// Things a user can try to do with a document.
const ACTIONS = [
  { id: "external-share", name: "Share externally" },
  { id: "email-outside", name: "Email outside the org" },
  { id: "download", name: "Download to personal device" },
];

// Detectors. "pattern" detectors use a regular expression, "keywords" detectors
// use a comma-separated list of words. A detector only affects the label once it
// has at least `minCount` matches in a document.
const PRESET_DETECTORS = [
  {
    id: "national-id", name: "National ID number", type: "pattern",
    pattern: "\\b\\d{3}-\\d{2}-\\d{4}\\b",
    label: "Highly Confidential", minCount: 1, skipCodeBlocks: true, checksum: false, enabled: true,
  },
  {
    id: "card-number", name: "Payment card number", type: "pattern",
    pattern: "\\b(?:\\d{4}[ -]?){3}\\d{4}\\b",
    label: "Highly Confidential", minCount: 1, skipCodeBlocks: true, checksum: true, enabled: true,
  },
  {
    id: "secret-key", name: "Secret API key", type: "pattern",
    pattern: "\\b(?:sk_live_|AKIA)[A-Za-z0-9]{12,}\\b",
    label: "Highly Confidential", minCount: 1, skipCodeBlocks: false, checksum: false, enabled: true,
  },
  {
    id: "email", name: "Email address", type: "pattern",
    pattern: "\\b[\\w.+-]+@[\\w-]+\\.[\\w.]+\\b",
    label: "Confidential", minCount: 2, skipCodeBlocks: true, checksum: false, enabled: true,
  },
  {
    id: "phone", name: "Phone number", type: "pattern",
    pattern: "\\(?\\b\\d{3}\\)?[ .-]\\d{3}[ .-]\\d{4}\\b",
    label: "General", minCount: 2, skipCodeBlocks: true, checksum: false, enabled: true,
  },
  {
    id: "internal-words", name: "Internal-only keywords", type: "keywords",
    pattern: "internal only, do not distribute, salary",
    label: "Confidential", minCount: 1, skipCodeBlocks: true, checksum: false, enabled: true,
  },
];

// One policy per action. Each label maps to "allow", "justify" or "block".
const PRESET_POLICIES = [
  {
    id: "external-sharing", name: "External sharing policy", action: "external-share",
    rules: { "Public": "allow", "General": "justify", "Confidential": "block", "Highly Confidential": "block" },
  },
  {
    id: "outbound-email", name: "Outbound email policy", action: "email-outside",
    rules: { "Public": "allow", "General": "allow", "Confidential": "justify", "Highly Confidential": "block" },
  },
  {
    id: "device-download", name: "Personal device download policy", action: "download",
    rules: { "Public": "allow", "General": "allow", "Confidential": "allow", "Highly Confidential": "justify" },
  },
];

const PRESET_DOCUMENTS = [
  {
    id: "hr-onboarding", title: "hr-onboarding-form.txt",
    text: `New hire onboarding form - HR
Name: Jordan Avery
Employee ID: 123-45-6789
Emergency contact ID: 987-65-4321
Starting salary: 98,000
Please return this form to HR within 5 days.`,
  },
  {
    id: "sales-export", title: "q3-sales-export.csv",
    text: `customer,card,expiry,amount
Ana Ruiz,4111 1111 1111 1111,2028-04,120.00
Ben Okafor,5500-0000-0000-0004,2027-11,89.50
Chen Wu,(card on file),,45.00`,
  },
  {
    id: "billing-config", title: "billing-service.env",
    text: `# billing service settings
PORT=8080
LOG_LEVEL=info
PAYMENTS_KEY=sk_live_FAKE0000demo0000key
CLOUD_ACCESS_KEY=AKIAFAKEEXAMPLE1234`,
  },
  {
    id: "blog-draft", title: "blog-draft.md",
    text: `# Five tips for cleaner spreadsheets
1. Name your columns clearly.
2. Keep one fact per cell.
3. Use dates like 2024-01-15 consistently.
Questions? Write to hello@example.org`,
  },
  {
    id: "support-chat", title: "support-chat-transcript.txt",
    text: `Agent: Hi! Can you confirm your email?
Customer: Sure, it's maria.lopez@example.com
Customer: My old one was mlopez77@example.net
Agent: Thanks. I copied billing@example.com on the ticket.`,
  },
  {
    id: "engineering-wiki", title: "engineering-wiki.md",
    text: `# Validating employee IDs
Use the helper below. Never paste real IDs into the wiki.
\`\`\`
isValidId("123-45-6789") // returns true
\`\`\`
Questions: call the platform desk at (555) 010-2233.`,
  },
  {
    id: "board-notes", title: "board-meeting-notes.txt",
    text: `Board meeting notes - INTERNAL ONLY
Topics: hiring plan, office move, budget review.
Do not distribute outside the leadership team.`,
  },
  {
    id: "vendor-contacts", title: "vendor-contacts.csv",
    text: `vendor,phone
Acme Packaging,(555) 010-4455
Northwind Freight,555.010.7788`,
  },
  {
    id: "press-release", title: "press-release.txt",
    text: `FOR IMMEDIATE RELEASE
Our team is opening a new office downtown this spring.
We are hiring engineers, designers and support staff.`,
  },
  {
    id: "refund-ticket", title: "refund-ticket.txt",
    text: `Refund request
Customer typed card 4111 1111 1111 1112 (one digit off, fails checksum).
Reply to: sam.k@example.com`,
  },
];
