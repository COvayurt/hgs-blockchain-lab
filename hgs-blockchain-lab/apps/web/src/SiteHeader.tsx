import { useEffect, useRef, type ReactNode } from "react";

export function SiteHeader({
  current,
  children,
}: {
  current: "simulation" | "observer";
  children?: ReactNode;
}) {
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const measure = () =>
      document.documentElement.style.setProperty(
        "--site-header-height",
        `${header.current?.getBoundingClientRect().height || 80}px`,
      );
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    if (header.current) observer?.observe(header.current);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <header ref={header} className="site-header">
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
          Dashboard
        </a>
        <a
          href="/explorer"
          aria-current={current === "observer" ? "page" : undefined}
        >
          Zincir Gözlemcisi
        </a>
      </nav>
      <div className="header-controls">{children}</div>
    </header>
  );
}
