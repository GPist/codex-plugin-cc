import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "plugins", "codex", "scripts", "lib", "deny-profile.mjs");

// A home with a stand-in helper, so the load runs without the machine's hook folder.
function fakeHome() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "deny-profile-"));
  const dir = path.join(home, ".claude", "hooks", "codex-guard");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "codex-deny.mjs"), "export const profileArgs = (kind, paths, write) => ['-c', `default_permissions=${kind}`, ...write];\n");
  return home;
}
const load = (home, nodeArgs = []) => spawnSync(process.execPath, [...nodeArgs, "--input-type=module", "-e",
  `const m = await import(${JSON.stringify(LIB)}); try { console.log(JSON.stringify(m.denyProfileArgs("lane", ["/r/.git"]))); } catch (e) { console.log(e.message); }`],
  { env: { ...process.env, HOME: home }, encoding: "utf8" });

test("the deny profile loads the helper and passes the write paths through", () => {
  const home = fakeHome();
  assert.equal(load(home).stdout.trim(), JSON.stringify(["-c", "default_permissions=lane", "/r/.git"]));
  fs.rmSync(home, { recursive: true });
});

test("a Node that cannot require an ES module gets a message naming its version", () => {
  const home = fakeHome();
  const out = load(home, ["--no-experimental-require-module"]).stdout;
  assert.match(out, new RegExp(`Node ${process.version.replace(/\./g, "\\.")} cannot require an ES module`));
  assert.match(out, /refusing to start Codex/);
  fs.rmSync(home, { recursive: true });
});

test("a missing helper refuses to start Codex", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "deny-profile-"));
  assert.match(load(home).stdout, /Codex deny profile unavailable .*refusing to start Codex/s);
  fs.rmSync(home, { recursive: true });
});
