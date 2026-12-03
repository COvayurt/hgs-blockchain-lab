import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { JsonRpcProvider, Wallet } from "ethers";

export const CHAIN_ID = 6642026n;
export const networkDir = process.env.NETWORK_DIR ?? resolve(".local/network");
export const secretsDir = process.env.SECRETS_DIR ?? resolve(".local/secrets");
export const deploymentDir =
  process.env.DEPLOYMENT_DIR ?? resolve(".local/deployment");
export const rpcUrl = process.env.RPC_URL ?? "http://besu-ptt:8545";
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export const readJSON = async (path) =>
  JSON.parse(await readFile(path, "utf8"));
export const provider = new JsonRpcProvider(rpcUrl, undefined, {
  cacheTimeout: -1,
  pollingInterval: 500,
});
export const wallet = async (name, connection = provider) =>
  new Wallet(
    (await readFile(resolve(secretsDir, `${name}.key`), "utf8")).trim(),
    connection,
  );
export async function rpc(method, params = [], url = rpcUrl) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error(`RPC HTTP ${response.status}`);
  const result = await response.json();
  if (result.error)
    throw Object.assign(Error(result.error.message), {
      code: result.error.code,
    });
  return result.result;
}
export async function waitForNetwork() {
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    try {
      if (BigInt(await rpc("eth_chainId")) !== CHAIN_ID)
        throw Error("Wrong chain ID");
      const validators = await rpc("qbft_getValidatorsByBlockNumber", [
        "latest",
      ]);
      if (validators.length === 4 && BigInt(await rpc("eth_blockNumber")) > 0n)
        return;
    } catch {
      /* bounded readiness retry */
    }
    await sleep(1000);
  }
  throw Error("Four-validator Besu network did not become ready.");
}
