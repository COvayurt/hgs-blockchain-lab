import type { ReactNode } from "react";

export function SiteHeader({
  current,
  children,
}: {
  current: "simulation" | "observer";
  children?: ReactNode;
}) {
  return (
    <header className="site-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          H<span>▰</span>
        </div>
        <div>
          <strong>
            HGS <span>Blockchain Lab</span>
          </strong>
          <small>GEÇİŞ · TAHSİLAT · MUTABAKAT</small>
        </div>
      </div>
      <nav className="site-navigation" aria-label="Ana menü">
        <a
          href="/"
          aria-current={current === "simulation" ? "page" : undefined}
        >
          Simülasyon
        </a>
        <a
          href="/explorer"
          aria-current={current === "observer" ? "page" : undefined}
        >
          Block Observer
        </a>
      </nav>
      <div className="header-controls">{children}</div>
    </header>
  );
}
