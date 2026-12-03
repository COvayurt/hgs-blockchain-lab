import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ContractInspector } from "../src/ContractInspector";
import type { ContractDTO } from "../../api/src/types";

const address = `0x${"1".repeat(40)}`;
const data: ContractDTO = {
  address,
  observedAtBlock: 100,
  runtimeBytecode: "0x1234",
  runtimeBytecodeHash: `0x${"a".repeat(64)}`,
  contractName: "HGSSettlement",
  deployment: { transactionHash: `0x${"b".repeat(64)}`, blockNumber: 2 },
  verification: {
    status: "VERIFIED",
    reason: "Creation ve runtime eşleşti.",
    creationMatch: true,
    runtimeMatch: true,
  },
  source: {
    entrySource: "HGSSettlement.sol",
    files: [
      { path: "HGSSettlement.sol", content: "contract HGSSettlement { }" },
      {
        path: "AccessControl.sol",
        content: "abstract contract AccessControl { }",
      },
    ],
    digest: `0x${"c".repeat(64)}`,
    compilerVersion: "0.8.39",
    settings: { evmVersion: "london", optimizer: { enabled: true, runs: 200 } },
    abi: [{ type: "function", name: "collectToll" }],
    creationBytecode: "0x5678",
  },
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mock(value: ContractDTO) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => value })),
  );
}
it("shows verified source files, imported source, ABI, bytecode and compiler tabs", async () => {
  mock(data);
  render(<ContractInspector address={address} onClose={vi.fn()} />);
  expect(screen.getByRole("status").textContent).toContain("kontrol ediliyor");
  await screen.findByText("✓ Yerel build doğrulandı");
  expect(screen.getByTestId("contract-source").textContent).toBe(
    "contract HGSSettlement { }",
  );
  fireEvent.change(screen.getByLabelText("Kaynak dosyası"), {
    target: { value: "AccessControl.sol" },
  });
  expect(screen.getByTestId("contract-source").textContent).toContain(
    "abstract contract AccessControl",
  );
  fireEvent.click(screen.getByRole("button", { name: "ABI" }));
  expect(screen.getByTestId("contract-abi").textContent).toContain(
    "collectToll",
  );
  fireEvent.click(screen.getByRole("button", { name: "Bytecode" }));
  expect(screen.getByTestId("contract-bytecode").textContent).toBe("0x1234");
  fireEvent.click(screen.getByRole("button", { name: "Derleme bilgileri" }));
  expect(screen.getByText("solc 0.8.39")).toBeTruthy();
  expect(screen.getByText("london")).toBeTruthy();
});
it("does not label an unknown or mismatching contract as verified and does not invent source", async () => {
  mock({
    ...data,
    source: null,
    contractName: null,
    verification: {
      status: "MISMATCH",
      reason: "Eşleşme yok.",
      creationMatch: true,
      runtimeMatch: false,
    },
  });
  render(<ContractInspector address={address} onClose={vi.fn()} />);
  await screen.findByText("Kod eşleşmesi doğrulanamadı");
  expect(screen.queryByText("✓ Yerel build doğrulandı")).toBeNull();
  expect(screen.getByTestId("contract-bytecode").textContent).toBe("0x1234");
  fireEvent.click(screen.getByRole("button", { name: "Kaynak kod" }));
  expect(screen.queryByTestId("contract-source")).toBeNull();
});
it("shows no-code errors and retries a real contract lookup", async () => {
  let fail = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: !fail,
      json: async () =>
        fail ? { message: "Bu adreste çalışan sözleşme kodu yok." } : data,
    })),
  );
  render(<ContractInspector address={address} onClose={vi.fn()} />);
  await screen.findByRole("alert");
  expect(screen.queryByTestId("contract-source")).toBeNull();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Kodu yeniden yükle" }));
  await screen.findByText("✓ Yerel build doğrulandı");
});
