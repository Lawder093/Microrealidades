/** Auditoría OFFLINE. Nunca conecta a Supabase ni genera operaciones de borrado. */
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, chmod } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const digest = (value) => createHash("sha256").update(value).digest("hex");
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((k) => [k, canonical(value[k])]),
  );
}
export const fingerprint = (value) => digest(JSON.stringify(canonical(value)));
const qa = /\bQA\b|sint[eé]tic[oa]|fictici[oa]/i;
export function auditSnapshot(snapshot) {
  if (
    !snapshot ||
    !Array.isArray(snapshot.sessions) ||
    !Array.isArray(snapshot.batteries)
  )
    throw Error("El respaldo necesita arrays sessions y batteries.");
  const batteries = new Map(snapshot.batteries.map((b) => [b.id, b]));
  const seenIds = new Set(),
    codes = new Set(),
    tokens = new Set(),
    issues = [];
  const rows = snapshot.sessions.map((s) => {
    if (!s.id || !s.codigo || !s.reclutador_id)
      throw Error("Aplicación sin identificación.");
    for (const [label, value, seen] of [
      ["id", s.id, seenIds],
      ["codigo", s.codigo, codes],
      ["access_token", s.access_token, tokens],
    ]) {
      if (value && seen.has(value))
        issues.push({ code: s.codigo, issue: `duplicate_${label}` });
      if (value) seen.add(value);
    }
    const b = batteries.get(s.bateria_id);
    if (!b) issues.push({ code: s.codigo, issue: "missing_battery" });
    else
      for (const key of ["reclutador_id", "workspace_id", "organization_id"])
        if (b[key] !== s[key])
          issues.push({ code: s.codigo, issue: `scope_mismatch_${key}` });
    const explicit =
      /^QA[-_]/i.test(s.codigo) && qa.test(s.candidato_nombre || "");
    const contextual =
      qa.test(b?.nombre || "") || qa.test(s.candidato_nombre || "");
    const evidence =
      s.estado !== "creado" ||
      Boolean(
        s.iniciado_en ||
        s.finalizado_en ||
        s.respuestas ||
        s.resultados ||
        s.pdf_path,
      ) ||
      (snapshot.drafts || []).some((d) => d.session_id === s.id);
    if (s.estado === "completado" && (!s.resultados || !s.respuestas))
      issues.push({
        code: s.codigo,
        issue: "completed_without_canonical_evidence",
      });
    return {
      id: s.id,
      code: s.codigo,
      owner: s.reclutador_id,
      workspace: s.workspace_id,
      batteryId: s.bateria_id,
      batteryName: b?.nombre || "",
      candidateName: s.candidato_nombre || "",
      state: s.estado,
      startedAt: s.iniciado_en || null,
      completedAt: s.finalizado_en || null,
      hasCanonicalResponses: Boolean(s.respuestas),
      hasResults: Boolean(s.resultados),
      pdfPath: s.pdf_path || null,
      pdfHash: s.pdf_hash || null,
      fingerprint: fingerprint(s),
      qaClassification: explicit
        ? "QA explícito; confirmar contra bitácora"
        : contextual
          ? "Indicio contextual; NO autoriza eliminación"
          : "Conservar; sin evidencia de QA",
      proposedAction: explicit
        ? evidence
          ? "Conservar evidencia inmutable; proponer exclusión de QA del análisis"
          : "Proponer retiro reversible tras aprobación"
        : "Conservar",
      physicalDeletionAllowed: false,
    };
  });
  const byOwner = {};
  for (const r of rows) {
    const owner = (byOwner[r.owner] ??= {
      applications: 0,
      batteries: new Set(),
      states: {},
      results: 0,
      pdfs: 0,
    });
    owner.applications++;
    owner.batteries.add(r.batteryId);
    owner.states[r.state] = (owner.states[r.state] || 0) + 1;
    owner.results += Number(r.hasResults);
    owner.pdfs += Number(Boolean(r.pdfPath));
  }
  for (const [id, owner] of Object.entries(byOwner)) {
    owner.batteries = snapshot.batteries.filter(
      (b) => b.reclutador_id === id,
    ).length;
  }
  return {
    capturedAt: snapshot.captured_at || null,
    applications: rows.length,
    batteries: batteries.size,
    byOwner,
    issues,
    rows,
  };
}
export function compareSnapshots(before, after) {
  const prior = new Map(before.sessions.map((s) => [s.id, fingerprint(s)]));
  const current = new Map(after.sessions.map((s) => [s.id, fingerprint(s)]));
  return {
    removed: [...prior.keys()].filter((id) => !current.has(id)),
    added: [...current.keys()].filter((id) => !prior.has(id)),
    changed: [...prior.keys()].filter(
      (id) => current.has(id) && prior.get(id) !== current.get(id),
    ),
  };
}
const csvCell = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output)
    throw Error(
      "Uso: node scripts/audit-talent-snapshot.mjs RESPALDO.json DIRECTORIO_PRIVADO_FUERA_DE_GIT",
    );
  const target = path.resolve(output),
    repository = path.resolve(import.meta.dirname, "..");
  if (target === repository || target.startsWith(repository + path.sep))
    throw Error("El inventario privado debe permanecer fuera del repositorio.");
  const raw = await readFile(input),
    snapshot = JSON.parse(raw),
    audit = auditSnapshot(snapshot);
  await mkdir(target, { recursive: true, mode: 0o700 });
  await chmod(target, 0o700);
  const columns = Object.keys(audit.rows[0] || {});
  const csv =
    [
      columns.map(csvCell).join(","),
      ...audit.rows.map((row) => columns.map((k) => csvCell(row[k])).join(",")),
    ].join("\n") + "\n";
  await writeFile(path.join(target, "inventario-aplicaciones.csv"), csv, {
    mode: 0o600,
  });
  await writeFile(
    path.join(target, "inventario-qa-propuesto.json"),
    JSON.stringify(
      audit.rows.filter((r) => !r.qaClassification.startsWith("Conservar")),
      null,
      2,
    ),
    { mode: 0o600 },
  );
  await writeFile(
    path.join(target, "auditoria.json"),
    JSON.stringify({ ...audit, inputSha256: digest(raw) }, null, 2),
    { mode: 0o600 },
  );
  console.log(
    JSON.stringify({
      applications: audit.applications,
      batteries: audit.batteries,
      owners: Object.keys(audit.byOwner).length,
      integrityIssues: audit.issues.length,
      filesWritten: 3,
      productionModified: false,
    }),
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
)
  await main();
