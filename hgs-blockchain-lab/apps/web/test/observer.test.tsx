import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  within,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { BlockObserver } from "../src/BlockObserver";
import type { BlockDTO } from "../../api/src/types";

const hash = (c: string) => `0x${c.repeat(64)}`;
const block: BlockDTO = {
  number: 42,
  hash: hash("a"),
  parentHash: hash("b"),
  timestamp: 1700000000,
  gasUsed: "21000",
  gasLimit: "30000000",
  baseFeePerGas: "0",
  stateRoot: hash("c"),
  transactionsRoot: hash("d"),
  receiptsRoot: hash("e"),
  miner: `0x${"0".repeat(40)}`,
  extraData: "0x1234",
  nonce: "0x0000000000000000",
  difficulty: "1",
  size: 700,
  transactions: [hash("f")],
};
const previous = {
  ...block,
  number: 41,
  hash: block.parentHash,
  transactions: [],
};
function reply(data: unknown, ok = true) {
  return { ok, json: async () => data };
}
function mockFetch() {
  return vi.fn(async (url: string) => {
    if (url.startsWith("/api/blocks?")) return reply([block, previous]);
    if (url === `/api/blocks/${block.hash}` || url === "/api/blocks/42")
      return reply(block);
    if (url === "/api/blocks/41" || url === `/api/blocks/${block.parentHash}`)
      return reply(previous);
    if (url === "/api/blocks/0")
      return reply({ ...block, number: 0, transactions: [] });
    if (url === `/api/transactions/${hash("f")}`)
      return reply({
        hash: hash("f"),
        from: `0x${"1".repeat(40)}`,
        to: `0x${"2".repeat(40)}`,
        institution: "KGM",
        status: "CONFIRMED",
        blockNumber: 42,
        blockHash: block.hash,
        gasUsed: "21000",
        gasPrice: "0",
        events: [],
        input: "0x1234",
        valueWei: "0",
        nonce: 7,
        decodedCall: {
          name: "registerPassage",
          signature: "registerPassage(bytes32,bytes32,bytes32)",
          args: { passageId: hash("9") },
        },
      });
    return reply({ message: "Blok bulunamadı." }, false);
  });
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("opens a direct hash URL and shows actual header roots and block contents", async () => {
  window.history.replaceState(null, "", `/explorer?block=${block.hash}`);
  vi.stubGlobal("fetch", mockFetch());
  render(<BlockObserver />);
  await screen.findByRole("heading", { name: "Blok #42" });
  expect(screen.getByText("21000 / 30000000")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Teknik" }));
  expect(screen.getByText(block.stateRoot)).toBeTruthy();
  expect(screen.getByText(block.transactionsRoot)).toBeTruthy();
  expect(screen.getByText(block.receiptsRoot)).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: /^İşlemler/ }));
  fireEvent.click(screen.getByRole("button", { name: "İşlem 1 incele" }));
  await screen.findByTestId("decoded-call");
  expect(screen.getByText("registerPassage")).toBeTruthy();
  fireEvent.click(screen.getByText("Çağrı parametreleri"));
  expect(screen.getByText(hash("9"))).toBeTruthy();
  expect(window.location.search).toContain("tx=");
});

it("rejects incomplete hashes locally and clears old contents when a block is missing", async () => {
  const fetch = mockFetch();
  vi.stubGlobal("fetch", fetch);
  render(<BlockObserver />);
  await screen.findByRole("heading", { name: "Blok #42" });
  fireEvent.change(screen.getByLabelText("Blok numarası veya blok hash’i"), {
    target: { value: "0x123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Bloğu bul" }));
  expect(screen.getByRole("alert").textContent).toContain("64 haneli");
  expect(fetch.mock.calls.some(([url]) => url.endsWith("/0x123"))).toBe(false);
  fireEvent.change(screen.getByLabelText("Blok numarası veya blok hash’i"), {
    target: { value: "99999999" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Bloğu bul" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("Blok bulunamadı"),
  );
  expect(screen.queryByTestId("observer-block")).toBeNull();
  expect(window.location.search).toBe("?block=99999999");
});

it("follows parent navigation and browser popstate, including genesis boundaries", async () => {
  vi.stubGlobal("fetch", mockFetch());
  render(<BlockObserver />);
  await screen.findByRole("heading", { name: "Blok #42" });
  expect(
    (
      screen.getByRole("button", {
        name: "Sonraki blok →",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Parent bloğu hash/ }));
  await screen.findByRole("heading", { name: "Blok #41" });
  expect(window.location.search).toContain(block.parentHash);
  window.history.replaceState(null, "", "/explorer?block=0");
  act(() => window.dispatchEvent(new PopStateEvent("popstate")));
  await screen.findByRole("heading", { name: "Blok #0" });
  expect(
    (screen.getByRole("button", { name: "← Önceki blok" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(
    within(screen.getByRole("tabpanel")).getByText(/Bu blokta işlem yok/),
  ).toBeTruthy();
});

it("does not let a slow old lookup overwrite a newer selection", async () => {
  const healthy = mockFetch();
  let resolveOld!: (value: unknown) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url === "/api/blocks/41"
        ? new Promise((resolve) => {
            resolveOld = resolve;
          })
        : healthy(url),
    ),
  );
  render(<BlockObserver />);
  await screen.findByRole("heading", { name: "Blok #42" });
  const input = screen.getByLabelText("Blok numarası veya blok hash’i");
  fireEvent.change(input, { target: { value: "41" } });
  fireEvent.click(screen.getByRole("button", { name: "Bloğu bul" }));
  await waitFor(() => expect(resolveOld).toBeTypeOf("function"));
  expect(screen.getByText("Blok içeriği yükleniyor…")).toBeTruthy();
  fireEvent.change(input, { target: { value: "42" } });
  fireEvent.click(screen.getByRole("button", { name: "Bloğu bul" }));
  await screen.findByRole("heading", { name: "Blok #42" });
  resolveOld(reply(previous));
  await waitFor(() =>
    expect(screen.queryByRole("heading", { name: "Blok #41" })).toBeNull(),
  );
  expect(screen.getByRole("heading", { name: "Blok #42" })).toBeTruthy();
});

it("shows RPC failure and retries without displaying an invented block", async () => {
  const healthy = mockFetch();
  let fail = true;
  window.history.replaceState(null, "", "/explorer?block=42");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/blocks/42" && fail) throw Error("RPC bağlantısı yok");
      return healthy(url);
    }),
  );
  render(<BlockObserver />);
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "RPC bağlantısı yok",
    ),
  );
  expect(screen.queryByTestId("observer-block")).toBeNull();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
  await screen.findByRole("heading", { name: "Blok #42" });
});
