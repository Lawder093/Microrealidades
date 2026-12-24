import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { asUser, ids } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";
import { syntheticResearch } from "./research-fixtures.mjs";

test("investigación integrada: construir, pilotar, recuperar, analizar y versionar sin alterar Talento", async (t) => {
  const gateway = await evaluationGateway(0);
  Object.assign(process.env, {
    SUPABASE_URL: gateway.origin,
    NEXT_PUBLIC_SUPABASE_URL: gateway.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    RESEARCH_LAB_ENABLED: "true",
    RESEARCH_TOKEN_SECRET: "qa-only-research-key-not-for-production-0001",
  });
  const load = createTsLoader(),
    admin = load("app/api/investigacion/admin/route.ts"),
    publicApi = load("app/api/investigacion/participar/route.ts"),
    caps = load("app/api/investigacion/acceso/route.ts");
  const tokens = Object.fromEntries(
      await Promise.all(
        Object.entries(ids).map(async ([name, id]) => [
          name,
          (await gateway.session(id)).access_token,
        ]),
      ),
    ),
    fixture = syntheticResearch();
  const request = (body, token = tokens.root, path = "") =>
    new Request("http://qa.invalid/api/investigacion/admin" + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin: "http://qa.invalid",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        "content-type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const post = (body, token = tokens.root) => admin.POST(request(body, token)),
    get = (path = "", token = tokens.root) =>
      admin.GET(request(null, token, path));
  const ok = async (response, status = 200) => {
    assert.equal(response.status, status, await response.clone().text());
    return response.json();
  };
  let instrument,
    version,
    campaign,
    invitationToken,
    cookie,
    recovery,
    session,
    revision = 0,
    analysisId;
  const beginKey = randomUUID(),
    progressKey = randomUUID();
  const pub = (action, data = {}, useCookie = cookie) =>
    publicApi.POST(
      new Request("http://qa.invalid/api/investigacion/participar", {
        method: "POST",
        headers: {
          origin: "http://qa.invalid",
          "content-type": "application/json",
          ...(useCookie ? { cookie: useCookie } : {}),
        },
        body: JSON.stringify({
          action,
          slug: campaign?.slug ?? "campana-inexistente",
          ...data,
        }),
      }),
    );
  try {
    await t.test(
      "feature flags y cuentas normales no acceden al módulo ni se autoasignan",
      async () => {
        assert.equal((await get()).status, 403);
        await gateway.db.exec(
          "update micro_research_settings set enabled=true",
        );
        process.env.RESEARCH_LAB_ENABLED = "false";
        assert.equal((await get()).status, 404);
        process.env.RESEARCH_LAB_ENABLED = "true";
        assert.equal((await get("", tokens.professional)).status, 403);
        assert.equal(
          (
            await post(
              {
                action: "access.grant",
                userId: ids.professional,
                role: "investigator",
                active: true,
              },
              tokens.professional,
            )
          ).status,
          403,
        );
        assert.deepEqual(
          await (await caps.GET(request(null, tokens.professional))).json(),
          { allowed: false, role: null },
        );
        await ok(
          await post({
            action: "access.grant",
            userId: ids.professional,
            role: "investigator",
            active: true,
          }),
        );
        await assert.rejects(
          asUser(gateway.db, ids.professional, (tx) =>
            tx.query("select micro_research_public('load','{}')"),
          ),
        );
      },
    );
    await t.test(
      "creación, borradores, versión sellada y banco sin código ejecutable",
      async () => {
        instrument = await ok(
          await post(
            { action: "instrument.create", definition: fixture.definition },
            tokens.professional,
          ),
        );
        const freeze = await ok(
          await post(
            {
              action: "instrument.freeze",
              id: instrument.id,
              expected: 1,
              reason: "Congelar la versión ficticia para QA.",
            },
            tokens.professional,
          ),
        );
        version = freeze.versionId;
        instrument.lockVersion = 2;
        const snapshot = await ok(
          await get("?instrumentId=" + instrument.id, tokens.professional),
        );
        assert.equal(snapshot.versions.length, 1);
        assert.equal(snapshot.versions[0].definition.items.length, 5);
        assert.match(snapshot.versions[0].hash, /^[a-f0-9]{64}$/);
        await assert.rejects(
          gateway.db.query(
            "update micro_research_versions set reason='cambio'where id=$1",
            [version],
          ),
        );
        const bank = await ok(
          await post(
            {
              action: "bank.save",
              id: null,
              expected: 0,
              definition: fixture.definition.items[0],
              reason: "Reactivo sintético de banco.",
              shared: false,
            },
            tokens.professional,
          ),
        );
        assert.equal(bank.version, 1);
        assert.equal(
          (
            await post(
              {
                action: "instrument.create",
                definition: {
                  ...fixture.definition,
                  scoring: { formula: "eval(1)" },
                },
              },
              tokens.professional,
            )
          ).status,
          400,
        );
      },
    );
    await t.test(
      "consentimiento versionado, campaña y bloqueo de datos reales",
      async () => {
        const consent = await ok(
          await post(
            { action: "consent.create", definition: fixture.consent },
            tokens.professional,
          ),
        );
        const configuration = {
          name: "FICTICIO · Campaña QA",
          objective: "Comprobar el ciclo con datos enteramente artificiales.",
          population: "Adultos ficticios de QA",
          modality: "invitation",
          versionIds: [version],
          consentVersionId: consent.id,
          opensAt: new Date(Date.now() - 60000).toISOString(),
          closesAt: new Date(Date.now() + 86400000).toISOString(),
          target: 20,
          retentionDays: 30,
          feedback: "none",
          synthetic: true,
          demographics: [],
        };
        assert.equal(
          (
            await post(
              {
                action: "campaign.create",
                configuration: { ...configuration, synthetic: false },
              },
              tokens.professional,
            )
          ).status,
          400,
        );
        const created = await ok(
          await post(
            { action: "campaign.create", configuration },
            tokens.professional,
          ),
        );
        await ok(
          await post(
            {
              action: "campaign.state",
              campaignId: created.id,
              state: "active",
            },
            tokens.professional,
          ),
        );
        campaign = (
          await ok(await get("", tokens.professional))
        ).campaigns.find((c) => c.id === created.id);
        const invitation = await ok(
          await post(
            {
              action: "invitation.create",
              campaignId: campaign.id,
              label: "Invitación ficticia",
            },
            tokens.professional,
          ),
        );
        const link = await ok(
          await get(
            "?view=invitation&invitationId=" + invitation.id,
            tokens.professional,
          ),
        );
        const again = await ok(
          await get(
            "?view=invitation&invitationId=" + invitation.id,
            tokens.professional,
          ),
        );
        assert.equal(link.link, again.link);
        invitationToken = link.link.split("/").at(-1);
        const qr = await get(
          "?view=qr&invitationId=" + invitation.id,
          tokens.professional,
        );
        assert.equal(qr.status, 200);
        assert.match(await qr.text(), /<svg/);
      },
    );
    await t.test(
      "apertura no consume la invitación; no se entregan claves al participante",
      async () => {
        const landing = await ok(
          await pub("landing", { invitationToken }, null),
        );
        assert.equal(landing.hasRun, false);
        for (const item of landing.instruments[0].items)
          for (const key of [
            "correct",
            "scores",
            "reverse",
            "weight",
            "scoring",
          ])
            assert.equal(key in item, false);
        const openingKey = randomUUID();
        await ok(await pub("open", { invitationToken, openingKey }, null));
        await ok(await pub("open", { invitationToken, openingKey }, null));
        assert.equal(
          (
            await gateway.db.query(
              "select count(*)::int n from micro_research_openings",
            )
          ).rows[0].n,
          1,
        );
        assert.equal(
          (
            await gateway.db.query(
              "select count(*)::int n from micro_research_runs",
            )
          ).rows[0].n,
          0,
        );
        assert.equal(
          (
            await pub(
              "begin",
              {
                invitationToken,
                beginKey,
                adult: false,
                consent: true,
                consentVersionId: campaign.consent_version_id,
              },
              null,
            )
          ).status,
          400,
        );
      },
    );
    await t.test(
      "consentimiento adulto, inicio idempotente y liga no reasignable",
      async () => {
        const body = {
          invitationToken,
          beginKey,
          adult: true,
          consent: true,
          consentVersionId: campaign.consent_version_id,
        };
        const response = await pub("begin", body, null),
          started = await ok(response);
        cookie = response.headers.get("set-cookie").split(";")[0];
        assert.match(response.headers.get("set-cookie"), /HttpOnly/);
        recovery = started.recoveryCode;
        session = started.state.sessions[0].id;
        assert.equal(started.state.campaign.synthetic, true);
        assert.equal(started.state.participantId.includes("@"), false);
        const retried = await ok(await pub("begin", body, null));
        assert.equal(retried.recoveryCode, recovery);
        assert.equal(
          (
            await gateway.db.query(
              "select count(*)::int n from micro_research_runs",
            )
          ).rows[0].n,
          1,
        );
        assert.equal(
          (await pub("begin", { ...body, beginKey: randomUUID() }, null))
            .status,
          409,
        );
        assert.equal((await pub("load", {}, null)).status, 401);
        await ok(await pub("start", { sessionId: session }));
      },
    );
    await t.test(
      "autoguardado, validación, concurrencia y recuperación sin datos personales",
      async () => {
        assert.equal(
          (
            await pub("progress", {
              sessionId: session,
              revision: 0,
              saveKey: randomUUID(),
              responses: { q1: 6 },
            })
          ).status,
          400,
        );
        const body = {
          sessionId: session,
          revision: 0,
          saveKey: progressKey,
          responses: { q1: 5 },
        };
        const saved = await ok(await pub("progress", body));
        revision = saved.revision;
        assert.equal(revision, 1);
        assert.equal((await ok(await pub("progress", body))).revision, 1);
        assert.equal(
          (
            await pub("progress", {
              ...body,
              saveKey: randomUUID(),
              responses: { q1: 4 },
            })
          ).status,
          409,
        );
        assert.equal(
          (await pub("complete", { sessionId: session, revision })).status,
          400,
        );
        const recovered = await pub(
          "recover",
          { recoveryCode: recovery },
          null,
        );
        const state = await ok(recovered);
        assert.equal(state.state.sessions[0].responses.q1, 5);
        cookie = recovered.headers.get("set-cookie").split(";")[0];
        const final = await ok(
          await pub("progress", {
            sessionId: session,
            revision,
            saveKey: randomUUID(),
            responses: fixture.answers,
          }),
        );
        revision = final.revision;
      },
    );
    await t.test(
      "finalizar conserva originales, deriva puntuaciones y no acepta calificación del navegador",
      async () => {
        assert.equal(
          (
            await pub("complete", {
              sessionId: session,
              revision,
              responses: fixture.answers,
            })
          ).status,
          400,
        );
        const completed = await ok(
          await pub("complete", { sessionId: session, revision }),
        );
        assert.equal(completed.state.run.state, "completed");
        assert.deepEqual(completed.state.sessions[0].feedback, []);
        await ok(await pub("complete", { sessionId: session, revision }));
        const row = (
          await gateway.db.query(
            "select results from micro_research_scores where session_id=$1",
            [session],
          )
        ).rows[0];
        assert.deepEqual(row.results.adjusted, {
          q1: 5,
          q2: 5,
          q3: 3,
          q4: 1,
          q5: null,
        });
        await assert.rejects(
          gateway.db.query(
            "update micro_research_responses set value='0'where session_id=$1",
            [session],
          ),
        );
        assert.equal(
          (
            await gateway.db.query(
              "select count(*)::int n from micro_research_scores",
            )
          ).rows[0].n,
          1,
        );
      },
    );
    await t.test(
      "estadísticas, exportaciones autorizadas y decisión de exclusión reversible",
      async () => {
        const metrics = await ok(
          await get("?view=metrics", tokens.professional),
        );
        assert.equal(metrics.totals.completed, 1);
        assert.equal(metrics.totals.started, 1);
        assert.equal(metrics.totals.completionRate, 100);
        const analysis = await ok(
          await post(
            { action: "analyze", campaignId: campaign.id, versionId: version },
            tokens.professional,
          ),
        );
        analysisId = analysis.id;
        assert.equal(analysis.result.nIncluded, 1);
        assert.equal(analysis.result.dimensions[0].alpha, null);
        const duplicate = await ok(
          await post(
            { action: "analyze", campaignId: campaign.id, versionId: version },
            tokens.professional,
          ),
        );
        assert.equal(duplicate.id, analysis.id);
        const exported = await get(
          "?view=export&format=json&campaignId=" +
            campaign.id +
            "&versionId=" +
            version,
          tokens.professional,
        );
        assert.equal(exported.status, 200);
        const data = await exported.json();
        assert.equal(data.rows[0].answers.q1, 5);
        assert.equal("q5" in data.rows[0].answers, false);
        assert.equal(JSON.stringify(data).includes("recovery_hash"), false);
        assert.equal(
          (
            await get(
              "?view=export&format=json&campaignId=" +
                campaign.id +
                "&versionId=" +
                version,
              tokens.registered,
            )
          ).status,
          403,
        );
        await ok(
          await post(
            {
              action: "exclusion.save",
              sessionId: session,
              excluded: true,
              reason: "Exclusión ficticia documentada para verificar el flujo.",
            },
            tokens.professional,
          ),
        );
        assert.equal(
          (
            await ok(
              await post(
                {
                  action: "analyze",
                  campaignId: campaign.id,
                  versionId: version,
                },
                tokens.professional,
              ),
            )
          ).result.nIncluded,
          0,
        );
        await ok(
          await post(
            {
              action: "exclusion.save",
              sessionId: session,
              excluded: false,
              reason:
                "Se revierte la exclusión sintética conservando ambas decisiones.",
            },
            tokens.professional,
          ),
        );
      },
    );
    await t.test(
      "revisión especialista limitada a su versión, sin respuestas ni claves",
      async () => {
        const invitation = await ok(
            await post(
              {
                action: "review.invite",
                instrumentId: instrument.id,
                versionId: version,
                userId: ids.other,
              },
              tokens.professional,
            ),
          ),
          token = invitation.path.split("token=")[1];
        assert.equal(
          (await post({ action: "review.accept", token }, tokens.registered))
            .status,
          403,
        );
        await ok(await post({ action: "review.accept", token }, tokens.other));
        const snapshot = await ok(
          await get("?instrumentId=" + instrument.id, tokens.other),
        );
        assert.equal(snapshot.instrument.canWrite, false);
        for (const item of snapshot.versions[0].definition.items)
          assert.equal("correct" in item, false);
        assert.equal(
          (
            await asUser(gateway.db, ids.other, (tx) =>
              tx.query("select * from micro_research_versions"),
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await post(
              {
                action: "analyze",
                campaignId: campaign.id,
                versionId: version,
              },
              tokens.other,
            )
          ).status,
          404,
        );
        const { expertCriteria } = load("lib/research/schema.ts"),
          ratings = Object.fromEntries(
            fixture.definition.items.map((i) => [
              i.id,
              Object.fromEntries(expertCriteria.map((c) => [c, 4])),
            ]),
          );
        await ok(
          await post(
            {
              action: "review.save",
              versionId: version,
              ratings,
              notes: "Valoración ficticia.",
            },
            tokens.other,
          ),
        );
        assert.equal(
          (
            await ok(
              await get("?instrumentId=" + instrument.id, tokens.professional),
            )
          ).reviews.length,
          1,
        );
      },
    );
    await t.test(
      "nueva versión y edición concurrente no cambian aplicaciones anteriores",
      async () => {
        const before = (
            await gateway.db.query(
              "select definition,definition_hash from micro_research_versions where id=$1",
              [version],
            )
          ).rows[0],
          scores = (
            await gateway.db.query("select * from micro_research_scores")
          ).rows;
        const edited = structuredClone(fixture.definition);
        edited.items[0].prompt =
          "Enunciado ficticio revisado para una versión nueva.";
        const results = await Promise.all(
          [1, 2].map(() =>
            post(
              {
                action: "instrument.save",
                id: instrument.id,
                expected: 2,
                definition: edited,
              },
              tokens.professional,
            ),
          ),
        );
        assert.equal(results.filter((r) => r.status === 200).length, 1);
        assert.equal(results.filter((r) => r.status === 409).length, 1);
        const newer = await ok(
          await post(
            {
              action: "instrument.freeze",
              id: instrument.id,
              expected: 3,
              reason:
                "Segunda versión sintética sin cambiar el pilotaje previo.",
            },
            tokens.professional,
          ),
        );
        assert.equal(newer.version, 2);
        assert.deepEqual(
          (
            await gateway.db.query(
              "select definition,definition_hash from micro_research_versions where id=$1",
              [version],
            )
          ).rows[0],
          before,
        );
        assert.deepEqual(
          (await gateway.db.query("select * from micro_research_scores")).rows,
          scores,
        );
      },
    );
    await t.test(
      "campañas abiertas y privadas distinguen enlaces compartidos de invitaciones individuales",
      async () => {
        const base = { ...campaign.configuration };
        for (const modality of ["open", "private"]) {
          const created = await ok(
            await post(
              {
                action: "campaign.create",
                configuration: {
                  ...base,
                  name: "FICTICIO · Modalidad " + modality,
                  modality,
                },
              },
              tokens.professional,
            ),
          );
          await ok(
            await post(
              {
                action: "campaign.state",
                campaignId: created.id,
                state: "active",
              },
              tokens.professional,
            ),
          );
          const row = (
              await ok(await get("", tokens.professional))
            ).campaigns.find((c) => c.id === created.id),
            link = (
              await ok(
                await get(
                  "?view=invitation&campaignId=" + row.id,
                  tokens.professional,
                ),
              )
            ).link,
            access =
              modality === "private"
                ? { privateToken: link.split("/").at(-1) }
                : {};
          if (modality === "private")
            assert.equal(
              (await pub("landing", { slug: row.slug }, null)).status,
              403,
            );
          const opened = await ok(
            await pub("landing", { slug: row.slug, ...access }, null),
          );
          assert.equal(opened.hasRun, false);
          for (let n = 0; n < 2; n++)
            await ok(
              await pub(
                "begin",
                {
                  slug: row.slug,
                  ...access,
                  beginKey: randomUUID(),
                  adult: true,
                  consent: true,
                  consentVersionId: row.consent_version_id,
                },
                null,
              ),
            );
          assert.equal(
            (
              await gateway.db.query(
                "select count(*)::int n from micro_research_runs where campaign_id=$1",
                [row.id],
              )
            ).rows[0].n,
            2,
          );
        }
      },
    );
    await t.test(
      "consentimientos revisados y borradores de expertos no cambian versiones ni acuerdos previos",
      async () => {
        const before = (
          await gateway.db.query(
            "select * from micro_research_consent_versions where id=$1",
            [campaign.consent_version_id],
          )
        ).rows[0];
        const next = await ok(
          await post(
            {
              action: "consent.create",
              definition: {
                ...fixture.consent,
                title: "FICTICIO · Consentimiento revisado",
              },
              previousId: before.id,
            },
            tokens.professional,
          ),
        );
        assert.equal(next.version, 2);
        assert.deepEqual(
          (
            await gateway.db.query(
              "select * from micro_research_consent_versions where id=$1",
              [before.id],
            )
          ).rows[0],
          before,
        );
        const latest = (
          await ok(
            await get("?instrumentId=" + instrument.id, tokens.professional),
          )
        ).versions[0];
        assert.notEqual(latest.id, version);
        assert.equal(
          (
            await post(
              {
                action: "review.save",
                versionId: latest.id,
                ratings: {},
                notes: "Sin permiso de esta nueva versión.",
                final: false,
              },
              tokens.other,
            )
          ).status,
          403,
        );
        const expert = await ok(
          await get("?instrumentId=" + instrument.id, tokens.other),
        );
        assert.deepEqual(
          expert.versions.map((v) => v.id),
          [version],
        );
        await ok(
          await post(
            {
              action: "review.save",
              versionId: version,
              ratings: { q1: { clarity: 1 } },
              notes: "Borrador parcial que no integra indicadores.",
              final: false,
            },
            tokens.other,
          ),
        );
        const visible = await ok(
          await get("?instrumentId=" + instrument.id, tokens.professional),
        );
        assert.equal(visible.reviewSummaries[version][0].criteria[0].n, 1);
        assert.equal(visible.reviewSummaries[latest.id][0].criteria[0].n, 0);
      },
    );
    await t.test(
      "colaboración de investigación requiere habilitación general y conserva separación de roles",
      async () => {
        assert.equal(
          (
            await post(
              {
                action: "collaborator.set",
                instrumentId: instrument.id,
                userId: ids.registered,
                active: true,
              },
              tokens.professional,
            )
          ).status,
          403,
        );
        await ok(
          await post({
            action: "access.grant",
            userId: ids.registered,
            role: "investigator",
            active: true,
          }),
        );
        await ok(
          await post(
            {
              action: "collaborator.set",
              instrumentId: instrument.id,
              userId: ids.registered,
              active: true,
            },
            tokens.professional,
          ),
        );
        assert.equal(
          (
            await ok(
              await get("?instrumentId=" + instrument.id, tokens.registered),
            )
          ).instrument.canWrite,
          true,
        );
        await ok(
          await post({
            action: "access.grant",
            userId: ids.registered,
            role: "reviewer",
            active: true,
          }),
        );
        assert.equal(
          (
            await ok(
              await get("?instrumentId=" + instrument.id, tokens.registered),
            )
          ).instrument.canWrite,
          false,
        );
        await ok(
          await post({
            action: "access.grant",
            userId: ids.registered,
            role: "reviewer",
            active: false,
          }),
        );
      },
    );
    await t.test(
      "los filtros de actividad acotan invitaciones y aperturas por periodo y versión",
      async () => {
        const absent = await ok(
          await get(
            "?view=metrics&from=2099-01-01T00%3A00%3A00.000Z",
            tokens.professional,
          ),
        );
        assert.equal(absent.invitations, 0);
        assert.equal(absent.openings, 0);
        assert.equal(absent.totals.started, 0);
        const versions = (
          await ok(
            await get("?instrumentId=" + instrument.id, tokens.professional),
          )
        ).versions;
        const latest = await ok(
          await get(
            "?view=metrics&versionId=" + versions[0].id,
            tokens.professional,
          ),
        );
        assert.equal(latest.invitations, 0);
        assert.equal(latest.openings, 0);
      },
    );
    await t.test(
      "evidencia, ficha pública y vínculo editorial conservan revisión y privacidad",
      async () => {
        const snapshot = await ok(
            await get("?instrumentId=" + instrument.id, tokens.professional),
          ),
          latest = snapshot.versions[0],
          publication = {
            action: "instrument.publish",
            id: instrument.id,
            versionId: latest.id,
            expected: snapshot.instrument.lockVersion,
            reason:
              "Revisión ficticia para comprobar la publicación controlada, sin atribuir validez ni evidencia clínica a este material.",
          };
        assert.equal(
          (await post(publication, tokens.professional)).status,
          403,
        );
        await ok(await post(publication));
        const publicSlug = (
            await ok(await get("?instrumentId=" + instrument.id))
          ).instruments.find((i) => i.id === instrument.id).publicSlug,
          rest = load("lib/supabase-rest.ts").supabaseRest;
        const summary = await rest("rpc/micro_research_public_links", {
          method: "POST",
          body: JSON.stringify({ p_post: null, p_slug: publicSlug }),
        });
        assert.equal(summary.summary.experimental, true);
        assert.equal("items" in summary.summary, false);
        assert.equal("scoring" in summary.summary, false);
        await ok(
          await post(
            {
              action: "evidence.add",
              instrumentId: instrument.id,
              versionId: latest.id,
              kind: "method",
              title: "FICTICIO · Decisión de QA",
              body: "Esta nota sintética comprueba la conservación de evidencia metodológica versionada.",
              reference:
                "Material ficticio; no constituye evidencia científica.",
            },
            tokens.professional,
          ),
        );
        const article = (
          await gateway.db.query(
            "insert into blog_posts(slug,title,excerpt,body,category,categories,author_name,is_published,review_status,published_at)values('pilotaje-ficticio-qa','FICTICIO · Artículo de QA','Resumen ficticio','Contenido de pruebas sin datos personales','Psicología',array['Psicología'],'Equipo ficticio',true,'published',now())returning id",
          )
        ).rows[0];
        const open = (
          await ok(await get("", tokens.professional))
        ).campaigns.find((c) => c.configuration.modality === "open");
        assert.equal(
          (
            await post(
              {
                action: "publication.link",
                campaignId: open.id,
                postId: article.id,
              },
              tokens.professional,
            )
          ).status,
          403,
        );
        await ok(
          await post({
            action: "publication.link",
            campaignId: open.id,
            postId: article.id,
          }),
        );
        const links = () =>
          rest("rpc/micro_research_public_links", {
            method: "POST",
            body: JSON.stringify({ p_post: article.id, p_slug: null }),
          });
        assert.equal((await links()).length, 1);
        await ok(
          await post({
            action: "campaign.state",
            campaignId: open.id,
            state: "closed",
          }),
        );
        assert.deepEqual(await links(), []);
      },
    );
    await t.test(
      "revocación de consentimiento excluye análisis futuros y mantiene trazabilidad",
      async () => {
        process.env.RESEARCH_LAB_ENABLED = "false";
        await gateway.db.exec(
          "update micro_research_settings set enabled=false",
        );
        await ok(await pub("withdraw", { recoveryCode: recovery }, null));
        assert.equal(
          (
            await gateway.db.query(
              "select state from micro_research_runs where campaign_id=$1",
              [campaign.id],
            )
          ).rows[0].state,
          "withdrawn",
        );
        assert.equal(
          (
            await gateway.db.query(
              "select count(*)::int n from micro_research_responses",
            )
          ).rows[0].n,
          5,
        );
        process.env.RESEARCH_LAB_ENABLED = "true";
        await gateway.db.exec(
          "update micro_research_settings set enabled=true",
        );
        assert.equal(
          (await get("?view=analysis&id=" + analysisId, tokens.professional))
            .status,
          404,
        );
        await ok(
          await post({
            action: "access.grant",
            userId: ids.professional,
            role: "investigator",
            active: false,
          }),
        );
        assert.equal((await get("", tokens.professional)).status, 403);
      },
    );
  } finally {
    await gateway.close();
  }
});
