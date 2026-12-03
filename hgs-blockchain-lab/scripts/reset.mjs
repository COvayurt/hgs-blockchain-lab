import { execFileSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { resolve } from "node:path";
const project = "hgs-blockchain-lab";
const targets = [".local/network", ".local/secrets", ".local/deployment"].map(
  (p) => resolve(p),
);
if (!process.argv.includes("--confirm=HGS_BLOCKCHAIN_LAB_RESET")) {
  console.log("DRY RUN: no data was deleted.");
  console.log(
    "This explicit reset would remove only this project's Compose blockchain/deployment volumes and:",
  );
  targets.forEach((p) => console.log(p));
  console.log(
    "Node runtime/browser downloads and unrelated Docker resources are retained.",
  );
  console.log(
    "After reviewing data loss and obtaining approval, the owner can run npm run reset -- --confirm=HGS_BLOCKCHAIN_LAB_RESET",
  );
  process.exit(0);
}
console.log(
  "Explicit reset confirmation received; removing only hgs-blockchain-lab Compose volumes and generated identities.",
);
execFileSync(
  "docker",
  ["compose", "--project-name", project, "down", "--volumes"],
  { stdio: "inherit" },
);
for (const target of targets)
  await rm(target, { recursive: true, force: false }).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
console.log(
  "Project reset completed. Existing .env, downloaded runtimes/browsers and test evidence were retained.",
);
