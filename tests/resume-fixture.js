// Minimal one-page PDF for repeatable intake tests. The résumé is synthetic.
export function resumePdf(lines) {
  const stream = [
    "BT",
    "/F1 12 Tf",
    "40 750 Td",
    "18 TL",
    ...lines.map(
      (line, i) =>
        (i ? "T* " : "") + "(" + line.replace(/[()\\]/g, "\\$&") + ") Tj",
    ),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(output.length);
    output += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  const start = output.length;
  output +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((o) => String(o).padStart(10, "0") + " 00000 n \n")
      .join("");
  return Buffer.from(
    output +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF",
    "ascii",
  );
}
