import { exportScene, PAPER, type Scene } from "./drawing";
import { genogramSchema, LIMITS, type Genogram } from "./model";
import { pdfFromJpeg } from "./pdf";
export type ExportOptions = { advanced: boolean; notes: boolean };
export const escapeXml = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
const attribute = (key: string) =>
  key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
export function sceneSvg(
  scene: Scene,
  width = scene.box.width,
  height = scene.box.height,
) {
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${scene.box.x} ${scene.box.y} ${scene.box.width} ${scene.box.height}" role="img" aria-label="Genograma con leyenda"><title>Genograma · Microrealidades</title>${scene.primitives
    .map(
      (p) =>
        `<${p.tag} ${Object.entries(p.attrs)
          .map(([key, value]) => attribute(key) + '="' + escapeXml(value) + '"')
          .join(" ")}>${p.text ? escapeXml(p.text) : ""}</${p.tag}>`,
    )
    .join("")}</svg>`;
}
export const genogramSvg = (g: Genogram, options: ExportOptions) =>
  sceneSvg(exportScene(g, options));
export function genogramJson(g: Genogram) {
  const data = genogramSchema.parse(g);
  let result = JSON.stringify(data, null, 2) + "\n";
  if (new TextEncoder().encode(result).length > LIMITS.fileBytes)
    result = JSON.stringify(data) + "\n";
  if (new TextEncoder().encode(result).length > LIMITS.fileBytes)
    throw Error("El documento supera el límite de 2 MB del formato editable.");
  return result;
}
export function rasterDimensions(scene: Scene) {
  const w = scene.box.width,
    h = scene.box.height,
    scale = Math.min(2, 4096 / w, 4096 / h, Math.sqrt(8000000 / (w * h)));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}
async function raster(scene: Scene, type: "image/png" | "image/jpeg") {
  const { width, height } = rasterDimensions(scene),
    svg = sceneSvg(scene, width, height),
    url = URL.createObjectURL(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
    );
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () =>
        reject(
          Error(
            "No se pudo dibujar la imagen. Puedes conservar el SVG o el JSON.",
          ),
        );
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context)
      throw Error(
        "Este navegador no permite exportar imágenes. Conserva el SVG o el JSON.",
      );
    context.fillStyle = PAPER;
    context.fillRect(0, 0, width, height);
    context.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) =>
          b
            ? resolve(b)
            : reject(Error("No se pudo crear la imagen. Prueba SVG.")),
        type,
        0.94,
      ),
    );
    canvas.width = 0;
    canvas.height = 0;
    return { blob, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function exportGenogram(
  g: Genogram,
  format: "png" | "pdf" | "svg",
  options: ExportOptions,
): Promise<Blob> {
  return exportSceneBlob(exportScene(g, options), format);
}
export async function exportSceneBlob(
  scene: Scene,
  format: "png" | "pdf" | "svg",
): Promise<Blob> {
  if (format === "svg")
    return new Blob([sceneSvg(scene)], { type: "image/svg+xml;charset=utf-8" });
  const data = await raster(
    scene,
    format === "png" ? "image/png" : "image/jpeg",
  );
  if (format === "png") return data.blob;
  const bytes = pdfFromJpeg(
    new Uint8Array(await data.blob.arrayBuffer()),
    data.width,
    data.height,
  );
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
export function downloadBlob(
  blob: Blob,
  extension: string,
  name = "Microrealidades-Genograma",
) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name + "." + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
