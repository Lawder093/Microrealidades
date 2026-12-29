import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { database } from "./ecosystem-db.mjs";

test("Laboratorio y AEC restringen RPC incluso con privilegios predeterminados permisivos de Supabase", async () => {
  const db = await database("202612170001");
  try {
    await db.exec(
      "alter default privileges in schema public grant execute on functions to anon,authenticated",
    );
    const dir = new URL("../supabase/migrations/", import.meta.url);
    const names = (await readdir(dir))
      .filter((n) => n.endsWith(".sql") && n > "202612170001\uffff")
      .sort();
    const expected = new Set();
    for (const name of names) {
      const sql = await readFile(new URL(name, dir), "utf8");
      for (const match of sql.matchAll(
        /create\s+(?:or\s+replace\s+)?function\s+public\.(micro_(?:research|aec)_\w+)/gi,
      ))
        expected.add(match[1]);
      await db.exec(sql);
    }
    const allowed = new Set([
      "micro_research_enabled",
      "micro_research_access_role",
      "micro_research_can",
      "micro_research_campaign_can",
      "micro_research_version_can",
      "micro_research_command",
      "micro_research_snapshot",
      "micro_research_dataset",
      "micro_research_metrics",
      "micro_research_review_context",
      "micro_research_export_audit",
      "micro_research_analysis_current",
      "micro_research_bank_usage",
      "micro_aec_staff_role",
      "micro_aec_own",
      "micro_aec_state",
      "micro_aec_command",
      "micro_aec_admin_state",
      "micro_aec_editor",
    ]);
    const rows = (
      await db.query(`select p.proname, p.oid::regprocedure::text identity,
   has_function_privilege('anon',p.oid,'EXECUTE') anon,
   has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated,
   has_function_privilege('service_role',p.oid,'EXECUTE') server
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
   and (left(p.proname,15)='micro_research_' or left(p.proname,10)='micro_aec_')`)
    ).rows;
    assert.deepEqual(
      [...new Set(rows.map((row) => row.proname))].sort(),
      [...expected].sort(),
    );
    assert.ok(rows.some((row) => row.proname === "micro_research_public"));
    assert.ok(rows.some((row) => row.proname === "micro_aec_guest_load"));
    for (const row of rows) {
      assert.equal(row.anon, false, row.identity + " debe rechazar anon");
      assert.equal(
        row.authenticated,
        allowed.has(row.proname),
        row.identity + " concesión authenticated explícita",
      );
      assert.equal(
        row.server,
        true,
        row.identity + " disponible para servidor",
      );
    }
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select public.micro_research_public('load','{}')"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select public.micro_aec_guest_load('token')"),
      /permission denied/,
    );
    await db.exec("reset role");
  } finally {
    await db.close();
  }
});
