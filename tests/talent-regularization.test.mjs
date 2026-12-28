import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { database, asUser, ids } from "./ecosystem-db.mjs";

test("regularización sintética: actualizar permisos y revocar delegación conserva ambas cuentas y todo el histórico", async (t) => {
  const db = await database("202612160004");
  const sql = await readFile(
    new URL(
      "../supabase/setup/microtalento-regularizacion/01_REVOCAR_DELEGACION.template.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const marker =
    '{"workspace_id":null,"owner_id":null,"grantee_id":null,"expected_owner_sessions":null,"expected_grantee_sessions":null,"reason":null}';
  const command = async (action, data) =>
    (
      await asUser(db, ids.root, (tx) =>
        tx.query("select micro_admin_command($1,$2) result", [
          action,
          JSON.stringify(data),
        ]),
      )
    ).rows[0].result;
  const rows = async (user, table) =>
    (await asUser(db, user, (tx) => tx.query(`select * from ${table}`))).rows;
  let scope;
  try {
    scope = await command("organization.create", {
      name: "QA legado sintético",
    });
    // Replica una membresía histórica ya autorizada; no se autoasigna mediante la API.
    await db.query(
      "insert into micro_memberships(organization_id,user_id,role)values($1,$2,'institution_admin')",
      [scope.id, ids.root],
    );
    await db.query(
      "insert into micro_workspace_memberships(workspace_id,user_id)values($1,$2)",
      [scope.workspace_id, ids.root],
    );
    await command("membership.set", {
      organization_id: scope.id,
      workspace_id: scope.workspace_id,
      email: "professional@example.invalid",
      role: "professional",
    });
    await command("contract.create", {
      organization_id: scope.id,
      kind: "trial",
      modules: ["microtalento"],
    });
    for (const owner of [ids.professional, ids.root]) {
      await db.query(
        "insert into reclutadores(id,nombre,email)values($1,$2,$3)",
        [owner, "QA ficticia", `${owner}@example.invalid`],
      );
      const battery = (
        await db.query(
          "insert into baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas) values($1,$2,$3,'QA histórica','custom','[]') returning id",
          [owner, scope.id, scope.workspace_id],
        )
      ).rows[0];
      const name = owner === ids.professional ? "a" : "b";
      await db.query(
        `insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id,estado,respuestas,resultados,pdf_path,pdf_hash,access_token,finalizado_en)values($1,$2,$3,$4,$5,'completado','{"synthetic":3}','{"score":2}',$6,$7,null,now()-interval '2 days')`,
        [
          "QA-HISTORY-" + name,
          battery.id,
          owner,
          scope.id,
          scope.workspace_id,
          `evaluaciones-pdf/${name}.pdf`,
          name.repeat(64),
        ],
      );
      await db.query(
        "insert into storage.objects(bucket_id,name)values('evaluaciones-pdf',$1)",
        [name + ".pdf"],
      );
      if (owner === ids.professional)
        await db.query(
          "insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id)values('QA-UNUSED',$1,$2,$3,$4)",
          [battery.id, owner, scope.id, scope.workspace_id],
        );
    }
    await db.query(
      "insert into micro_talent_delegations(workspace_id,owner_id,grantee_id,reason)values($1,$2,$3,'QA recuperación histórica')",
      [scope.workspace_id, ids.professional, ids.root],
    );
    const snapshot = (
      await db.query(
        "select to_jsonb(s) value from sesiones_evaluacion s order by codigo",
      )
    ).rows;
    const config = {
      workspace_id: scope.workspace_id,
      owner_id: ids.professional,
      grantee_id: ids.root,
      expected_owner_sessions: 2,
      expected_grantee_sessions: 1,
      reason: "QA autorización ficticia del inventario",
    };
    const prepared = sql.replace(marker, JSON.stringify(config));
    await t.test("la plantilla sin aprobar falla sin mutar nada", async () => {
      const diagnostic = await db.exec(
        await readFile(
          new URL(
            "../supabase/setup/microtalento-regularizacion/00_COMPROBAR_ANTES.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      assert.equal(diagnostic[1].rows[0].individual_access_installed, false);
      assert.ok(diagnostic[2].rows.every((row) => row.rls_enabled));
      await assert.rejects(db.exec(sql), /Completa el manifiesto/);
      await db.exec("rollback");
      assert.equal(
        (await db.query("select is_active from micro_talent_delegations"))
          .rows[0].is_active,
        true,
      );
    });
    await t.test(
      "la migración existente de accesos individuales preserva las filas históricas",
      async () => {
        await db.exec(
          await readFile(
            new URL(
              "../supabase/migrations/202612170001_user_module_access.sql",
              import.meta.url,
            ),
            "utf8",
          ),
        );
        assert.deepEqual(
          (
            await db.query(
              "select to_jsonb(s) value from sesiones_evaluacion s order by codigo",
            )
          ).rows,
          snapshot,
        );
        assert.equal(
          (await rows(ids.professional, "sesiones_evaluacion")).length,
          2,
        );
        assert.equal((await rows(ids.root, "sesiones_evaluacion")).length, 3);
      },
    );
    await t.test(
      "rechaza un inventario obsoleto y revierte la transacción",
      async () => {
        await assert.rejects(
          db.exec(
            sql.replace(
              marker,
              JSON.stringify({ ...config, expected_owner_sessions: 99 }),
            ),
          ),
          /inventario cambió/,
        );
        await db.exec("rollback");
        assert.equal(
          (await db.query("select is_active from micro_talent_delegations"))
            .rows[0].is_active,
          true,
        );
      },
    );
    await t.test(
      "pospone cambios si existe una candidatura en curso",
      async () => {
        await db.exec(
          "begin; update sesiones_evaluacion set estado='en_progreso',iniciado_en=now() where codigo='QA-UNUSED'",
        );
        await assert.rejects(db.exec(prepared), /actividad reciente/);
        await db.exec("rollback");
        assert.equal(
          (
            await db.query(
              "select estado from sesiones_evaluacion where codigo='QA-UNUSED'",
            )
          ).rows[0].estado,
          "creado",
        );
      },
    );
    const beforeRevocation = (
      await db.query(
        "select to_jsonb(s) value from sesiones_evaluacion s order by codigo",
      )
    ).rows;
    await db.exec(prepared);
    await t.test(
      "revocar solo afecta la lectura delegada: titular y contraparte conservan sus propios datos y PDF",
      async () => {
        assert.deepEqual(
          (await rows(ids.professional, "sesiones_evaluacion"))
            .map((r) => r.codigo)
            .sort(),
          ["QA-HISTORY-a", "QA-UNUSED"],
        );
        assert.deepEqual(
          (await rows(ids.root, "sesiones_evaluacion")).map((r) => r.codigo),
          ["QA-HISTORY-b"],
        );
        assert.deepEqual(
          (await rows(ids.professional, "storage.objects")).map((r) => r.name),
          ["a.pdf"],
        );
        assert.deepEqual(
          (await rows(ids.root, "storage.objects")).map((r) => r.name),
          ["b.pdf"],
        );
        assert.equal(
          (
            await asUser(db, ids.root, (tx) =>
              tx.query("select micro_is_root() allowed"),
            )
          ).rows[0].allowed,
          true,
        );
        assert.deepEqual(
          (
            await db.query(
              "select to_jsonb(s) value from sesiones_evaluacion s order by codigo",
            )
          ).rows,
          beforeRevocation,
        );
      },
    );
    await t.test(
      "las aplicaciones finalizadas y sus ámbitos siguen inmutables",
      async () => {
        await assert.rejects(
          db.exec(
            "update sesiones_evaluacion set resultados='{}' where codigo='QA-HISTORY-a'",
          ),
        );
        await assert.rejects(
          db.query(
            "update sesiones_evaluacion set reclutador_id=$1 where codigo='QA-HISTORY-a'",
            [ids.root],
          ),
        );
        await assert.rejects(
          db.exec(
            "delete from sesiones_evaluacion where codigo='QA-HISTORY-a'",
          ),
        );
        assert.deepEqual(
          (
            await db.query(
              "select to_jsonb(s) value from sesiones_evaluacion s order by codigo",
            )
          ).rows,
          beforeRevocation,
        );
      },
    );
  } finally {
    await db.close();
  }
});
