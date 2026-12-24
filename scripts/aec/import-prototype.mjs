// Extrae únicamente datos literales. Nunca evalúa el JavaScript del prototipo.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import ts from "typescript";
const [source, target] = process.argv.slice(2);
if (!source || !target)
  throw Error(
    "Uso: node scripts/aec/import-prototype.mjs ruta/al/prototipo.html salida.json",
  );
const bytes = await readFile(source),
  html = bytes.toString("utf8");
const candidates = [];
function literal(n) {
  if (
    ts.isParenthesizedExpression(n) ||
    ts.isAsExpression(n) ||
    ts.isSatisfiesExpression(n)
  )
    return literal(n.expression);
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
    return n.text;
  if (ts.isNumericLiteral(n)) return Number(n.text);
  if (n.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (n.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (n.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(n)) return n.elements.map(literal);
  if (ts.isObjectLiteralExpression(n)) {
    const result = Object.create(null);
    for (const p of n.properties) {
      if (
        !ts.isPropertyAssignment(p) ||
        !p.name ||
        ts.isComputedPropertyName(p.name)
      )
        throw Error("Propiedad calculada no permitida");
      const name = p.name.text;
      if (["__proto__", "constructor", "prototype"].includes(name))
        throw Error("Propiedad reservada");
      result[name] = literal(p.initializer);
    }
    return result;
  }
  throw Error(
    "El contenido incluye expresiones ejecutables; requiere adaptación manual, no eval.",
  );
}
for (const match of html.matchAll(
  /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi,
)) {
  if (/type\s*=\s*["']application\/json["']/i.test(match[1])) {
    try {
      candidates.push(JSON.parse(match[2]));
    } catch {}
  } else {
    const ast = ts.createSourceFile(
      "prototype.ts",
      match[2],
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(n) {
      if (ts.isVariableDeclaration(n) && n.initializer) {
        try {
          candidates.push(literal(n.initializer));
        } catch {}
      }
      ts.forEachChild(n, visit);
    }
    visit(ast);
  }
}
const course = candidates.find(
  (c) =>
    c &&
    typeof c === "object" &&
    c.schemaVersion === 1 &&
    Array.isArray(c.modules) &&
    Array.isArray(c.cases),
);
if (!course)
  throw Error(
    "No hay un objeto de curso compatible. Conservar el original y adaptar su estructura de datos explícitamente; no se generaron reactivos ni se ejecutó código.",
  );
course.sourceFile = "AEC_Induccion_Escultismo_Critico_Prototipo.html";
course.sourceSha256 = createHash("sha256").update(bytes).digest("hex");
await writeFile(target, JSON.stringify(course, null, 2), { flag: "wx" });
console.log(
  "Datos literales extraídos. Requieren validación, cotejo y aprobación institucional antes de publicación.",
);
