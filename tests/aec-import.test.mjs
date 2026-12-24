import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { syntheticAec } from "./aec-fixtures.mjs";

test("AEC: importación literal sin ejecutar el HTML ni sobrescribir archivos", async () => {
  const dir = await mkdtemp(join(tmpdir(), "aec-import-"));
  const source = join(dir, "original.html"),
    target = join(dir, "curso.json");
  const invoke = () =>
    spawnSync(
      process.execPath,
      ["scripts/aec/import-prototype.mjs", source, target],
      { encoding: "utf8" },
    );
  try {
    const html = Buffer.from(
      "<!doctype html><meta charset=utf-8><script>throw new Error('NO EJECUTAR'); const course = " +
        JSON.stringify(syntheticAec()) +
        ";</script>\r\n",
    );
    await writeFile(source, html);
    assert.equal(invoke().status, 0);
    const extracted = JSON.parse(await readFile(target, "utf8"));
    assert.equal(extracted.modules.flatMap((m) => m.questions).length, 50);
    assert.equal(
      extracted.sourceSha256,
      createHash("sha256").update(html).digest("hex"),
    );
    const before = await readFile(target, "utf8");
    assert.notEqual(invoke().status, 0);
    assert.equal(await readFile(target, "utf8"), before);
    await rm(target);
    await writeFile(
      source,
      "<script>const course = (() => { throw Error('NO EJECUTAR'); })();</script>",
    );
    assert.notEqual(invoke().status, 0);
    await assert.rejects(access(target));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
