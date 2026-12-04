// The machine's Codex deny profile, from the codex-guard hook folder (claude_setup's hooks/codex-guard/). Every
// launcher passes it in place of a sandbox mode, so no Codex run here can open ~/.ssh, the Keychains or the other
// listed paths. If the helper or its list is missing, this throws and the launcher must not start Codex.
// The helper is an ES module loaded with a synchronous require, which needs Node 20.19+ or 22.12+ (tested on 24.22.1).
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";

const HELPER = path.join(homedir(), ".claude", "hooks", "codex-guard", "codex-deny.mjs");

function call(fn, ...args) {
  try {
    return createRequire(import.meta.url)(HELPER)[fn](...args);
  } catch (error) {
    const why = error.code === "ERR_REQUIRE_ESM"
      ? `Node ${process.version} cannot require an ES module; this needs Node 20.19+ or 22.12+`
      : error.message;
    throw new Error(`Codex deny profile unavailable (${HELPER}: ${why}); refusing to start Codex without it.`);
  }
}

// "read-only" → the read profile, "workspace-write" → the lane profile.
export const profileKind = (sandbox) => (sandbox === "workspace-write" ? "lane" : "read");
/** `-c` arguments for `codex exec`; `write` adds writable paths outside the workspace. */
export const denyProfileArgs = (kind, write = []) => call("profileArgs", kind, undefined, write);
/** The same profile as an app-server thread's `config`. */
export const denyProfileConfig = (kind) => call("profileConfig", kind);
