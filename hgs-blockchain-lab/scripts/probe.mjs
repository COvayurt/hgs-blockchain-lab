import { rpc, sleep, wallet, provider, waitForNetwork } from "./chain.mjs";
const [mode = "head", value] = process.argv.slice(2);
if (mode === "head") console.log(Number(BigInt(await rpc("eth_blockNumber"))));
if (mode === "ready") {
  await waitForNetwork();
  console.log("ready");
}
if (mode === "block")
  console.log(
    JSON.stringify(await rpc("eth_getBlockByNumber", [value, false])),
  );
if (mode === "send") {
  const signer = await wallet("ptt");
  const transaction = await signer.sendTransaction({
    to: signer.address,
    value: 0,
    gasLimit: 21000,
    type: 0,
    gasPrice: 0,
  });
  console.log(transaction.hash);
  provider.destroy();
}
if (mode === "wait") {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    try {
      const heights = await Promise.all(
        ["kgm", "ptt", "otoyol", "erg"].map((n) =>
          rpc("eth_blockNumber", [], `http://besu-${n}:8545`),
        ),
      );
      if (heights.every((h) => Number(BigInt(h)) > Number(value))) {
        console.log("ready");
        process.exit(0);
      }
    } catch {
      /* restart readiness */
    }
    await sleep(1000);
  }
  throw Error("Network failed to resume.");
}
if (mode === "receipt")
  console.log(JSON.stringify(await rpc("eth_getTransactionReceipt", [value])));
