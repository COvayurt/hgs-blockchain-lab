import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ActionControls } from "../src/ActionControls";
import { TransactionDetails } from "../src/TransactionDetails";
import { App } from "../src/App";
import { money } from "../src/api";
import { RoadScene } from "../src/RoadScene";
import { OperationScene } from "../src/OperationScene";
import type { TransactionDTO } from "../../api/src/types";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});
describe("Integer Turkish money formatting", () => {
  for (const [amount, expected] of [
    ["1", "0,01 TL"],
    ["50000", "500,00 TL"],
    ["24500", "245,00 TL"],
    ["123456789012345678901", "1.234.567.890.123.456.789,01 TL"],
  ])
    it(`formats ${amount} exactly`, () => expect(money(amount)).toBe(expected));
});
describe("Business state and institutional buttons", () => {
  for (const [status, actor, label] of [
    [0, "kgm", "Geçişi Onayla ve Blokzincire Kaydet"],
    [1, "ptt", "Tahsilat Yap"],
    [2, "ptt", "Geliri Dağıt"],
  ] as const)
    it(`allows only the correct institution in state ${status}`, () => {
      const action = vi.fn();
      const { rerender } = render(
        <ActionControls
          status={status}
          institution="driver"
          operator="kgm"
          operatorName="KGM"
          busy={false}
          onAction={action}
        />,
      );
      expect(
        (
          screen.getByRole("button", {
            name: new RegExp(label),
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      rerender(
        <ActionControls
          status={status}
          institution={actor}
          operator="kgm"
          operatorName="KGM"
          busy={false}
          onAction={action}
        />,
      );
      const button = screen.getByRole("button", {
        name: new RegExp(label),
      }) as HTMLButtonElement;
      expect(button.disabled).toBe(false);
      fireEvent.click(button);
      expect(action).toHaveBeenCalledOnce();
      rerender(
        <ActionControls
          status={status}
          institution={actor}
          operator="kgm"
          operatorName="KGM"
          busy={true}
          onAction={action}
        />,
      );
      expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(
        true,
      );
    });
  it("does not offer further settlement actions after confirmation", () => {
    render(
      <ActionControls
        status={3}
        institution="kgm"
        operator="kgm"
        operatorName="KGM"
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText("Mutabakat tamamlandı")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
it("renders actual transaction fields and decoded kurus events supplied to it", () => {
  const tx: TransactionDTO = {
    hash: "0x" + "a".repeat(64),
    from: "0x" + "1".repeat(40),
    to: "0x" + "2".repeat(40),
    institution: "PTT / HGS",
    status: "CONFIRMED",
    blockNumber: 42,
    blockHash: "0x" + "b".repeat(64),
    gasUsed: "69578",
    gasPrice: "0",
    events: [
      {
        name: "TollCollected",
        passageId: "0x" + "c".repeat(64),
        transactionHash: "0x" + "a".repeat(64),
        blockNumber: 42,
        logIndex: 0,
        args: { amountKurus: "10000", remainingBalanceKurus: "40000" },
      },
    ],
  };
  const open = vi.fn();
  render(<TransactionDetails transaction={tx} openBlock={open} />);
  expect(screen.getByText(tx.hash)).toBeTruthy();
  expect(screen.getByText("69578")).toBeTruthy();
  expect(screen.getByText("0 wei")).toBeTruthy();
  expect(screen.getByText("400,00 TL")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Blok #42 ↗" }));
  expect(open).toHaveBeenCalledWith(42);
});
const id = (c: string) => "0x" + c.repeat(64);
const config = {
  chainId: "6642026",
  instance: "unit",
  contractAddress: "0x" + "4".repeat(40),
  customers: [{ id: id("1"), name: "Ayşe", enabled: true }],
  vehicles: [{ plate: "34 DEM 001", customerId: id("1"), tagId: "TAG-001" }],
  operators: [
    {
      id: id("2"),
      key: "kgm",
      name: "KGM",
      address: "0x" + "3".repeat(40),
      color: "#2563eb",
    },
  ],
  routes: [
    {
      id: id("3"),
      name: "KGM Otoyolu",
      operatorKey: "kgm",
      amountKurus: "10000",
    },
  ],
  pttAddress: "0x" + "5".repeat(40),
};
const snapshot = {
  blockNumber: 12,
  blockHash: id("b"),
  customers: [{ id: id("1"), balanceKurus: "50000" }],
  operators: [{ id: id("2"), balanceKurus: "0" }],
  initialTotalKurus: "50000",
  pendingKurus: "0",
  pttKurus: "0",
  totalKurus: "50000",
  conserved: true,
  passages: [],
};
function mockData(fail = false) {
  return vi.fn(async (url: string, options?: RequestInit) => {
    if (fail && url === "/api/snapshot") throw new Error("RPC bağlantısı yok");
    const data = (
      {
        "/api/config": config,
        "/api/snapshot": snapshot,
        "/api/blocks": [],
        "/api/chain/status": {
          chainId: "6642026",
          height: 12,
          validators: [],
          nodes: [],
          proposerMetrics: null,
        },
      } as Record<string, unknown>
    )[url];
    return { ok: true, json: async () => data };
  });
}
it("creates only an off-chain draft on the driver step", async () => {
  const fetch = mockData();
  vi.stubGlobal("fetch", fetch);
  render(<App />);
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance").textContent).toBe(
      "500,00 TL",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Geçiş Yap" }));
  await waitFor(() =>
    expect(screen.getByText("Zincir dışı talep")).toBeTruthy(),
  );
  expect(screen.queryByText("Transaction hash")).toBeNull();
  expect(fetch.mock.calls.every((call) => call[1]?.method !== "POST")).toBe(
    true,
  );
  expect(
    (screen.getByRole("button", { name: /Geçişi Onayla/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /^KGM$/ })).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: /^KGM$/ }));
  expect(
    (screen.getByRole("button", { name: /Geçişi Onayla/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
});
it("shows real-data loading and RPC errors without inventing balances", async () => {
  vi.stubGlobal("fetch", mockData(true));
  render(<App />);
  expect(screen.getByRole("status").textContent).toContain(
    "Besu ağına bağlanılıyor",
  );
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "RPC bağlantısı yok",
    ),
  );
  expect(screen.queryByTestId("customer-balance")).toBeNull();
});
it("retries a failed configuration fetch using the visible retry button", async () => {
  const healthy = mockData();
  let failed = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options?: RequestInit) => {
      if (url === "/api/config" && !failed) {
        failed = true;
        throw new Error("İlk bağlantı başarısız");
      }
      return healthy(url, options);
    }),
  );
  render(<App />);
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "İlk bağlantı başarısız",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance").textContent).toBe(
      "500,00 TL",
    ),
  );
});
it("keeps the last block snapshot visible and disables writes during RPC failure", async () => {
  const healthy = mockData();
  let unavailable = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options?: RequestInit) => {
      if (unavailable && url === "/api/snapshot")
        throw new Error("Ağ bağlantısı kesildi");
      return healthy(url, options);
    }),
  );
  render(<App />);
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance")).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Geçiş Yap" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /^KGM$/ })).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: /^KGM$/ }));
  expect(
    (screen.getByRole("button", { name: /Geçişi Onayla/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
  unavailable = true;
  await waitFor(
    () =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Son doğrulanmış veri: blok #12",
      ),
    { timeout: 3500 },
  );
  expect(screen.getByTestId("customer-balance").textContent).toBe("500,00 TL");
  expect(
    (screen.getByRole("button", { name: /Geçişi Onayla/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});

it("rejects an insufficient balance before a draft or POST exists", async () => {
  const healthy = mockData();
  const fetch = vi.fn(async (url: string, options?: RequestInit) =>
    url === "/api/snapshot"
      ? {
          ok: true,
          json: async () => ({
            ...snapshot,
            customers: [{ id: id("1"), balanceKurus: "5000" }],
          }),
        }
      : healthy(url, options),
  );
  vi.stubGlobal("fetch", fetch);
  render(<App />);
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance")).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Geçiş Yap" }));
  await waitFor(
    () =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Zincire işlem gönderilmedi",
      ),
    { timeout: 2000 },
  );
  expect(localStorage.getItem("hgs-lab-draft-v1")).toBeNull();
  expect(fetch.mock.calls.every((call) => call[1]?.method !== "POST")).toBe(
    true,
  );
  expect(screen.getByTestId("road-scene").getAttribute("data-phase")).toBe(
    "rejected",
  );
});
it("rejects a tag/plate conflict without posting or disabling the next attempt", async () => {
  const fetch = mockData();
  vi.stubGlobal("fetch", fetch);
  render(<App />);
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance")).toBeTruthy(),
  );
  fireEvent.change(screen.getByLabelText("Okuma durumu"), {
    target: { value: "conflict" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Geçiş Yap" }));
  await waitFor(
    () =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Etiket ve plaka çelişiyor",
      ),
    { timeout: 2000 },
  );
  expect(fetch.mock.calls.every((call) => call[1]?.method !== "POST")).toBe(
    true,
  );
  expect(
    (screen.getByRole("button", { name: "Geçiş Yap" }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
});
it("uses separate physical crossing and receipt-driven settlement feedback", () => {
  const { rerender } = render(
    <>
      <RoadScene
        phase="ready"
        plate="34 DEM 001"
        operatorName="KGM"
        color="blue"
      />
      <OperationScene
        operation={{ action: "collect", status: "waiting", sequence: 1 }}
        amount="10000"
        commission="200"
        operatorName="KGM"
      />
    </>,
  );
  expect(screen.getByTestId("road-scene").getAttribute("data-phase")).toBe(
    "ready",
  );
  expect(screen.getByTestId("operation-scene").getAttribute("data-state")).toBe(
    "waiting",
  );
  expect(screen.queryByText("Zincirde onaylandı")).toBeNull();
  rerender(
    <OperationScene
      operation={{ action: "distribute", status: "confirmed", sequence: 2 }}
      amount="10000"
      commission="200"
      operatorName="KGM"
    />,
  );
  expect(screen.getByText(/98,00 TL KGM/)).toBeTruthy();
});

it("preserves a draft when switching history and settlement tabs without issuing a POST", async () => {
  const fetch = mockData();
  vi.stubGlobal("fetch", fetch);
  render(<App />);
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance")).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Geçiş Yap" }));
  await waitFor(
    () => expect(screen.getByText("Zincir dışı talep")).toBeTruthy(),
    { timeout: 2000 },
  );
  await waitFor(() =>
    expect(localStorage.getItem("hgs-lab-draft-v1")).toBeTruthy(),
  );
  const draft = localStorage.getItem("hgs-lab-draft-v1");
  fireEvent.click(screen.getByRole("tab", { name: "Geçmiş" }));
  expect(screen.getByRole("tabpanel").id).toBe("dashboard-panel-history");
  fireEvent.click(screen.getByRole("tab", { name: "Mutabakat" }));
  fireEvent.click(screen.getByRole("tab", { name: "Geçiş" }));
  expect(screen.getByRole("tabpanel").id).toBe("dashboard-panel-live");
  expect(localStorage.getItem("hgs-lab-draft-v1")).toBe(draft);
  expect(fetch.mock.calls.every((call) => call[1]?.method !== "POST")).toBe(
    true,
  );
});

it("browser back to live restores the draft after inspecting a historical passage", async () => {
  const healthy = mockData();
  const old = {
    id: id("9"),
    customerId: id("1"),
    routeId: id("3"),
    operatorId: id("2"),
    amountKurus: "10000",
    commissionKurus: "200",
    status: 3,
    registeredAt: 0,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options?: RequestInit) => {
      if (url === "/api/snapshot")
        return {
          ok: true,
          json: async () => ({ ...snapshot, passages: [old] }),
        };
      if (url.endsWith("/transactions"))
        return { ok: true, json: async () => [] };
      return healthy(url, options);
    }),
  );
  render(<App />);
  await waitFor(() =>
    expect(screen.getByTestId("customer-balance")).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: /Yeni geçişe hazırlan/ }));
  fireEvent.click(screen.getByRole("button", { name: "Geçiş Yap" }));
  await waitFor(
    () => expect(screen.getByText("Zincir dışı talep")).toBeTruthy(),
    { timeout: 2000 },
  );
  await waitFor(() =>
    expect(localStorage.getItem("hgs-lab-draft-v1")).toBeTruthy(),
  );
  const draft = localStorage.getItem("hgs-lab-draft-v1");
  fireEvent.click(screen.getByRole("tab", { name: "Geçmiş" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Kayıtlı geçiş" }), {
    target: { value: old.id },
  });
  window.history.replaceState(null, "", "/?tab=live");
  act(() => window.dispatchEvent(new PopStateEvent("popstate")));
  expect(screen.getByText("Zincir dışı talep")).toBeTruthy();
  expect(localStorage.getItem("hgs-lab-draft-v1")).toBe(draft);
});
