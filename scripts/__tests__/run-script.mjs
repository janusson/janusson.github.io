import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, basename, join } from "node:path";
import { fileURLToPath } from "node:url";

// Fixtures for the executable verification scripts. See runScript below.
const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FIXTURE_ROOT = fileURLToPath(new URL("../../node_modules/.script-tests", import.meta.url));

/**
 * Run one of the repository's verification scripts against a throwaway fixture
 * tree.
 *
 * The scripts are executable guards, not libraries: they read paths relative to
 * their own location (audit-facts) or the working directory (verify-site) and
 * report through exit codes and stderr. Testing them the way CI runs them — the
 * real CLI — keeps the tests honest about that contract and leaves the script
 * code untouched.
 *
 * Fixtures are created under node_modules/ so a copied script resolves `jsdom`
 * from the repository's own dependencies.
 */
export function runScript(scriptName, files = {}, args = []) {
  mkdirSync(FIXTURE_ROOT, { recursive: true });
  const dir = mkdtempSync(join(FIXTURE_ROOT, "fixture-"));

  try {
    copyFileSync(join(REPO_ROOT, scriptName), join(dir, basename(scriptName)));

    for (const [path, content] of Object.entries(files)) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }

    const result = spawnSync(process.execPath, [join(dir, basename(scriptName)), ...args], {
      cwd: dir,
      encoding: "utf8",
    });

    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
