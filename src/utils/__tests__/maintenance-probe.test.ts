import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/weekly-maintenance.yml", "utf8");
const makefile = readFileSync("Makefile", "utf8");

const probe = workflow
  .match(/id: live[\s\S]*?        run: \|\n([\s\S]*?)      - name: Capture dependency audit/)?.[1]
  ?.replace(/^          /gm, "");

const receiptScript = workflow
  .match(/name: Post dated maintenance receipt[\s\S]*?script: \|\n([\s\S]*)$/)?.[1]
  ?.replace(/^ {12}/gm, "");

const EXPECTED_BODY =
  "<title>Eric Janusson, PhD</title><p>Analytical chemist and mass spectrometrist</p>";

function runProbe({
  status,
  exitCode,
  headers = "",
  body = "",
}: {
  status: string;
  exitCode: number;
  headers?: string;
  body?: string;
}) {
  const dir = mkdtempSync(join(tmpdir(), "maintenance-probe-"));
  try {
    const curl = join(dir, "curl");
    writeFileSync(
      curl,
      `#!/bin/sh
printf '%s' "$TEST_HEADERS" > "$RUNNER_TEMP/homepage.headers"
printf '%s' "$TEST_BODY" > "$RUNNER_TEMP/homepage.html"
printf '%s' "$TEST_STATUS"
exit "$TEST_EXIT"
`,
      { mode: 0o755 },
    );
    const output = join(dir, "output");
    writeFileSync(output, "");
    const result = spawnSync("bash", ["-e", "-c", probe!], {
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        RUNNER_TEMP: dir,
        GITHUB_OUTPUT: output,
        TEST_STATUS: status,
        TEST_EXIT: String(exitCode),
        TEST_HEADERS: headers,
        TEST_BODY: body,
      },
      encoding: "utf8",
    });
    return { code: result.status, output: readFileSync(output, "utf8") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function runReceipt(env: Record<string, string>) {
  const comments: Array<Record<string, unknown>> = [];
  let failed: string | null = null;
  const github = {
    rest: {
      issues: {
        createComment: async (args: Record<string, unknown>) => {
          comments.push(args);
        },
      },
    },
  };
  const context = { repo: { owner: "janusson", repo: "janusson.github.io" } };
  const core = {
    setFailed: (message: string) => {
      failed = message;
    },
  };
  const keys = Object.keys(env);
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  try {
    const fn = new Function(
      "github",
      "context",
      "core",
      `return (async () => {\n${receiptScript}\n})();`,
    );
    await fn(github, context, core);
  } finally {
    for (const key of keys) {
      if (previous.get(key) === undefined) delete process.env[key];
      else process.env[key] = previous.get(key);
    }
  }
  return { comments, failed };
}

describe("weekly production probe", () => {
  it("accepts a complete HTTP 200 response with the expected site content", () => {
    expect(probe).toBeTruthy();
    expect(
      runProbe({ status: "200", exitCode: 0, headers: "HTTP/2 200\r\n", body: EXPECTED_BODY }),
    ).toEqual({ code: 0, output: "state=ok\n" });
  });

  it("fails HTTP 200 when the expected site content is absent", () => {
    expect(runProbe({ status: "200", exitCode: 0, headers: "", body: "unexpected page" })).toEqual({
      code: 1,
      output: "state=failed (200)\n",
    });
  });

  it("classifies only a confirmed Cloudflare challenge on 403/429 as blocked/unverified", () => {
    expect(
      runProbe({
        status: "403",
        exitCode: 0,
        headers: "HTTP/2 403\r\nserver: cloudflare\r\ncf-mitigated: challenge\r\n",
        body: "Checking your browser",
      }),
    ).toEqual({ code: 0, output: "state=blocked (403; confirmed challenge)\n" });

    expect(
      runProbe({
        status: "429",
        exitCode: 0,
        headers: "HTTP/2 429\r\ncf-ray: abc123\r\ncf-mitigated: CHALLENGE\r\n",
        body: "",
      }),
    ).toEqual({ code: 0, output: "state=blocked (429; confirmed challenge)\n" });
  });

  it("does not treat generic Cloudflare headers as a confirmed challenge", () => {
    const genericHeaders = "HTTP/2 403\r\nserver: cloudflare\r\ncf-ray: abc123\r\n";
    expect(
      runProbe({ status: "403", exitCode: 0, headers: genericHeaders, body: "Forbidden" }),
    ).toEqual({ code: 1, output: "state=failed (403)\n" });
    expect(
      runProbe({
        status: "429",
        exitCode: 0,
        headers: "HTTP/2 429\r\nserver: cloudflare\r\ncf-ray: abc123\r\n",
        body: "Too many requests",
      }),
    ).toEqual({ code: 1, output: "state=failed (429)\n" });
  });

  it("fails ordinary HTTP 5xx responses", () => {
    expect(runProbe({ status: "500", exitCode: 0, body: "Internal error" })).toEqual({
      code: 1,
      output: "state=failed (500)\n",
    });
    expect(runProbe({ status: "503", exitCode: 0, body: "Unavailable" })).toEqual({
      code: 1,
      output: "state=failed (503)\n",
    });
  });

  it("fails DNS, TLS, and transport errors distinctly even when partial content arrived", () => {
    expect(runProbe({ status: "000", exitCode: 6 })).toEqual({
      code: 1,
      output: "state=failed (dns; curl 6)\n",
    });
    expect(runProbe({ status: "000", exitCode: 60 })).toEqual({
      code: 1,
      output: "state=failed (tls; curl 60)\n",
    });
    expect(runProbe({ status: "000", exitCode: 7 })).toEqual({
      code: 1,
      output: "state=failed (transport; curl 7)\n",
    });
    expect(
      runProbe({
        status: "200",
        exitCode: 18,
        headers: "HTTP/2 200\r\n",
        body: EXPECTED_BODY,
      }),
    ).toEqual({ code: 1, output: "state=failed (transport; curl 18)\n" });
  });
});

describe("weekly maintenance workflow", () => {
  it("runs repository checks, the static build, and post-build site verification", () => {
    expect(workflow).toContain("id: repository");
    expect(workflow).toContain("run: make verify");
    expect(makefile).toMatch(/verify:\s+check build verify-site/);
    expect(workflow).toContain("npm audit --json");
  });

  it("posts receipts only for main-branch runs and pins the run identity", () => {
    const receiptJob = workflow.split(/\n  receipt:\n/)[1] ?? "";
    expect(receiptJob).toContain("if: always() && github.ref == 'refs/heads/main'");
    expect(receiptJob).toContain("COMMIT_SHA: ${{ github.sha }}");
    expect(receiptJob).toContain("RUN_URL:");
    expect(receiptJob).toContain("WORKFLOW_NAME: ${{ github.workflow }}");
    expect(receiptJob).toContain("EVENT_NAME: ${{ github.event_name }}");
    expect(receiptJob).toContain("REF_NAME: ${{ github.ref_name }}");
    expect(receiptJob).toContain("VULNERABILITIES:");
    expect(receiptJob).toContain("REPOSITORY_HEALTH:");
    expect(receiptJob).toContain("LIVE_PROBE:");
  });

  it("reports repository health, production reachability, audit results, commit, and workflow distinctly", async () => {
    const sha = "0123456789abcdef0123456789abcdef01234567";
    const runUrl = "https://github.com/janusson/janusson.github.io/actions/runs/123";
    const { comments, failed } = await runReceipt({
      CHECK_RESULT: "success",
      REPOSITORY_HEALTH: "success",
      LIVE_PROBE: "blocked (403; confirmed challenge)",
      VULNERABILITIES: "critical=0, high=0, moderate=0, low=0",
      COMMIT_SHA: sha,
      RUN_URL: runUrl,
      WORKFLOW_NAME: "Weekly maintenance check",
      EVENT_NAME: "schedule",
      REF_NAME: "main",
    });

    expect(comments).toHaveLength(1);
    expect(comments[0].issue_number).toBe(14);
    const body = String(comments[0].body);
    expect(body).toContain(
      "Repository health (schedule on main): checks job success; repository verification (checks, static build, site verification): success",
    );
    expect(body).toContain(
      "Production reachability: blocked (403; confirmed challenge) (ok, blocked/unverified, or failed; distinct from repository health)",
    );
    expect(body).toContain("npm audit: critical=0, high=0, moderate=0, low=0");
    expect(body).toContain(`Main commit checked: \`${sha}\``);
    expect(body).toContain("Workflow: Weekly maintenance check");
    expect(body).toContain(`[Workflow evidence](${runUrl})`);
    expect(body).toContain(
      "blocked Cloudflare challenge means production reachability is unverified",
    );
    expect(failed).toBeNull();
  });

  it("records actual failures and still posts the receipt for main-branch failure runs", async () => {
    const { comments, failed } = await runReceipt({
      CHECK_RESULT: "failure",
      REPOSITORY_HEALTH: "failure",
      LIVE_PROBE: "failed (500)",
      VULNERABILITIES: "unavailable (investigate npm audit)",
      COMMIT_SHA: "0123456789abcdef0123456789abcdef01234567",
      RUN_URL: "https://github.com/janusson/janusson.github.io/actions/runs/124",
      WORKFLOW_NAME: "Weekly maintenance check",
      EVENT_NAME: "schedule",
      REF_NAME: "main",
    });

    expect(comments).toHaveLength(1);
    const body = String(comments[0].body);
    expect(body).toContain("checks job failure");
    expect(body).toContain(
      "repository verification (checks, static build, site verification): failure",
    );
    expect(body).toContain("Production reachability: failed (500)");
    expect(body).toContain("npm audit: unavailable (investigate npm audit)");
    expect(failed).toContain("Weekly maintenance failed");
  });
});
