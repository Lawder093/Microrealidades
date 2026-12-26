/** PDF A3 local con imagen JPEG completa; sin servicio de impresión remoto. */
export function pdfFromJpeg(
  jpeg: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  if (!width || !height || jpeg[0] !== 255 || jpeg[1] !== 216)
    throw Error("La imagen PDF no es válida.");
  const landscape = width >= height,
    pw = landscape ? 1190.55 : 841.89,
    ph = landscape ? 841.89 : 1190.55,
    scale = Math.min((pw - 40) / width, (ph - 40) / height),
    dw = width * scale,
    dh = height * scale,
    x = (pw - dw) / 2,
    y = (ph - dh) / 2;
  const enc = new TextEncoder(),
    chunks: Uint8Array[] = [],
    offsets = [0];
  let size = 0;
  const push = (v: string | Uint8Array) => {
    const b = typeof v === "string" ? enc.encode(v) : v;
    chunks.push(b);
    size += b.length;
  };
  const object = (id: number, data: string | Uint8Array) => {
    offsets[id] = size;
    push(id + " 0 obj\n");
    push(data);
    push("\nendobj\n");
  };
  push("%PDF-1.4\n% Genograma local\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Image1 4 0 R >> >> /Contents 5 0 R >>`,
  );
  offsets[4] = size;
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  push(jpeg);
  push("\nendstream\nendobj\n");
  const content = `q\n${dw.toFixed(3)} 0 0 ${dh.toFixed(3)} ${x.toFixed(3)} ${y.toFixed(3)} cm\n/Image1 Do\nQ\n`;
  object(
    5,
    `<< /Length ${enc.encode(content).length} >>\nstream\n${content}endstream`,
  );
  const start = size;
  push("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++)
    push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const result = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    result.set(chunk, at);
    at += chunk.length;
  }
  return result;
}
