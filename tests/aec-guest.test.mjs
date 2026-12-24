import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { ids, asUser } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";
const pilot = JSON.parse(
  await readFile(
    new URL("../content/aec/course.json", import.meta.url),
    "utf8",
  ),
);
test("AEC piloto: contenido real adaptado, 50 actividades, referencias y cuatro casos", async () => {
  const load = createTsLoader(),
    schema = load("lib/aec/schema.ts");
  assert.equal(schema.courseDefinition.safeParse(pilot).success, true);
  assert.equal(pilot.modules.flatMap((m) => m.questions).length, 50);
  assert.equal(pilot.cases.length, 4);
  assert.equal(pilot.reviewStatus, "pilot");
  assert.doesNotMatch(
    JSON.stringify(pilot),
    /Alternativa [ABC] ficticia|Actividad historia 0/,
  );
  const provenance = await readFile(
    new URL(
      "../content/aec/AEC_Piloto_Adaptacion_Documental.md",
      import.meta.url,
    ),
  );
  assert.equal(
    pilot.sourceSha256,
    createHash("sha256").update(provenance).digest("hex"),
  );
});
test("AEC sin cuenta: aislamiento, persistencia, edición y versiones conservadas", async (t) => {
  const g = await evaluationGateway(0),
    origin = "https://qa.invalid";
  Object.assign(process.env, {
    SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    AEC_FORCE_LOCAL: "false",
  });
  const load = createTsLoader(),
    api = load("app/api/aec/participante/route.ts"),
    editor = load("app/api/aec/editor/route.ts"),
    engine = load("lib/aec/learning.ts"),
    root = await g.session(ids.root),
    normal = await g.session(ids.registered);
  const request = (
    body,
    cookie = "",
    token = "",
    url = "/api/aec/participante",
    o = origin,
  ) =>
    new Request(origin + url, {
      method: body ? "POST" : "GET",
      headers: {
        origin: o,
        "Content-Type": "application/json",
        ...(cookie ? { cookie } : {}),
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const ok = async (r) => {
    assert.equal(r.status, 200, await r.clone().text());
    return r.json();
  };
  const edit = async (body) =>
    ok(
      await editor.POST(
        request(body, "", root.access_token, "/api/aec/editor"),
      ),
    );
  let first, second, cookie, cookie2, state, editorState;
  const command = async (cmd) => {
    const response = await api.POST(
      request(
        {
          action: "command",
          expected: state.record.revision,
          command: { requestKey: randomUUID(), ...cmd },
        },
        cookie,
      ),
    );
    state = await ok(response);
    return state;
  };
  try {
    await t.test(
      "el editor exige Micro ID autorizado; publicar no altera versiones previas",
      async () => {
        assert.equal(
          (await editor.GET(request(null, "", "", "/api/aec/editor"))).status,
          401,
        );
        assert.equal(
          (
            await editor.GET(
              request(null, "", normal.access_token, "/api/aec/editor"),
            )
          ).status,
          403,
        );
        editorState = await edit({
          action: "save",
          expected: 0,
          definition: pilot,
        });
        editorState = await edit({
          action: "publish",
          expected: editorState.draft.revision,
          definition: pilot,
          rightsConfirmed: true,
        });
        assert.equal(editorState.published.definition.version, "1.1.0");
      },
    );
    await t.test(
      "nombre único como campo, nombres duplicados y sesión privada sin crear cuentas",
      async () => {
        const usersBefore = (
          await g.db.query("select count(*)::int n from auth.users")
        ).rows[0].n;
        const landing = await api.GET(request());
        assert.equal(landing.status, 200);
        assert.match(landing.headers.get("set-cookie"), /HttpOnly/);
        assert.match(landing.headers.get("set-cookie"), /Secure/);
        cookie = landing.headers.get("set-cookie").split(";")[0];
        const publicData = await landing.json();
        assert.equal(publicData.mode, "remote");
        for (const q of publicData.course.modules.flatMap((m) => m.questions)) {
          assert.equal("correct" in q, false);
          assert.equal("feedback" in q, false);
        }
        assert.equal(
          (
            await api.POST(
              request(
                {
                  action: "start",
                  name: "Participante Ficticio QA",
                  email: "no@example.invalid",
                },
                cookie,
              ),
            )
          ).status,
          400,
        );
        state = first = await ok(
          await api.POST(
            request(
              { action: "start", name: "Participante Ficticio QA" },
              cookie,
            ),
          ),
        );
        const l2 = await api.GET(request());
        cookie2 = l2.headers.get("set-cookie").split(";")[0];
        second = await ok(
          await api.POST(
            request({ action: "start", name: first.record.name }, cookie2),
          ),
        );
        assert.notEqual(first.record.id, second.record.id);
        assert.equal(
          (await g.db.query("select count(*)::int n from auth.users")).rows[0]
            .n,
          usersBefore,
        );
        assert.equal(
          (await ok(await api.GET(request(null, cookie)))).record.id,
          first.record.id,
        );
      },
    );
    await t.test(
      "sin exposición pública, sin acceso por UUID y sin RPC directa de visitantes",
      async () => {
        await assert.rejects(
          g.db.transaction(async (tx) => {
            await tx.exec("set local role anon");
            await tx.query("select micro_aec_guest_load($1)", ["0".repeat(64)]);
          }),
        );
        assert.equal(
          (
            await asUser(g.db, ids.registered, (tx) =>
              tx.query("select *from micro_aec_guests"),
            )
          ).rows.length,
          0,
        );
        const other = await ok(
          await api.GET(
            request(
              null,
              cookie2,
              "",
              "/api/aec/participante?participantId=" + first.record.id,
            ),
          ),
        );
        assert.equal(other.record.id, second.record.id);
        const stranger = await ok(
          await api.GET(request(null, "mr_aec_learning=" + first.record.id)),
        );
        assert.equal(stranger.record, null);
        assert.equal(
          (
            await api.POST(
              request(
                { action: "reset" },
                cookie,
                "",
                "/api/aec/participante",
                "https://evil.invalid",
              ),
            )
          ).status,
          403,
        );
      },
    );
    await t.test(
      "prerrequisitos, reintento idempotente y conflicto entre pestañas",
      async () => {
        assert.equal(
          (
            await api.POST(
              request(
                {
                  action: "command",
                  expected: state.record.revision,
                  command: {
                    action: "select",
                    community: "ronda",
                    requestKey: randomUUID(),
                  },
                },
                cookie,
              ),
            )
          ).status,
          400,
        );
        await command({ action: "next" });
        const q = pilot.modules[0].questions[0],
          body = {
            action: "command",
            expected: state.record.revision,
            command: {
              action: "attempt",
              itemId: q.id,
              response: q.options.find((o) => o.id !== q.correct).id,
              requestKey: randomUUID(),
            },
          };
        const before = (
          await g.db.query("select count(*)::int n from micro_aec_guest_events")
        ).rows[0].n;
        state = await ok(await api.POST(request(body, cookie)));
        assert.equal(state.grade.understood, false);
        await ok(await api.POST(request(body, cookie)));
        assert.equal(
          (
            await g.db.query(
              "select count(*)::int n from micro_aec_guest_events",
            )
          ).rows[0].n,
          before + 1,
        );
        assert.equal(
          (
            await api.POST(
              request(
                { ...body, command: { ...body.command, response: q.correct } },
                cookie,
              ),
            )
          ).status,
          409,
        );
        assert.equal(
          (
            await api.POST(
              request(
                {
                  action: "command",
                  expected: body.expected,
                  command: { action: "next", requestKey: randomUUID() },
                },
                cookie,
              ),
            )
          ).status,
          409,
        );
        assert.equal(
          (
            await api.POST(
              request(
                {
                  action: "command",
                  expected: state.record.revision,
                  command: { action: "next", requestKey: randomUUID() },
                },
                cookie,
              ),
            )
          ).status,
          400,
        );
      },
    );
    async function traverse() {
      for (let steps = 0; steps < 120; steps++) {
        const p = state.record.position;
        if (["communities", "case", "complete"].includes(p.stage)) return;
        const m = pilot.modules.find((m) => m.id === p.moduleId);
        if (p.stage === "lesson") await command({ action: "next" });
        else {
          const q = m.questions.find((q) => q.id === p.itemId);
          if (m.id === "proteccion" && q.id === m.questions.at(-1).id)
            assert.equal(engine.commonComplete(pilot, state.record), false);
          await command({
            action: "attempt",
            itemId: q.id,
            response: q.correct,
          });
          await command({ action: "next" });
        }
      }
      throw Error("El recorrido no terminó");
    }
    await t.test(
      "18 comunes, ocho por comunidad y cuatro casos completos sin autenticación",
      async () => {
        await traverse();
        assert.equal(state.record.mastered.length, 18);
        for (const community of ["ronda", "manada", "tropa", "clan"]) {
          await command({ action: "select", community });
          await traverse();
          assert.equal(state.record.position.stage, "case");
          const c = pilot.cases.find((c) => c.community === community);
          await command({
            action: "case.submit",
            community,
            reflection:
              "Reflexión ficticia de QA: escucharía a la comunidad, ofrecería apoyos y comunicaría los límites al equipo educativo, sin datos personales.",
            finalReflection: "Aprendí a acompañar sin sustituir la autonomía.",
            criteria: Object.fromEntries(c.criteria.map((k) => [k.id, true])),
          });
          assert.equal(state.record.position.stage, "complete");
          if (community !== "clan") await command({ action: "communities" });
        }
        assert.equal(state.record.mastered.length, 50);
        assert.equal(state.record.completedModules.length, 14);
        assert.equal(state.record.cases.length, 4);
        assert.ok(state.record.completedAt);
        const restored = await ok(await api.GET(request(null, cookie)));
        assert.deepEqual(restored.record.mastered, state.record.mastered);
      },
    );
    await t.test(
      "editor revisa casos; nueva versión conserva respuestas y contenido del participante anterior",
      async () => {
        editorState = await ok(
          await editor.GET(
            request(null, "", root.access_token, "/api/aec/editor"),
          ),
        );
        assert.equal(editorState.participants.length, 2);
        const c = state.record.cases[0];
        editorState = await edit({
          action: "review",
          participantId: state.record.id,
          caseId: c.id,
          expected: state.record.revision,
          review:
            "Revisión educativa ficticia de QA. Se reconocen apoyos y límites; no se emite certificación.",
        });
        const revised = await ok(await api.GET(request(null, cookie)));
        assert.match(revised.record.cases[0].review, /Revisión educativa/);
        const next = structuredClone(pilot);
        next.version = "1.1.1";
        next.modules[0].questions[0].prompt =
          "Pregunta revisada de QA sin cambiar registros previos";
        editorState = await edit({
          action: "save",
          expected: editorState.draft.revision,
          definition: next,
        });
        await edit({
          action: "publish",
          expected: editorState.draft.revision,
          definition: next,
          rightsConfirmed: true,
        });
        const old = await ok(await api.GET(request(null, cookie)));
        assert.equal(old.course.version, "1.1.0");
        assert.equal(
          old.course.modules[0].questions[0].prompt,
          pilot.modules[0].questions[0].prompt,
        );
        assert.equal(old.record.mastered.length, 50);
        const fresh = await ok(await api.GET(request()));
        assert.equal(fresh.course.version, "1.1.1");
      },
    );
    await t.test(
      "alternativa local no registra nombres remotos ni entrega claves de respuesta",
      async () => {
        process.env.AEC_FORCE_LOCAL = "true";
        const before = (
          await g.db.query("select count(*)::int n from micro_aec_guests")
        ).rows[0].n;
        const local = await ok(await api.GET(request()));
        assert.equal(local.mode, "local");
        assert.equal(local.record, null);
        const q = pilot.modules[0].questions[0];
        const result = await ok(
          await api.POST(
            request({
              action: "grade",
              releaseId: local.releaseId,
              itemId: q.id,
              response: q.correct,
            }),
          ),
        );
        assert.equal(result.grade.understood, true);
        assert.equal(
          (await g.db.query("select count(*)::int n from micro_aec_guests"))
            .rows[0].n,
          before,
        );
      },
    );
  } finally {
    delete process.env.AEC_FORCE_LOCAL;
    await g.close();
  }
});
