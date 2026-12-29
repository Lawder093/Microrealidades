import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
} from "./ecosystem-gateway.mjs";
import { asUser, ids, assignAccess } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";
export async function atsFixture({
  port = 0,
  origin = "http://qa.invalid",
} = {}) {
  const g = await evaluationGateway(port, origin);
  Object.assign(process.env, {
    SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_URL: g.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    MICROTALENTO_ATS_ENABLED: "true",
    MICROTALENTO_ATS_TOKEN_SECRET:
      "synthetic-ats-key-for-tests-only-000000000000000000000",
  });
  const load = createTsLoader(),
    api = load("app/api/microtalento/ats/route.ts"),
    pub = load("app/api/microtalento/publico/route.ts"),
    documents = load("app/api/microtalento/documentos/route.ts");
  const cmd = async (action, data) =>
    (
      await asUser(g.db, ids.root, (tx) =>
        tx.query("select micro_admin_command($1,$2) result", [
          action,
          JSON.stringify(data),
        ]),
      )
    ).rows[0].result;
  const org = await cmd("organization.create", { name: "Agencia ficticia QA" });
  await g.db.query(
    "insert into micro_memberships(organization_id,user_id,role)values($1,$2,'institution_admin')",
    [org.id, ids.root],
  );
  await g.db.query(
    "insert into micro_workspace_memberships(workspace_id,user_id)values($1,$2)",
    [org.workspace_id, ids.root],
  );
  for (const name of ["professional", "other", "registered"])
    await cmd("membership.set", {
      organization_id: org.id,
      workspace_id: org.workspace_id,
      email: name + "@example.invalid",
      role: "professional",
    });
  await cmd("contract.create", {
    organization_id: org.id,
    kind: "trial",
    modules: ["microtalento"],
  });
  for (const name of ["professional", "other", "registered"])
    await assignAccess(g.db, org.workspace_id, ids[name]);
  const tokens = Object.fromEntries(
    await Promise.all(
      Object.entries(ids).map(async ([name, id]) => [
        name,
        (await g.session(id)).access_token,
      ]),
    ),
  );
  const req = (path, body, token = tokens.professional) =>
    new Request(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin,
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "x-microhub-workspace": org.workspace_id,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const ok = async (r) => {
    if (!r.ok) throw Error(r.status + ": " + (await r.clone().text()));
    return r.json();
  };
  const post = (action, data, token) =>
    api.POST(req("/api/microtalento/ats", { action, data }, token));
  await ok(
    await post(
      "settings.save",
      {
        enabled: true,
        notice:
          "Aviso ficticio exclusivo de pruebas. No utilizar datos reales en este entorno.",
        noticeVersion: "qa-pilot-1",
      },
      tokens.root,
    ),
  );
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
  return { g, load, api, pub, documents, cmd, org, ids, tokens, req, ok, post };
}
