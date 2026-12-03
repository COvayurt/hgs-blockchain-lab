import { execFileSync } from "node:child_process";
import { sourceFingerprint } from "./evidence.mjs";
const source = await sourceFingerprint("e2e");
execFileSync(
  "docker",
  [
    "compose",
    "build",
    "--build-arg",
    `LAB_SOURCE_SHA=${source}`,
    "api",
    "tooling",
    "web",
  ],
  { stdio: "inherit" },
);
console.log(`Built image source fingerprint: ${source}`);
