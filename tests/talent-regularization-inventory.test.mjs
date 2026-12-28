import assert from "node:assert/strict";
import test from "node:test";
import {
  auditSnapshot,
  compareSnapshots,
  fingerprint,
} from "../scripts/audit-talent-snapshot.mjs";
const battery = {
  id: "battery-synthetic",
  reclutador_id: "owner-a",
  workspace_id: "space-a",
  organization_id: "org-a",
  nombre: "Batería ficticia QA",
};
const session = {
  id: "session-synthetic",
  codigo: "IB-DEMO",
  bateria_id: battery.id,
  reclutador_id: battery.reclutador_id,
  workspace_id: battery.workspace_id,
  organization_id: battery.organization_id,
  estado: "creado",
};
test("el inventario no confunde un nombre genérico ni una batería QA con autorización para borrar", () => {
  const audit = auditSnapshot({ batteries: [battery], sessions: [session] });
  assert.equal(audit.rows[0].proposedAction, "Conservar");
  assert.equal(audit.rows[0].physicalDeletionAllowed, false);
  assert.deepEqual(audit.issues, []);
});
test("la evidencia sintética completada sigue protegida y el retiro sin uso solo se propone", () => {
  const qa = {
    ...session,
    codigo: "QA-SYNTHETIC",
    candidato_nombre: "QA ficticia",
  };
  assert.match(
    auditSnapshot({ batteries: [battery], sessions: [qa] }).rows[0]
      .proposedAction,
    /retiro reversible/,
  );
  assert.match(
    auditSnapshot({
      batteries: [battery],
      sessions: [
        {
          ...qa,
          estado: "completado",
          respuestas: { a: 1 },
          resultados: { value: 1 },
        },
      ],
    }).rows[0].proposedAction,
    /Conservar evidencia inmutable/,
  );
  assert.match(
    auditSnapshot({
      batteries: [battery],
      sessions: [qa],
      drafts: [{ session_id: qa.id, responses: { a: 1 } }],
    }).rows[0].proposedAction,
    /Conservar evidencia inmutable/,
  );
});
test("el inventario detecta cruces de propietario, duplicados y pérdidas de evidencia", () => {
  const audit = auditSnapshot({
    batteries: [battery],
    sessions: [
      session,
      {
        ...session,
        id: "different",
        reclutador_id: "owner-b",
        estado: "completado",
      },
    ],
  });
  assert.ok(audit.issues.some((i) => i.issue === "duplicate_codigo"));
  assert.ok(
    audit.issues.some((i) => i.issue === "scope_mismatch_reclutador_id"),
  );
  assert.ok(
    audit.issues.some(
      (i) => i.issue === "completed_without_canonical_evidence",
    ),
  );
});
test("la comparación protege filas completas, sin depender del orden de claves JSON", () => {
  assert.equal(fingerprint({ a: 1, b: 2 }), fingerprint({ b: 2, a: 1 }));
  const before = { sessions: [session] },
    after = { sessions: [{ ...session, estado: "en_progreso" }] };
  assert.deepEqual(compareSnapshots(before, before), {
    removed: [],
    added: [],
    changed: [],
  });
  assert.deepEqual(compareSnapshots(before, after).changed, [session.id]);
  assert.deepEqual(compareSnapshots(before, { sessions: [] }).removed, [
    session.id,
  ]);
});
