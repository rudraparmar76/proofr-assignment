import test from "node:test";
import assert from "node:assert/strict";
import { extractFacts, readPdf } from "../src/server/intake.js";
import { resumePdf } from "./resume-fixture.js";

function positionedPdf(items) {
  const stream = items
    .map(
      ({ x, y, text }) =>
        `BT /F1 11 Tf 1 0 0 1 ${x} ${y} Tm (${text.replace(/[()\\]/g, "\\$&")}) Tj ET`,
    )
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(output.length);
    output += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const start = output.length;
  output +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((o) => String(o).padStart(10, "0") + " 00000 n \n")
      .join("");
  return Buffer.from(
    output + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`,
    "ascii",
  );
}

test("readPdf reconstructs positioned lines, right-aligned dates, and wrapped bullets", async () => {
  const pdf = positionedPdf([
    { x: 240, y: 760, text: "Aarav Shah" },
    { x: 140, y: 744, text: "Mumbai, India | aarav@example.com" },
    { x: 40, y: 716, text: "Education" },
    { x: 40, y: 700, text: "Example Institute of Technology" },
    { x: 480, y: 700, text: "2025-2028" },
    { x: 40, y: 676, text: "Experience" },
    { x: 40, y: 660, text: "Acme Labs" },
    { x: 470, y: 660, text: "May 2024 - Jun 2024" },
    {
      x: 40,
      y: 644,
      text: "- Integrated REST APIs into the portal and connected",
    },
    { x: 48, y: 630, text: "frontend components with backend services." },
    { x: 40, y: 604, text: "Projects" },
    { x: 40, y: 588, text: "ClassConnect: Adaptive Learning Platform" },
    { x: 460, y: 588, text: "Link" },
    { x: 500, y: 588, text: "2026" },
    { x: 40, y: 574, text: "Tools Used: Flutter, React, TypeScript, Vite" },
    { x: 40, y: 560, text: "- Developed a cross-platform learning portal for" },
    { x: 48, y: 546, text: "real-time project tracking." },
    { x: 40, y: 520, text: "Achievements" },
    { x: 40, y: 506, text: "- Hackathon Winner" },
  ]);

  const facts = await readPdf(pdf.toString("base64"));
  assert.equal(facts.name, "Aarav Shah");
  assert.match(facts.education, /Example Institute of Technology 2025-2028/);
  assert.match(
    facts.employers,
    /Integrated REST APIs into the portal and connected frontend components with backend services\./,
  );
  assert.equal(facts.projects.length, 1);
  assert.equal(
    facts.projects[0].name,
    "ClassConnect: Adaptive Learning Platform",
  );
  assert.match(
    facts.projects[0].contribution,
    /Developed a cross-platform learning portal for real-time project tracking\./,
  );
  assert.match(
    facts.projects[0].contribution,
    /Tools Used: Flutter, React, TypeScript, Vite/,
  );
});

test("readPdf reports image-only or empty PDFs clearly", async () => {
  const emptyPdf = resumePdf(["   "]);
  await assert.rejects(
    () => readPdf(emptyPdf.toString("base64")),
    /No readable text was found/,
  );
});

test("extractFacts skips leading contact lines and strips trailing date ranges on project titles", () => {
  const facts = extractFacts(
    [
      "candidate@example.com | +91 99999 00000 | github.com/riyaverma",
      "Riya Verma",
      "Projects",
      "HealthHub: Healthcare Management System | GitHub | Jan 2025 - Mar 2025",
      "Tools Used: FastAPI, TensorFlow",
      "- Engineered AI healthcare workflows.",
    ].join("\n"),
  );

  assert.equal(facts.name, "Riya Verma");
  assert.equal(facts.portfolio_url, "https://github.com/riyaverma");
  assert.equal(facts.projects.length, 1);
  assert.equal(
    facts.projects[0].name,
    "HealthHub: Healthcare Management System",
  );
  assert.match(
    facts.projects[0].contribution,
    /Tools Used: FastAPI, TensorFlow/,
  );
});
