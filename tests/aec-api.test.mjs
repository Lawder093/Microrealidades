import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { ids, asUser } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";
import { syntheticAec } from "./aec-fixtures.mjs";
test("AEC: versiones, 50 actividades, cuatro casos, permisos y aislamiento formativo", async (t) => {
  const g = await evaluationGateway(0);
  Object.assign(process.env, {
    SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    AEC_COURSE_ENABLED: "true",
  });
  const load = createTsLoader(),
    api = load("app/api/aec/route.ts"),
    schema = load("lib/aec/schema.ts"),
    course = syntheticAec(),
    tokens = Object.fromEntries(
      await Promise.all(
        Object.entries(ids).map(async ([k, id]) => [
          k,
          (await g.session(id)).access_token,
        ]),
      ),
    );
  const request = (body, token = tokens.registered, query = "") =>
      new Request("http://qa.invalid/api/aec" + query, {
        method: body ? "POST" : "GET",
        headers: {
          authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
    get = (query = "", token = tokens.registered) =>
      api.GET(request(null, token, query)),
    post = (body, token = tokens.registered) => api.POST(request(body, token)),
    ok = async (r) => {
      assert.equal(r.status, 200, await r.clone().text());
      return r.json();
    };
  let state, record;
  try {
    await t.test(
      "sin fuente, sin activación y sin privilegios por cuenta normal",
      async () => {
        assert.equal((await ok(await get("?view=status"))).sourceReady, false);
        assert.equal(
          (await post({ action: "activate", enabled: true })).status,
          403,
        );
        assert.equal(
          (await post({ action: "activate", enabled: true }, tokens.root))
            .status,
          400,
        );
        assert.equal((await post({ action: "enroll" })).status, 400);
        assert.equal(
          schema.courseDefinition.safeParse({
            ...course,
            modules: course.modules.slice(1),
          }).success,
          false,
        );
        await ok(
          await post(
            {
              action: "release.publish",
              definition: course,
              rightsConfirmed: true,
            },
            tokens.root,
          ),
        );
        await ok(
          await post({ action: "activate", enabled: true }, tokens.root),
        );
        state = await ok(await post({ action: "enroll" }));
        record = state.enrollment.id;
        assert.equal(state.userId, ids.registered);
        assert.equal(
          state.course.modules.flatMap((m) => m.questions).length,
          50,
        );
        for (const q of state.course.modules.flatMap((m) => m.questions)) {
          assert.equal("correct" in q, false);
          assert.equal("feedback" in q, false);
        }
      },
    );
    await t.test(
      "RLS y URL directa bloquean edición, respuestas ajenas y saltos de protección",
      async () => {
        assert.equal((await get("?view=admin")).status, 403);
        assert.equal(
          (
            await post({
              action: "select",
              enrollmentId: record,
              community: "ronda",
            })
          ).status,
          400,
        );
        const last = course.modules[5].questions[0];
        assert.equal(
          (
            await post({
              action: "attempt",
              enrollmentId: record,
              itemId: last.id,
              response: last.correct,
              requestKey: randomUUID(),
            })
          ).status,
          400,
        );
        await assert.rejects(
          asUser(g.db, ids.registered, (tx) =>
            tx.query(
              "insert into micro_aec_mastery(enrollment_id,item_id)values($1,'inventado')",
              [record],
            ),
          ),
        );
        assert.equal(
          (
            await asUser(g.db, ids.other, (tx) =>
              tx.query("select *from micro_aec_enrollments"),
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await asUser(g.db, ids.registered, (tx) =>
              tx.query("select *from micro_aec_releases"),
            )
          ).rows.length,
          0,
        );
      },
    );
    await t.test(
      "retroalimentación y guardado idempotente sin penalización ni pérdida",
      async () => {
        const q = course.modules[0].questions[0],
          wrong = await ok(
            await post({
              action: "attempt",
              enrollmentId: record,
              itemId: q.id,
              response: "a",
              requestKey: randomUUID(),
            }),
          );
        assert.equal(wrong.understood, false);
        assert.match(wrong.feedback, /vuelve/);
        const body = {
          action: "attempt",
          enrollmentId: record,
          itemId: q.id,
          response: q.correct,
          requestKey: randomUUID(),
        };
        assert.equal((await ok(await post(body))).understood, true);
        await ok(await post(body));
        assert.equal(
          (await g.db.query("select count(*)::int n from micro_aec_attempts"))
            .rows[0].n,
          2,
        );
        assert.equal((await ok(await get())).mastered.length, 1);
      },
    );
    await t.test(
      "tronco completo, cinco actividades de protección y permanencia al retomar",
      async () => {
        for (const m of course.modules.filter((m) => m.community === null)) {
          for (const q of m.questions) {
            if (m.id === "proteccion" && q.id === m.questions.at(-1).id) {
              const next = course.modules.find(
                (lesson) => lesson.id === "servicio",
              ).questions[0];
              assert.equal(
                (
                  await post({
                    action: "attempt",
                    enrollmentId: record,
                    itemId: next.id,
                    response: next.correct,
                    requestKey: randomUUID(),
                  })
                ).status,
                400,
              );
              assert.equal(
                (
                  await post({
                    action: "select",
                    enrollmentId: record,
                    community: "ronda",
                  })
                ).status,
                400,
              );
            }
            assert.equal(schema.answerIsCorrect(q, q.correct), true);
            assert.equal(
              (
                await ok(
                  await post({
                    action: "attempt",
                    enrollmentId: record,
                    itemId: q.id,
                    response: q.correct,
                    requestKey: randomUUID(),
                  }),
                )
              ).understood,
              true,
            );
          }
        }
        state = await ok(await get());
        assert.equal(state.mastered.length, 18);
        assert.equal(
          (
            await g.db.query(
              "select count(*)::int n from micro_aec_mastery where item_id like 'proteccion-%'",
            )
          ).rows[0].n,
          5,
        );
      },
    );
    await t.test(
      "cuatro rutas completas, 50 reactivos, casos versionados y revisión humana",
      async () => {
        for (const community of ["ronda", "manada", "tropa", "clan"]) {
          await ok(
            await post({ action: "select", enrollmentId: record, community }),
          );
          for (const m of course.modules.filter(
            (m) => m.community === community,
          ))
            for (const q of m.questions)
              await ok(
                await post({
                  action: "attempt",
                  enrollmentId: record,
                  itemId: q.id,
                  response: q.correct,
                  requestKey: randomUUID(),
                }),
              );
          const body = {
            action: "case.submit",
            enrollmentId: record,
            community,
            expected: 0,
            requestKey: randomUUID(),
            reflection:
              "Reflexión ficticia de QA para comprobar el registro educativo. No corresponde a personas ni situaciones reales.",
            criteria: { contexto: true, limites: true },
          };
          await ok(await post(body));
          await ok(await post(body));
        }
        state = await ok(await get());
        assert.equal(state.mastered.length, 50);
        assert.equal(state.cases.length, 4);
        assert.equal(state.enrollment.selected.length, 4);
        assert.ok(state.cases.every((k) => k.status === "pending"));
        await ok(
          await post(
            {
              action: "staff.grant",
              userId: ids.other,
              role: "reviewer",
              active: true,
            },
            tokens.root,
          ),
        );
        const panel = await ok(await get("?view=admin", tokens.other));
        assert.equal(panel.participants.length, 1);
        assert.equal(panel.participants[0].specializations.length, 4);
        assert.equal(
          (
            await post(
              { action: "assign", enrollmentId: record, community: "clan" },
              tokens.other,
            )
          ).status,
          403,
        );
        await ok(
          await post(
            {
              action: "case.review",
              caseId: state.cases[0].id,
              status: "changes_requested",
              review:
                "Observación ficticia para mejorar la reflexión educativa.",
            },
            tokens.other,
          ),
        );
        const next = await ok(
          await post({
            action: "case.submit",
            enrollmentId: record,
            community: state.cases[0].community,
            expected: 1,
            requestKey: randomUUID(),
            reflection:
              "Segunda reflexión ficticia revisada para QA. Conserva la primera y no utiliza datos de personas.",
            criteria: { contexto: true, limites: true },
          }),
        );
        assert.ok(next.id);
        assert.equal((await ok(await get())).cases.length, 5);
      },
    );
    await t.test(
      "versiones nuevas no sobrescriben registros y exportación no certifica",
      async () => {
        const before = (await g.db.query("select *from micro_aec_mastery"))
          .rows;
        await ok(
          await post(
            {
              action: "release.publish",
              definition: { ...course, version: "0.0.2" },
              rightsConfirmed: true,
            },
            tokens.root,
          ),
        );
        assert.deepEqual(
          (await g.db.query("select *from micro_aec_mastery")).rows,
          before,
        );
        const exported = await ok(await get("?view=export"));
        assert.equal(exported.kind, "registro_formativo_no_certificacion");
        assert.equal(exported.course.version, "0.0.1");
        assert.equal(exported.mastered.length, 50);
        await assert.rejects(
          g.db.query("update micro_aec_releases set version='manipulado'"),
        );
        process.env.AEC_COURSE_ENABLED = "false";
        assert.equal((await get()).status, 404);
        assert.equal((await get("?view=export")).status, 200);
      },
    );
  } finally {
    await g.close();
  }
});
