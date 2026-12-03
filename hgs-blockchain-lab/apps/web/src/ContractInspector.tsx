import { useEffect, useState } from "react";
import type { ContractDTO } from "../../api/src/types";
import { api } from "./api";
import { HashValue } from "./TransactionDetails";
import { Tabs, TabPanel } from "./Tabs";

export function ContractInspector({
  address,
  onClose,
}: {
  address: string;
  onClose(): void;
}) {
  const [data, setData] = useState<ContractDTO | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"source" | "abi" | "bytecode" | "compiler">(
    "source",
  );
  const [path, setPath] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    setPath("");
    setTab("source");
    api<ContractDTO>(`/contracts/${encodeURIComponent(address)}`, {
      signal: controller.signal,
    })
      .then((value) => {
        if (controller.signal.aborted) return;
        setData(value);
        setPath(value.source?.entrySource ?? "");
        if (!value.source) setTab("bytecode");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [address, retry]);
  const file = data?.source?.files.find((item) => item.path === path);
  return (
    <section
      className="contract-inspector"
      data-testid="contract-inspector"
      aria-label="Sözleşme kodu inceleme"
    >
      <div className="detail-title">
        <div>
          <span className="eyebrow">BLOKTAN SÖZLEŞMEYE</span>
          <h3>
            Sözleşme kodu {data?.contractName && `· ${data.contractName}`}
          </h3>
        </div>
        <button className="text-button" onClick={onClose}>
          Kod görünümünü kapat
        </button>
      </div>
      <HashValue value={address} />
      {!data && !error && (
        <p role="status">
          Sözleşme kaynakları ve ağdaki bytecode kontrol ediliyor…
        </p>
      )}
      {error && (
        <div className="inline-error" role="alert">
          <p>{error}</p>
          <button className="secondary" onClick={() => setRetry((n) => n + 1)}>
            Kodu yeniden yükle
          </button>
        </div>
      )}
      {data && (
        <>
          <div
            className={`contract-verification ${data.verification.status === "VERIFIED" ? "verified" : "unverified"}`}
            data-testid="contract-verification"
          >
            <strong>
              {data.verification.status === "VERIFIED"
                ? "✓ Yerel build doğrulandı"
                : data.verification.status === "MISMATCH"
                  ? "Kod eşleşmesi doğrulanamadı"
                  : "Kaynak doğrulaması yok"}
            </strong>
            <details>
              <summary>Doğrulama ayrıntısı</summary>
              <p>{data.verification.reason}</p>
            </details>
          </div>
          <p className="contract-context">
            Bytecode gözlem bloğu: <strong>#{data.observedAtBlock}</strong>. Bu
            güncel state okumasıdır; seçtiğiniz eski bloğun historical state'i
            olarak sunulmaz. Okunabilir kaynaklar build paketinden, runtime
            bytecode Besu’dan gelir.
          </p>
          {data.deployment && (
            <dl className="metadata">
              <dt>Deploy işlemi · blok #{data.deployment.blockNumber}</dt>
              <dd>
                <HashValue value={data.deployment.transactionHash} />
              </dd>
            </dl>
          )}
          <Tabs<typeof tab>
            id="contract"
            label="Sözleşme kodu bölümleri"
            tabs={[
              { value: "source", label: "Kaynak kod" },
              { value: "abi", label: "ABI" },
              { value: "bytecode", label: "Bytecode" },
              { value: "compiler", label: "Derleme bilgileri" },
            ]}
            value={tab}
            onChange={setTab}
          />
          <TabPanel id="contract" value="source" active={tab}>
            {tab === "source" &&
              (data.source ? (
                <>
                  <label
                    className="contract-source-label"
                    htmlFor="contract-source-file"
                  >
                    Kaynak dosyası
                  </label>
                  <select
                    id="contract-source-file"
                    value={path}
                    onChange={(event) => setPath(event.target.value)}
                  >
                    {data.source.files.map((item) => (
                      <option value={item.path} key={item.path}>
                        {item.path}
                      </option>
                    ))}
                  </select>
                  <p className="contract-context">
                    Solidity kaynakları ve derlemeye katılan OpenZeppelin
                    import’ları. Tam kaynak her blokta tekrar saklanmaz; işlem
                    sözleşme adresine çağrı yapar.
                  </p>
                  <pre className="contract-code" data-testid="contract-source">
                    <code>{file?.content ?? ""}</code>
                  </pre>
                </>
              ) : (
                <p>
                  Bu adrese ait doğrulanmış yerel kaynak paketi yok. Bytecode
                  bölümünden gerçek ağ kodunu inceleyebilirsiniz.
                </p>
              ))}
          </TabPanel>
          <TabPanel id="contract" value="abi" active={tab}>
            {tab === "abi" &&
              (data.source ? (
                <pre className="contract-code" data-testid="contract-abi">
                  <code>{JSON.stringify(data.source.abi, null, 2)}</code>
                </pre>
              ) : (
                <p>Bu adres için doğrulanmış ABI yok.</p>
              ))}
          </TabPanel>
          <TabPanel id="contract" value="bytecode" active={tab}>
            {tab === "bytecode" && (
              <>
                <h4>Ağdan okunan runtime bytecode</h4>
                <HashValue value={data.runtimeBytecodeHash} />
                <pre className="contract-code" data-testid="contract-bytecode">
                  <code>{data.runtimeBytecode}</code>
                </pre>
                {data.source && (
                  <details>
                    <summary>
                      Creation bytecode (doğrulanan build çıktısı)
                    </summary>
                    <pre className="contract-code">
                      <code>{data.source.creationBytecode}</code>
                    </pre>
                  </details>
                )}
              </>
            )}
          </TabPanel>
          <TabPanel id="contract" value="compiler" active={tab}>
            {tab === "compiler" &&
              (data.source ? (
                <>
                  <dl className="metadata">
                    <dt>Compiler</dt>
                    <dd>solc {data.source.compilerVersion}</dd>
                    <dt>EVM hedefi</dt>
                    <dd>{data.source.settings.evmVersion}</dd>
                    <dt>Optimizer</dt>
                    <dd>
                      {data.source.settings.optimizer?.enabled
                        ? "Açık"
                        : "Kapalı"}{" "}
                      · {data.source.settings.optimizer?.runs ?? "—"} runs
                    </dd>
                    <dt>Kaynak paketi digest</dt>
                    <dd>
                      <HashValue value={data.source.digest} />
                    </dd>
                  </dl>
                  <pre className="contract-code">
                    <code>{JSON.stringify(data.source.settings, null, 2)}</code>
                  </pre>
                </>
              ) : (
                <p>Doğrulanmış derleme bilgisi yok.</p>
              ))}
          </TabPanel>
        </>
      )}
    </section>
  );
}
