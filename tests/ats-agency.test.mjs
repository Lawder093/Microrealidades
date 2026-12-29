import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { asUser, ids, assignAccess } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";

test("Agencia: perfil inmutable, veinte personas por enlace, ATS, aislamiento y contrataciones parciales", async (t) => {
  const g = await evaluationGateway(0);
  Object.assign(process.env, {
    SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    MICROTALENTO_ATS_ENABLED: "true",
    MICROTALENTO_ATS_TOKEN_SECRET:
      "qa-only-ats-token-key-000000000000000000000000000",
  });
  const load = createTsLoader(),
    api = load("app/api/microtalento/ats/route.ts"),
    pub = load("app/api/microtalento/publico/route.ts"),
    legacy = load("app/api/evaluaciones/sesion/route.ts"),
    pdf = load("app/api/evaluaciones/pdf/route.ts");
  const tokens = Object.fromEntries(
    await Promise.all(
      Object.entries(ids).map(async ([k, id]) => [
        k,
        (await g.session(id)).access_token,
      ]),
    ),
  );
  const cmd = async (action, data) =>
    (
      await asUser(g.db, ids.root, (tx) =>
        tx.query("select micro_admin_command($1,$2) result", [
          action,
          JSON.stringify(data),
        ]),
      )
    ).rows[0].result;
  let org, client, vacancy, link, template, profile1;
  const participants = [];
  const request = (path, body, token = tokens.professional, cookie = "") =>
    new Request("http://qa.invalid" + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin: "http://qa.invalid",
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "x-microhub-workspace": org?.workspace_id ?? "",
        cookie,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const ok = async (r) => {
    assert.ok(r.ok, await r.clone().text());
    return r.json();
  };
  const post = (action, data, token) =>
    api.POST(request("/api/microtalento/ats", { action, data }, token));
  const publicPost = (body) =>
    pub.POST(request("/api/microtalento/publico", body));
  const snapshot = (token = tokens.professional) =>
    api.GET(request("/api/microtalento/ats", null, token));
  const profile = {
    ...Object.fromEntries(
      load("lib/ats/profile.ts").allProfileFields.map((f) => [
        f.key,
        f.type === "list"
          ? ["Dato ficticio pertinente al puesto"]
          : f.type === "boolean"
            ? false
            : f.type === "number"
              ? 1
              : f.options
                ? f.options[0]
                : "Dato ficticio de QA",
      ]),
    ),
    title: "Coordinación ficticia QA",
    positions: 20,
    company: "Empresa secreta de QA",
    location: "Puebla",
    modality: "Presencial",
    objective: "Coordinar un equipo de prueba con evidencias verificables.",
    responsibilities: ["Organizar tareas"],
    mustRequirements: ["Experiencia verificable"],
    grossSalary: 22000,
    address: "Dirección privada de QA",
    contactPhone: "555-privado",
  };
  const evidence = {
    channel: "Correo",
    reference: "Evidencia sintética QA, no autorización real",
    receivedAt: "2026-12-29",
  };
  try {
    org = await cmd("organization.create", {
      name: "ATS QA organización ficticia",
    });
    await g.db.query(
      "insert into micro_memberships(organization_id,user_id,role)values($1,$2,'institution_admin')",
      [org.id, ids.root],
    );
    await g.db.query(
      "insert into micro_workspace_memberships(workspace_id,user_id)values($1,$2)",
      [org.workspace_id, ids.root],
    );
    for (const k of ["professional", "other"])
      await cmd("membership.set", {
        organization_id: org.id,
        workspace_id: org.workspace_id,
        email: k + "@example.invalid",
        role: "professional",
      });
    await cmd("contract.create", {
      organization_id: org.id,
      kind: "trial",
      modules: ["microtalento"],
    });
    for (const k of ["professional", "other"])
      await assignAccess(g.db, org.workspace_id, ids[k]);
    await ok(
      await post(
        "settings.save",
        {
          enabled: true,
          notice: "Aviso ficticio exclusivo del entorno de pruebas sintéticas.",
          noticeVersion: "qa-1",
        },
        tokens.root,
      ),
    );
    await t.test(
      "cliente, vacante y borrador recuperable sin publicación accidental",
      async () => {
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.professional, role: "administrator", active: true },
            tokens.root,
          ),
        );
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.other, role: "recruiter", active: true },
            tokens.root,
          ),
        );
        client = (
          await ok(await post("client.create", { name: "Cliente A ficticio" }))
        ).id;
        const clientB = (
          await ok(
            await post(
              "client.create",
              { name: "Cliente B ficticio" },
              tokens.other,
            ),
          )
        ).id;
        assert.notEqual(clientB, client);
        vacancy = (
          await ok(
            await post("vacancy.create", {
              clientId: client,
              title: profile.title,
              positions: 20,
              type: "Masivo",
              priority: "Media",
              location: "Puebla",
              modality: "Presencial",
            }),
          )
        ).id;
        let s = await ok(await snapshot());
        const v = s.vacancies.find((v) => v.id === vacancy);
        assert.equal(v.public_enabled, false);
        const key = randomUUID();
        const save = {
          clientId: client,
          id: vacancy,
          expected: v.revision,
          requestKey: key,
          definition: profile,
        };
        await ok(await post("profile.save", save));
        await ok(await post("profile.save", save));
        s = await ok(await snapshot());
        assert.deepEqual(s.vacancies[0].profile_draft, profile);
        await ok(
          await post("profile.confirm", {
            clientId: client,
            id: vacancy,
            expected: s.vacancies[0].revision,
            evidence,
          }),
        );
        s = await ok(await snapshot());
        profile1 = s.profiles[0];
        assert.equal(s.vacancies[0].profile_state, "confirmed");
        assert.deepEqual(profile1.definition, profile);
        await ok(
          await post("vacancy.status", {
            clientId: client,
            id: vacancy,
            status: "authorized",
          }),
        );
      },
    );
    await t.test(
      "plantilla reutilizable y publicación excluyen sueldo, dirección y contactos",
      async () => {
        template = await ok(
          await post("template.save", {
            kind: "battery",
            name: "Ocho instrumentos QA",
            reason: "Configuración sintética",
            shared: true,
            definition: {
              minutes: 120,
              tests: [
                "cleaver_disc",
                "dieciseis_factores",
                "personalidad_trabajo",
                "etica_profesionalismo_v2",
                "habilidades_conocimientos_v2",
                "relacion_terapeutica_v2",
                "conocimientos_autismo_v2",
                "liderazgo_coordinacion_v2",
              ].map((id) => ({ testId: "clinical-" + id, required: true })),
            },
          }),
        );
        await ok(
          await post("vacancy.battery", {
            clientId: client,
            id: vacancy,
            versionId: template.versionId,
          }),
        );
        await ok(
          await post("vacancy.publish", {
            clientId: client,
            id: vacancy,
            enabled: true,
            visibility: {},
          }),
        );
        link = (
          await ok(
            await post("vacancy.link", {
              clientId: client,
              id: vacancy,
              enabled: true,
              regenerate: true,
              expires: new Date(Date.now() + 86400000).toISOString(),
              notice:
                "Participación ficticia exclusiva de QA; no usar datos reales.",
              noticeVersion: "qa-1",
            }),
          )
        ).privateLink;
        const token = link.split("/").at(-1);
        const job = await ok(
          await pub.GET(request("/api/microtalento/publico?token=" + token)),
        );
        assert.equal(job.evaluations.length, 8);
        assert.equal(job.profile.grossSalary, undefined);
        assert.equal(job.profile.address, undefined);
        assert.equal(job.profile.company, undefined);
        assert.equal(job.profile.contactPhone, undefined);
        assert.equal(JSON.stringify(job).includes("22000"), false);
        assert.equal(JSON.stringify(job).includes("Dirección privada"), false);
      },
    );
    await t.test(
      "un enlace admite veinte personas, homónimos y reintentos sin reutilizar sesiones",
      async () => {
        const token = link.split("/").at(-1);
        for (let i = 0; i < 20; i++) {
          const data = {
            name: i < 2 ? "Homónimo ficticio QA" : "Persona ficticia QA " + i,
            contact: "persona" + i + "@example.invalid",
            contactType: "email",
            adult: true,
            consent: true,
            requestKey: randomUUID(),
          };
          const body = { action: "apply", token, data };
          const response = await publicPost(body);
          const result = await ok(response);
          assert.ok(result.evaluationPath);
          const retry = await ok(await publicPost(body));
          assert.equal(retry.applicationId, result.applicationId);
          assert.equal(retry.recoveryCode, result.recoveryCode);
          participants.push({ ...result, data });
        }
        assert.equal(
          new Set(participants.map((p) => p.applicationId)).size,
          20,
        );
        assert.equal(
          new Set(participants.map((p) => p.evaluationPath)).size,
          20,
        );
        assert.equal(
          (
            await g.db.query(
              "select count(*)::int n from micro_ats_applications",
            )
          ).rows[0].n,
          20,
        );
        const s = await ok(await snapshot());
        assert.equal(
          s.candidates.filter((c) => c.name === "Homónimo ficticio QA").length,
          2,
        );
      },
    );
    await t.test(
      "dos clientes quedan aislados por API, RLS y RPC incluso compartiendo espacio y plantilla",
      async () => {
        const other = await ok(await snapshot(tokens.other));
        assert.equal(other.clients.length, 1);
        assert.equal(other.applications.length, 0);
        assert.equal(other.candidates.length, 0);
        assert.equal(
          other.templates.length,
          1,
          "solo configuración compartida",
        );
        const forbidden = await post(
          "vacancy.status",
          { clientId: client, id: vacancy, status: "closed" },
          tokens.other,
        );
        assert.equal(forbidden.status, 403);
        assert.equal(
          (
            await asUser(g.db, ids.other, (tx) =>
              tx.query("select *from micro_ats_candidates"),
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await asUser(g.db, ids.other, (tx) =>
              tx.query("select *from micro_ats_applications"),
            )
          ).rows.length,
          0,
        );
        await assert.rejects(
          asUser(g.db, ids.other, (tx) =>
            tx.query("select micro_ats_public('listing','{}')"),
          ),
          /permission denied/,
        );
        const otherVacancy = (
          await ok(
            await post(
              "vacancy.create",
              {
                clientId: other.clients[0].id,
                title: profile.title,
                positions: 2,
                type: "Especializado",
                priority: "Media",
                location: "Puebla",
                modality: "Presencial",
              },
              tokens.other,
            ),
          )
        ).id;
        const otherSnapshot = await ok(await snapshot(tokens.other));
        await ok(
          await post(
            "profile.save",
            {
              clientId: other.clients[0].id,
              id: otherVacancy,
              expected: otherSnapshot.vacancies[0].revision,
              requestKey: randomUUID(),
              definition: {
                ...profile,
                positions: 2,
                company: "Empresa B ficticia privada",
              },
            },
            tokens.other,
          ),
        );
        const savedOther = await ok(await snapshot(tokens.other));
        await ok(
          await post(
            "profile.confirm",
            {
              clientId: other.clients[0].id,
              id: otherVacancy,
              expected: savedOther.vacancies[0].revision,
              evidence,
            },
            tokens.other,
          ),
        );
        await ok(
          await post(
            "vacancy.status",
            {
              clientId: other.clients[0].id,
              id: otherVacancy,
              status: "authorized",
            },
            tokens.other,
          ),
        );
        await ok(
          await post(
            "vacancy.battery",
            {
              clientId: other.clients[0].id,
              id: otherVacancy,
              versionId: template.versionId,
            },
            tokens.other,
          ),
        );
        const otherLink = (
          await ok(
            await post(
              "vacancy.link",
              {
                clientId: other.clients[0].id,
                id: otherVacancy,
                enabled: true,
                regenerate: true,
                expires: new Date(Date.now() + 86400000).toISOString(),
                notice:
                  "Aviso ficticio para el segundo cliente, sin datos reales.",
                noticeVersion: "qa-b-1",
              },
              tokens.other,
            ),
          )
        ).privateLink;
        const appliedOther = await ok(
          await publicPost({
            action: "apply",
            token: otherLink.split("/").at(-1),
            data: {
              name: participants[0].data.name,
              contact: "cliente-b@example.invalid",
              contactType: "email",
              adult: true,
              consent: true,
              requestKey: randomUUID(),
            },
          }),
        );
        assert.notEqual(
          appliedOther.applicationId,
          participants[0].applicationId,
        );
        assert.notEqual(
          appliedOther.evaluationPath,
          participants[0].evaluationPath,
        );
        const verifiedOther = await ok(await snapshot(tokens.other));
        assert.equal(verifiedOther.applications.length, 1);
        assert.equal(verifiedOther.candidates.length, 1);
        assert.equal((await ok(await snapshot())).applications.length, 20);
        const documentApi = load("app/api/microtalento/documentos/route.ts");
        assert.equal(
          (
            await documentApi.GET(
              request(
                "/api/microtalento/documentos?evaluation=" +
                  appliedOther.applicationId,
              ),
            )
          ).status,
          404,
        );
      },
    );
    await t.test(
      "veinte evaluaciones completas y reanudación privada conservan resultados separados",
      async () => {
        for (let i = 0; i < participants.length; i++) {
          const p = participants[i],
            url = new URL("http://qa.invalid" + p.evaluationPath),
            parts = url.pathname.split("/"),
            access = { code: parts[2], accessToken: parts.at(-1) };
          const start = await legacy.POST(
            request("/api/evaluaciones/sesion", {
              action: "start",
              ...access,
              name: p.data.name,
              age: 32,
              company: "Empresa ficticia QA",
            }),
          );
          let cookie = start.headers
            .getSetCookie()
            .map((c) => c.split(";")[0])
            .join("; ");
          const begun = await ok(start);
          access.sessionId = begun.sessionId;
          assert.equal(begun.items.length, 234);
          const responses = Object.fromEntries(
            begun.items.map((item) => [
              item.id,
              item.type === "likert" ? 3 : item.options[0].value,
            ]),
          );
          if (i === 0) {
            const subset = Object.fromEntries(
              Object.entries(responses).slice(0, 12),
            );
            await ok(
              await legacy.POST(
                request(
                  "/api/evaluaciones/sesion",
                  {
                    action: "progress",
                    ...access,
                    responses: subset,
                    draftRevision: 0,
                  },
                  undefined,
                  cookie,
                ),
              ),
            );
            const recovered = await pub.POST(
              request("/api/microtalento/publico", {
                action: "resume",
                recovery: p.recoveryCode,
              }),
            );
            const rec = await ok(recovered);
            assert.equal(rec.applicationId, p.applicationId);
            cookie = recovered.headers
              .getSetCookie()
              .map((c) => c.split(";")[0])
              .join("; ");
            const resumed = await ok(
              await legacy.POST(
                request(
                  "/api/evaluaciones/sesion",
                  { action: "start", ...access },
                  undefined,
                  cookie,
                ),
              ),
            );
            assert.equal(resumed.draftRevision, 1);
            assert.equal(Object.keys(resumed.draftResponses).length, 12);
          }
          const done = await ok(
            await legacy.POST(
              request(
                "/api/evaluaciones/sesion",
                {
                  action: "complete",
                  ...access,
                  sessionId: begun.sessionId,
                  responses,
                },
                undefined,
                cookie,
              ),
            ),
          );
          assert.equal(done.received, true);
          p.sessionId = begun.sessionId;
        }
        const rows = (
          await g.db.query(
            "select id,resultados,pdf_path from sesiones_evaluacion where estado='completado'",
          )
        ).rows;
        assert.equal(rows.length, 20);
        assert.equal(new Set(rows.map((r) => r.pdf_path)).size, 20);
        assert.ok(rows.every((r) => r.resultados.answered === 234));
        const report = await pdf.GET(
          request(
            "/api/evaluaciones/pdf?sessionId=" + participants[0].sessionId,
          ),
        );
        assert.equal(report.status, 200);
        assert.ok(
          Buffer.from(await report.arrayBuffer())
            .subarray(0, 8)
            .toString()
            .startsWith("%PDF-"),
        );
        const denied = await pdf.GET(
          request(
            "/api/evaluaciones/pdf?sessionId=" + participants[0].sessionId,
            null,
            tokens.other,
          ),
        );
        assert.equal(denied.status, 404);
      },
    );
    await t.test(
      "nueva revisión conserva perfiles y aplicaciones anteriores; bloquea captación hasta confirmar",
      async () => {
        const before = JSON.stringify(
          (await g.db.query("select *from sesiones_evaluacion order by id"))
            .rows,
        );
        let s = await ok(await snapshot());
        const v = s.vacancies.find((v) => v.id === vacancy);
        await ok(
          await post("profile.save", {
            clientId: client,
            id: vacancy,
            expected: v.revision,
            requestKey: randomUUID(),
            definition: { ...profile, grossSalary: 24000 },
          }),
        );
        const closed = await pub.GET(
          request("/api/microtalento/publico?token=" + link.split("/").at(-1)),
        );
        assert.equal(closed.ok, false);
        s = await ok(await snapshot());
        await ok(
          await post("profile.confirm", {
            clientId: client,
            id: vacancy,
            expected: s.vacancies[0].revision,
            evidence,
          }),
        );
        s = await ok(await snapshot());
        assert.equal(s.profiles.length, 2);
        assert.deepEqual(
          s.profiles.find((p) => p.id === profile1.id).definition,
          profile,
        );
        assert.ok(
          s.applications.every((a) => a.profile_version_id === profile1.id),
        );
        assert.equal(
          JSON.stringify(
            (await g.db.query("select *from sesiones_evaluacion order by id"))
              .rows,
          ),
          before,
        );
        await assert.rejects(
          g.db.query(
            "update micro_ats_profile_versions set definition='{}'where id=$1",
            [profile1.id],
          ),
          /inmutables/,
        );
      },
    );
    await t.test(
      "avance humano y contratación parcial no cierran una requisición de veinte posiciones",
      async () => {
        let s = await ok(await snapshot());
        const a = s.applications[0];
        await ok(
          await post("application.move", {
            clientId: client,
            id: a.id,
            expected: a.revision,
            stage: "Candidato presentado",
            note: "Decisión humana ficticia",
          }),
        );
        await ok(
          await post("hire.create", {
            clientId: client,
            applicationId: a.id,
            startsAt: "2027-01-04",
            guaranteeEnds: "2027-02-04",
            conditions: "Condiciones ficticias confirmadas solo para QA",
          }),
        );
        s = await ok(await snapshot());
        assert.equal(s.hires.length, 1);
        assert.equal(s.vacancies[0].status, "partially_filled");
        assert.equal(s.metrics.positions - s.metrics.hires, 19);
      },
    );
    await t.test(
      "revocar el rol ATS cierra las rutas antiguas sin ocultar ni cambiar el histórico previo",
      async () => {
        const sessionId = participants[0].sessionId;
        const before = JSON.stringify(
          (await g.db.query("select *from sesiones_evaluacion order by id"))
            .rows,
        );
        const cached = (
          await g.db.query(
            "select pdf_path from sesiones_evaluacion where id=$1",
            [sessionId],
          )
        ).rows[0];
        const oldBattery = (
          await g.db.query(
            "insert into baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas,tiempo_total_min)select reclutador_id,organization_id,workspace_id,'Histórico sintético sin ATS','custom',pruebas,tiempo_total_min from baterias limit 1 returning id",
          )
        ).rows[0].id;
        const oldSession = (
          await g.db.query(
            "insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id)select 'IB-QA-ANTERIOR',id,reclutador_id,organization_id,workspace_id from baterias where id=$1 returning id",
            [oldBattery],
          )
        ).rows[0].id;
        await ok(
          await post(
            "workspace.role.set",
            { userId: ids.professional, role: "administrator", active: false },
            tokens.root,
          ),
        );
        assert.equal(
          (
            await pdf.GET(
              request("/api/evaluaciones/pdf?sessionId=" + sessionId),
            )
          ).status,
          404,
        );
        const denied = (
          await asUser(g.db, ids.professional, (tx) =>
            tx.query("select id from sesiones_evaluacion where id=$1", [
              sessionId,
            ]),
          )
        ).rows;
        assert.deepEqual(denied, []);
        const allowed = (
          await asUser(g.db, ids.professional, (tx) =>
            tx.query("select id from sesiones_evaluacion where id=$1", [
              oldSession,
            ]),
          )
        ).rows;
        assert.equal(allowed.length, 1);
        const stored = (
          await asUser(g.db, ids.professional, (tx) =>
            tx.query(
              "select *from storage.objects where bucket_id='evaluaciones-pdf'and name=$1",
              [cached.pdf_path.slice("evaluaciones-pdf/".length)],
            ),
          )
        ).rows;
        assert.deepEqual(stored, []);
        assert.equal((await ok(await snapshot())).applications.length, 0);
        assert.equal(
          JSON.stringify(
            (
              await g.db.query(
                "select *from sesiones_evaluacion where id<>$1 order by id",
                [oldSession],
              )
            ).rows,
          ),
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
            await pdf.GET(
              request("/api/evaluaciones/pdf?sessionId=" + sessionId),
            )
          ).status,
          200,
        );
      },
    );
  } finally {
    await g.close();
  }
});
