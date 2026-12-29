/** PDF de documentos operativos. No modifica el generador de reportes psicométricos. */
const accents: Record<string, number> = {
  á: 225,
  é: 233,
  í: 237,
  ó: 243,
  ú: 250,
  ü: 252,
  ñ: 241,
  Á: 193,
  É: 201,
  Í: 205,
  Ó: 211,
  Ú: 218,
  Ñ: 209,
  "¿": 191,
  "¡": 161,
  "·": 183,
  "—": 151,
  "–": 150,
};
function hex(text: string) {
  return Array.from(text, (c) =>
    (accents[c] ?? (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))
      .toString(16)
      .padStart(2, "0"),
  ).join("");
}
export function agencyPdf(title: string, lines: string[]): Uint8Array {
  const wrap = (s: string) => {
    const out: string[] = [];
    for (const paragraph of s.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        if (line.length + word.length > 88 && line) {
          out.push(line);
          line = "";
        }
        for (let i = 0; i < word.length; i += 88) {
          if (i) {
            out.push(line);
            line = "";
          }
          line += (line ? " " : "") + word.slice(i, i + 88);
        }
      }
      out.push(line);
    }
    return out;
  };
  const content = lines.flatMap(wrap),
    pages: string[][] = [];
  for (let i = 0; i < content.length || !i; i += 47)
    pages.push(content.slice(i, i + 47));
  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] >>`;
  objects[3] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  pages.forEach((page, i) => {
    const n = 4 + i * 2;
    let stream = `BT /F1 17 Tf 0.145 0.455 0.612 rg 48 790 Td <${hex("MicroTalento")}> Tj 0.063 0.067 0.078 rg /F1 12 Tf 0 -26 Td <${hex(title)}> Tj /F1 10 Tf 0 -27 Td `;
    for (const line of page) stream += `<${hex(line)}> Tj 0 -14 Td `;
    stream += `ET BT /F1 8 Tf 48 28 Td <${hex(`Información confidencial · ${i + 1}/${pages.length}`)}> Tj ET`;
    objects[n] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${n + 1} 0 R >>`;
    objects[n + 1] =
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const start = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++)
    pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
export function downloadAgencyFile(
  name: string,
  data: BlobPart | Uint8Array,
  type: string,
) {
  const url = URL.createObjectURL(
    new Blob(
      [data instanceof Uint8Array ? new Uint8Array(data).buffer : data],
      { type },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
