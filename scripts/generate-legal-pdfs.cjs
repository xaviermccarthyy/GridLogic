const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");

const outDir = path.join(__dirname, "..", "public");

function writePdf(filename, title, sections) {
  const filePath = path.join(outDir, filename);
  const doc = new PDFDocument({ margin: 56, size: "LETTER" });
  doc.pipe(fs.createWriteStream(filePath));

  doc.font("Helvetica-Bold").fontSize(22).text(title);
  doc.moveDown(0.5);
  doc.font("Helvetica").fontSize(11).text("Effective Date: February 1, 2026");
  doc.moveDown();

  sections.forEach((section) => {
    doc.font("Helvetica-Bold").fontSize(14).text(section.heading);
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(11).text(section.body, { lineGap: 4 });
    doc.moveDown();
  });

  doc.end();
  return filePath;
}

const privacySections = [
  {
    heading: "Overview",
    body:
      "This Privacy Policy applies to GridLogic (the \"Service\"), a mission-ready UAS operations console. It explains how we collect, use, store, and protect data when you use the Service.",
  },
  {
    heading: "Data We Collect",
    body:
      "Account data (username, name, role); operational data you create (missions, logs, checklists, notes); optional location data if enabled; and device/technical data for diagnostics and error reporting.",
  },
  {
    heading: "How We Use Data",
    body:
      "Provide mission planning, logging, and compliance features; improve reliability and troubleshooting; and enable admin/owner auditing.",
  },
  {
    heading: "Storage",
    body:
      "Client profile data is stored locally in your browser storage. Server data is stored in server/data.json on the backend host.",
  },
  {
    heading: "Sharing",
    body:
      "We do not sell or rent your data. Data is only shared with administrators of your organization or as required by law.",
  },
  {
    heading: "Retention & Security",
    body:
      "Data is retained until deleted by the user or administrator. We implement reasonable security measures, but no system is fully secure.",
  },
  {
    heading: "Contact",
    body: "Questions: support@gridlogic.app.",
  },
];

const termsSections = [
  {
    heading: "Acceptance",
    body:
      "By using GridLogic (the \"Service\"), you agree to these Terms. If you do not agree, do not use the Service.",
  },
  {
    heading: "Use of the Service",
    body:
      "You are responsible for your account and compliance with applicable laws and FAA regulations. Do not misuse the Service or attempt unauthorized access.",
  },
  {
    heading: "Operational Responsibility",
    body:
      "GridLogic provides planning and logging tools only. You are solely responsible for flight safety, regulatory compliance, and mission decisions.",
  },
  {
    heading: "Availability & Liability",
    body:
      "The Service is provided \"as is\" without warranties. We are not liable for indirect or consequential damages to the maximum extent permitted by law.",
  },
  {
    heading: "Data & Backups",
    body:
      "You are responsible for backing up your data. Server data is stored in server/data.json.",
  },
  {
    heading: "Contact",
    body: "Questions: support@gridlogic.app.",
  },
];

fs.mkdirSync(outDir, { recursive: true });
writePdf("privacy.pdf", "GridLogic Privacy Policy", privacySections);
writePdf("terms.pdf", "GridLogic Terms of Service", termsSections);
console.log("Legal PDFs generated in public/.");
