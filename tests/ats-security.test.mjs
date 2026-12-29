import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { database, ids } from "./ecosystem-db.mjs";
import { atsFixture } from "./ats-fixtures.mjs";
import { createTsLoader } from "./load-typescript.mjs";
test("ATS: funciones y tablas mantienen mínimo privilegio con defaults de Supabase", async () => {
  const db = await database("202612290001");
  try {
    await db.exec(
      "alter default privileges in schema public grant execute on functions to anon,authenticated",
    );
    const dir = new URL("../supabase/migrations/", import.meta.url);
    for (const f of (await readdir(dir))
      .filter((f) => f.startsWith("20261230"))
      .sort())
      await db.exec(await readFile(new URL(f, dir), "utf8"));
    const tables = (
      await db.query(
        "select relname,relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'and relkind='r'and left(relname,10)='micro_ats_' ",
      )
    ).rows;
    assert.equal(tables.length, 16);
    assert.ok(tables.every((t) => t.relrowsecurity));
    const writes = (
      await db.query(
        "select *from information_schema.role_table_grants where table_schema='public'and left(table_name,10)='micro_ats_'and grantee in('anon','authenticated')and privilege_type<>'SELECT'",
      )
    ).rows;
    assert.deepEqual(writes, []);
    const client = new Set([
      "micro_ats_capabilities",
      "micro_ats_legacy_workspace_allowed",
      "micro_ats_legacy_session_allowed",
      "micro_ats_legacy_battery_allowed",
      "micro_ats_legacy_pdf_allowed",
      "micro_ats_workspace_can",
      "micro_ats_can",
      "micro_ats_template_can",
      "micro_ats_command",
      "micro_ats_snapshot",
      "micro_ats_document_register",
      "micro_ats_document_share",
      "micro_ats_assessment_index",
      "micro_ats_limited_records",
      "micro_ats_task_progress",
      "micro_ats_document_scope",
      "micro_ats_document_list",
    ]);
    const functions = (
      await db.query(
        "select proname,has_function_privilege('anon',p.oid,'execute')anon,has_function_privilege('authenticated',p.oid,'execute')authenticated from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'and left(proname,10)='micro_ats_'",
      )
    ).rows;
    for (const f of functions) {
      assert.equal(f.anon, false, f.proname);
      assert.equal(f.authenticated, client.has(f.proname), f.proname);
    }
  } finally {
    await db.close();
  }
});
test("ATS: roles limitados, cédulas, referencias, presentaciones, contacto y procesos sin psicometría", async (t) => {
  const f = await atsFixture(),
    { g, post, ok, req, tokens, api, pub } = f;
  let client, vacancy, processToken, application, task, group;
  const snapshot = async (token = tokens.professional) =>
    ok(await api.GET(req("/api/microtalento/ats", null, token)));
  try {
    await t.test(
      "la licencia antigua no concede el ATS y la consulta de acceso no expone expedientes",
      async () => {
        assert.deepEqual(
          await ok(
            await api.GET(
              req("/api/microtalento/ats?access=1", null, tokens.registered),
            ),
          ),
          { allowed: false, legacyAllowed: true },
        );
        assert.deepEqual(
          await ok(await api.GET(req("/api/microtalento/ats?access=1"))),
          { allowed: true, legacyAllowed: true },
        );
      },
    );
    client = (
      await ok(await post("client.create", { name: "Cliente operativo QA" }))
    ).id;
    vacancy = (
      await ok(
        await post("vacancy.create", {
          clientId: client,
          title: "Operación ficticia QA",
          positions: 20,
          type: "Masivo",
          priority: "Alta",
          location: "Puebla",
          modality: "Presencial",
        }),
      )
    ).id;
    let s = await snapshot();
    await ok(
      await post("profile.save", {
        clientId: client,
        id: vacancy,
        expected: s.vacancies[0].revision,
        requestKey: randomUUID(),
        definition: {
          title: "Operación ficticia QA",
          positions: 20,
          objective: "Operar equipo de prueba de manera segura",
          mustRequirements: ["Evidencia de capacitación"],
          company: "Identidad empresarial privada",
          grossSalary: 20000,
          address: "Dirección privada",
          ageRequest: "Solicitud pendiente; no activa",
        },
      }),
    );
    s = await snapshot();
    await ok(
      await post("profile.confirm", {
        clientId: client,
        id: vacancy,
        expected: s.vacancies[0].revision,
        evidence: {
          channel: "Documento",
          reference: "Confirmación ficticia QA para pruebas",
          receivedAt: "2026-12-29",
        },
      }),
    );
    await ok(
      await post("vacancy.status", {
        clientId: client,
        id: vacancy,
        status: "authorized",
      }),
    );
    processToken = (
      await ok(
        await post("vacancy.link", {
          clientId: client,
          id: vacancy,
          enabled: true,
          regenerate: true,
          expires: new Date(Date.now() + 86400000).toISOString(),
          notice:
            "Aviso ficticio para aplicaciones sintéticas, sin recopilación real.",
          noticeVersion: "qa-1",
        }),
      )
    ).privateLink
      .split("/")
      .at(-1);
    await t.test(
      "captación sin evaluaciones, reintento concurrente y contacto declarado",
      async () => {
        const body = {
          action: "apply",
          token: processToken,
          data: {
            name: "Persona operativa ficticia",
            contact: "persona@example.invalid",
            contactType: "email",
            consent: true,
            adult: true,
            requestKey: randomUUID(),
          },
        };
        const results = await Promise.all(
          Array.from({ length: 5 }, () =>
            pub.POST(req("/api/microtalento/publico", body)).then(ok),
          ),
        );
        assert.equal(new Set(results.map((r) => r.applicationId)).size, 1);
        application = results[0].applicationId;
        assert.equal(results[0].hasAssessments, false);
        assert.equal(results[0].evaluationPath, null);
        assert.equal(
          (await g.db.query("select count(*)::int n from sesiones_evaluacion"))
            .rows[0].n,
          0,
        );
        assert.equal(
          (
            await g.db.query(
              "select contact_verified from micro_ats_candidates",
            )
          ).rows[0].contact_verified,
          false,
        );
      },
    );
    await t.test(
      "la publicación contiene solo la proyección autorizada, también mediante slug",
      async () => {
        await ok(
          await post("vacancy.publish", {
            clientId: client,
            id: vacancy,
            enabled: true,
            visibility: {},
          }),
        );
        const s = await snapshot();
        const slug = s.vacancies[0].slug;
        const listing = await ok(
          await pub.GET(req("/api/microtalento/publico")),
        );
        assert.equal(listing.length, 1);
        const text = JSON.stringify(listing);
        for (const confidential of [
          "Identidad empresarial",
          "Dirección privada",
          "20000",
          "ageRequest",
        ])
          assert.equal(text.includes(confidential), false);
        const viaSlug = await ok(
          await pub.POST(
            req("/api/microtalento/publico", {
              action: "apply",
              slug,
              data: {
                name: "Otra persona ficticia",
                contact: "otra@example.invalid",
                contactType: "email",
                consent: true,
                adult: true,
                requestKey: randomUUID(),
              },
            }),
          ),
        );
        assert.equal(viaSlug.hasAssessments, false);
      },
    );
    await t.test(
      "reclutamiento masivo: veinte postulaciones sin psicometría y cobertura parcial humana",
      async () => {
        for (let i = 2; i < 20; i++)
          await ok(
            await pub.POST(
              req("/api/microtalento/publico", {
                action: "apply",
                token: processToken,
                data: {
                  name: "Persona operativa QA " + i,
                  contact: "masivo" + i + "@example.invalid",
                  contactType: "email",
                  adult: true,
                  consent: true,
                  requestKey: randomUUID(),
                },
              }),
            ),
          );
        let current = await snapshot();
        assert.equal(current.applications.length, 20);
        assert.ok(current.applications.every((a) => a.session_id === null));
        const first = current.applications.find((a) => a.id === application);
        await ok(
          await post("application.move", {
            clientId: client,
            id: first.id,
            expected: first.revision,
            stage: "Candidato presentado",
            note: "Presentación humana tras entrevista ficticia, sin pruebas.",
          }),
        );
        await ok(
          await post("hire.create", {
            clientId: client,
            applicationId: first.id,
            startsAt: "2027-01-05",
            guaranteeEnds: "2027-02-05",
            conditions: "Condiciones sintéticas aprobadas únicamente para QA.",
          }),
        );
        current = await snapshot();
        assert.equal(current.hires.length, 1);
        assert.equal(current.metrics.positions - current.metrics.hires, 19);
        assert.equal(current.vacancies[0].status, "partially_filled");
        assert.equal(
          (await g.db.query("select count(*)::int n from sesiones_evaluacion"))
            .rows[0].n,
          0,
        );
      },
    );
    await t.test(
      "una referencia exige autorización; la cédula y matriz conservan evidencia humana",
      async () => {
        const bad = await post("record.save", {
          clientId: client,
          vacancyId: vacancy,
          applicationId: application,
          kind: "reference",
          data: { title: "Sin autorización" },
        });
        assert.equal(bad.status, 400);
        await ok(
          await post("record.save", {
            clientId: client,
            vacancyId: vacancy,
            applicationId: application,
            kind: "reference",
            data: {
              title: "Referencia ficticia",
              consent: true,
              consentEvidence: "Autorización sintética de QA",
              status: "Pendiente",
              observations: "Sin respuesta; no implica mala conducta",
            },
          }),
        );
        await ok(
          await post("record.save", {
            clientId: client,
            vacancyId: vacancy,
            applicationId: application,
            kind: "interview",
            data: {
              title: "Entrevista estructurada QA",
              status: "Realizada",
              starSituation: "Situación ficticia",
              starTask: "Tarea de prueba",
              starAction: "Acción observada",
              starResult: "Resultado descrito",
              humanRecommendation: "Explorar evidencia adicional",
            },
          }),
        );
        await ok(
          await post("record.save", {
            clientId: client,
            vacancyId: vacancy,
            applicationId: application,
            kind: "evidence",
            data: {
              title: "Requisito verificado QA",
              requirement: "Capacitación",
              status: "Cumple",
              evidence: "Evidencia ficticia revisada por una persona",
            },
          }),
        );
        group = (
          await ok(
            await post("record.save", {
              clientId: client,
              vacancyId: vacancy,
              kind: "presentation",
              candidateIds: (await snapshot()).applications
                .slice(0, 2)
                .map((a) => a.id),
              data: {
                title: "Dupla ficticia",
                professionalSummary: "Síntesis revisada para QA",
                pendingVerification: "Referencias pendientes",
                status: "Borrador",
              },
            }),
          )
        ).id;
      },
    );
    await t.test(
      "un cliente autorizado solo accede a la presentación compartida, nunca al ATS o a puntuaciones",
      async () => {
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.registered, role: "client", active: true },
            tokens.root,
          ),
        );
        await ok(
          await post("member.set", {
            clientId: client,
            userId: ids.registered,
            role: "client",
            active: true,
          }),
        );
        assert.deepEqual(
          await ok(
            await api.GET(
              req("/api/microtalento/ats?access=1", null, tokens.registered),
            ),
          ),
          { allowed: true, legacyAllowed: false },
        );
        const legacyApi = f.load("app/api/evaluaciones/recruiter/route.ts");
        const legacyCreate = await legacyApi.POST(
          req(
            "/api/evaluaciones/recruiter",
            {
              action: "create-battery",
              name: "No autorizado",
              classification: "custom",
              tests: [
                { testId: "clinical-cleaver_disc", timeLimitSeconds: 900 },
              ],
              totalMinutes: 15,
            },
            tokens.registered,
          ),
        );
        assert.equal(legacyCreate.ok, false);
        let s = await snapshot(tokens.registered);
        assert.equal(s.clients.length, 0);
        assert.equal(s.applications.length, 0);
        assert.equal(s.records.length, 0);
        await ok(
          await post("record.share", {
            clientId: client,
            id: group,
            shared: true,
          }),
        );
        s = await snapshot(tokens.registered);
        assert.equal(s.records.length, 1);
        assert.equal(s.records[0].data.candidates.length, 2);
        assert.equal(s.records[0].data.candidates[0].contact, undefined);
        assert.equal(s.metrics.evaluationsCompleted, 0);
        const denied = await post(
          "application.move",
          {
            clientId: client,
            id: application,
            expected: 1,
            stage: "Contratado",
          },
          tokens.registered,
        );
        assert.equal(denied.status, 403);
      },
    );
    await t.test(
      "becario ve su tarea y no puede crear clientes ni concederse facultades",
      async () => {
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.registered, role: "client", active: false },
            tokens.root,
          ),
        );
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.registered, role: "intern", active: true },
            tokens.root,
          ),
        );
        await ok(
          await post("member.set", {
            clientId: client,
            userId: ids.registered,
            role: "intern",
            active: true,
          }),
        );
        task = (
          await ok(
            await post("record.save", {
              clientId: client,
              kind: "activity",
              data: {
                title: "Tarea de QA asignada",
                assignee: ids.registered,
                status: "Pendiente",
              },
            }),
          )
        ).id;
        const s = await snapshot(tokens.registered);
        assert.equal(s.records.length, 1);
        assert.equal(s.records[0].id, task);
        assert.equal(
          (
            await post(
              "client.create",
              { name: "No debe crearse" },
              tokens.registered,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await post(
              "workspace.role.set",
              { userId: ids.registered, role: "administrator" },
              tokens.registered,
            )
          ).status,
          403,
        );
        await ok(
          await post(
            "task.progress",
            {
              id: task,
              expected: 1,
              status: "Completada",
              evidence: "Evidencia sintética",
            },
            tokens.registered,
          ),
        );
        assert.equal(
          (await snapshot(tokens.registered)).records[0].data.status,
          "Completada",
        );
      },
    );
    await t.test(
      "la solicitud empresarial se registra una sola vez en el CRM y no se confirma si falla",
      async () => {
        const body = {
          action: "lead",
          data: {
            company: "Prospecto ficticio QA",
            name: "Contacto empresarial ficticio",
            email: "empresa@example.invalid",
            phone: "5550000000",
            positionType: "Operativo",
            positions: 20,
            need: "Necesidad ficticia para prueba de registro",
            consent: true,
            requestKey: randomUUID(),
          },
        };
        assert.equal(
          (await ok(await pub.POST(req("/api/microtalento/publico", body))))
            .received,
          true,
        );
        await ok(await pub.POST(req("/api/microtalento/publico", body)));
        assert.equal(
          (
            await g.db.query(
              "select count(*)::int n from micro_ats_clients where name='Prospecto ficticio QA'",
            )
          ).rows[0].n,
          1,
        );
        const invalid = await pub.POST(
          req("/api/microtalento/publico", {
            ...body,
            data: { ...body.data, consent: false, requestKey: randomUUID() },
          }),
        );
        assert.equal(invalid.status, 400);
      },
    );
    await t.test(
      "retirar el rol del responsable cierra nuevas entradas sin borrar postulaciones",
      async () => {
        const before = (
          await g.db.query("select count(*)::int n from micro_ats_applications")
        ).rows[0].n;
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.professional, role: "administrator", active: false },
            tokens.root,
          ),
        );
        assert.equal(
          (
            await pub.GET(
              req("/api/microtalento/publico?token=" + processToken),
            )
          ).ok,
          false,
        );
        assert.equal(
          (
            await g.db.query(
              "select count(*)::int n from micro_ats_applications",
            )
          ).rows[0].n,
          before,
        );
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.professional, role: "administrator", active: true },
            tokens.root,
          ),
        );
        assert.equal(
          (
            await pub.GET(
              req("/api/microtalento/publico?token=" + processToken),
            )
          ).status,
          200,
        );
      },
    );
    await t.test(
      "PDF operativo válido y el perfil rechaza campos de filtrado no definidos",
      async () => {
        const load = createTsLoader(),
          p = load("lib/ats/pdf.ts"),
          profile = load("lib/ats/profile.ts");
        const bytes = p.agencyPdf(
          "Documento de QA",
          Array.from({ length: 180 }, (_, i) => "Evidencia sintética " + i),
        );
        const data = Buffer.from(bytes).toString();
        assert.ok(data.startsWith("%PDF-"));
        assert.ok(data.includes("/Count 4"));
        assert.ok(data.endsWith("%%EOF\n"));
        assert.throws(
          () => profile.validateProfile({ estadoCivil: "casado" }),
          /no reconocido/,
        );
      },
    );
  } finally {
    await g.close();
  }
});
