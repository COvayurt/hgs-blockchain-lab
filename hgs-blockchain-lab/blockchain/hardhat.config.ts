import { createRequire } from "node:module";
import { defineConfig } from "hardhat/config";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatMocha from "@nomicfoundation/hardhat-mocha";
import hardhatMatchers from "@nomicfoundation/hardhat-ethers-chai-matchers";
const require = createRequire(import.meta.url);
export default defineConfig({
  plugins: [hardhatEthers, hardhatMocha, hardhatMatchers],
  solidity: {
    version: "0.8.39",
    path: require.resolve("solc/soljson.js"),
    preferWasm: true,
    settings: { evmVersion: "london", optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    default: { type: "edr-simulated", chainType: "l1", hardfork: "london" },
  },
});
