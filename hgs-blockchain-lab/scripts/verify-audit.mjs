import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
function audit(args) {
  try {
    return JSON.parse(
      execFileSync("npm", ["audit", "--json", ...args], { encoding: "utf8" }),
    );
  } catch (error) {
    if (error.status === 1) return JSON.parse(error.stdout);
    throw error;
  }
}
const development = audit([]);
const production = audit([
  "--omit=dev",
  "--workspace=@hgs/api",
  "--include-workspace-root",
]);
if (development.error || production.error)
  throw Error("Registry audit could not be completed.");
const report = {
  timestamp: new Date().toISOString(),
  result:
    production.metadata.vulnerabilities.total === 0
      ? "PASS_WITH_DEVELOPMENT_FINDINGS"
      : "FAIL",
  lockHash: createHash("sha256")
    .update(await readFile("package-lock.json"))
    .digest("hex"),
  runtimeApi: production.metadata.vulnerabilities,
  fullDevelopmentTree: development.metadata.vulnerabilities,
  findings: Object.entries(development.vulnerabilities).map(
    ([name, value]) => ({
      name,
      severity: value.severity,
      direct: value.isDirect,
      range: value.range,
      advisories: value.via
        .filter((v) => typeof v === "object")
        .map((v) => ({ title: v.title, url: v.url, range: v.range })),
      fixAvailable: value.fixAvailable,
    }),
  ),
  limitation:
    "npm advisory database only; this is not an OS image scan or security audit. No force/major upgrade was applied.",
};
await writeFile(
  "docs/testing/evidence/dependency-audit.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    {
      result: report.result,
      runtimeApi: report.runtimeApi,
      development: report.fullDevelopmentTree,
    },
    null,
    2,
  ),
);
if (report.result === "FAIL") process.exitCode = 1;
