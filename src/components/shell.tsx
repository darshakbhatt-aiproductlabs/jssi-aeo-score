import { Link, useRouterState } from "@tanstack/react-router";
import {
  Building2,
  ChevronLeft,
  ClipboardList,
  Home,
  Info,
  Layers,
  LayoutDashboard,
  List,
  Mail,
  Menu,
  Play,
  Search,
  Settings,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { productById, products, scopeOf, units } from "@/data/bus";
import { peers } from "@/data/peers";
import { GuideTray } from "@/components/guide";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Home", icon: Home, exact: true },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/companies", label: "Companies", icon: Building2 },
  { to: "/prompts", label: "Prompts", icon: List },
  { to: "/runs", label: "Runs", icon: Play },
  { to: "/results", label: "Results", icon: ClipboardList },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/plans", label: "Plans", icon: Layers },
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const productId = useApp((s) => s.productId);
  const bu = useApp((s) => s.bu);
  const setProduct = useApp((s) => s.setProduct);
  const setBu = useApp((s) => s.setBu);
  const railOpen = useApp((s) => s.railOpen);
  const setRail = useApp((s) => s.setRail);
  const setGuide = useApp((s) => s.setGuide);
  const collapsed = useApp((s) => s.collapsed);
  const setCollapsed = useApp((s) => s.setCollapsed);
  const hydrate = useApp((s) => s.hydrate);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const product = productById(productId);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    setRail(false);
    setQuery("");
  }, [path, setRail]);

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return [];
    const pages = nav
      .filter((n) => n.label.toLowerCase().includes(q))
      .map((n) => ({ kind: "Menu" as const, label: n.label, to: n.to }));
    const lines = products
      .filter((p) => !p.retired && p.name.toLowerCase().includes(q))
      .map((p) => ({ kind: "Line" as const, label: p.name, id: p.id, bu: p.bu }));
    const rivals = peers
      .filter((p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
      .slice(0, 6)
      .map((p) => ({ kind: "Peer" as const, label: `${p.id} ${p.name}`, to: "/companies" as const }));
    return [...pages, ...lines, ...rivals].slice(0, 8);
  }, [query]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="flex min-h-screen">
        {railOpen && (
          <button
            className="fixed inset-0 z-30 bg-ink/30 md:hidden"
            aria-label="Close menu"
            onClick={() => setRail(false)}
          />
        )}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-line bg-rail transition-[width,transform] md:sticky md:top-0 md:h-screen md:translate-x-0",
            collapsed ? "md:w-16" : "w-64",
            railOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          )}
        >
          <div className={cn("flex items-center gap-3 px-4 pt-5", collapsed && "md:justify-center md:px-2")}>
            <div className="grid size-9 shrink-0 place-items-center bg-pine font-serif text-lg text-pine-ink">
              J
            </div>
            <div className={cn("min-w-0", collapsed && "md:hidden")}>
              <div className="font-serif text-lg leading-none tracking-tight">JSSI</div>
              <div className="mt-1 text-xs text-muted">jetsupport.com · AEO</div>
            </div>
            <button
              className="ml-auto hidden size-8 place-items-center rounded-md text-muted hover:bg-chip md:grid"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed(!collapsed)}
            >
              <ChevronLeft className={cn("size-4", collapsed && "rotate-180")} />
            </button>
            <button className="ml-auto md:hidden" aria-label="Close" onClick={() => setRail(false)}>
              <X className="size-5" />
            </button>
          </div>

          <div className={cn("px-3 pt-4", collapsed && "md:hidden")}>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-faint" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setMenu(true)}
                onBlur={() => setTimeout(() => setMenu(false), 150)}
                placeholder="Menu or company"
                className="w-full rounded-lg border border-line bg-paper py-2 pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-pine"
              />
              {menu && hits.length > 0 && (
                <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-card shadow-sm">
                  {hits.map((hit) =>
                    hit.kind === "Line" ? (
                      <button
                        key={hit.label}
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-pine-soft"
                        onMouseDown={() => {
                          setProduct(hit.id, hit.bu);
                          setQuery("");
                        }}
                      >
                        <span className="text-xs text-faint">{hit.kind}</span>
                        <div>{hit.label}</div>
                      </button>
                    ) : (
                      <Link
                        key={hit.label}
                        to={hit.to}
                        className="block px-3 py-2 text-sm hover:bg-pine-soft"
                      >
                        <span className="text-xs text-faint">{hit.kind}</span>
                        <div>{hit.label}</div>
                      </Link>
                    ),
                  )}
                </div>
              )}
            </div>
          </div>

          <div className={cn("px-4 pt-4", collapsed && "md:hidden")}>
            <div className="text-xs font-semibold tracking-widest text-faint">COMPANY</div>
            <label className="mt-2 block">
              <span className="sr-only">JSSI line</span>
              <select
                value={product.retired ? "all" : productId}
                onChange={(e) => {
                  const next = products.find((p) => p.id === e.target.value);
                  if (next && !next.retired) setProduct(next.id, next.bu);
                }}
                className="w-full border border-line bg-card px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.retired}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={cn("px-4 pt-4", collapsed && "md:hidden")}>
            <div className="text-xs font-semibold tracking-widest text-faint">TYPE</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                onClick={() => setProduct("all", "all")}
                className={cn("px-2.5 py-1 text-xs font-medium", bu === "all" ? "bg-pine text-pine-ink" : "bg-chip text-ink hover:bg-line")}
              >
                All
              </button>
              {units.map((u) =>
                u.retired ? (
                  <span key={u.id} className="cursor-not-allowed bg-chip px-2.5 py-1 text-xs text-faint line-through" title="Retired">
                    {u.label}
                  </span>
                ) : (
                  <button
                    key={u.id}
                    onClick={() => {
                      if (product.bu === u.id) {
                        setBu(u.id);
                        return;
                      }
                      const line = products.find((p) => p.bu === u.id && !p.retired);
                      if (line) setProduct(line.id, u.id);
                    }}
                    className={cn(
                      "px-2.5 py-1 text-xs font-medium",
                      bu === u.id ? "bg-pine text-pine-ink" : "bg-chip text-ink hover:bg-line",
                    )}
                  >
                    {u.label}
                  </button>
                ),
              )}
            </div>
          </div>

          <nav className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto px-2">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = "exact" in item && item.exact ? path === item.to : path === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink hover:bg-chip",
                    active && "bg-pine-soft font-semibold text-pine",
                    collapsed && "md:justify-center md:px-0",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className={cn(collapsed && "md:hidden")}>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className={cn("border-t border-line px-3 py-3", collapsed && "md:px-2")}>
            <Link
              to="/contact"
              className={cn(
                "flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-chip",
                path === "/contact" && "bg-pine-soft font-semibold text-pine",
                collapsed && "md:justify-center",
              )}
            >
              <Mail className="size-4" />
              <span className={cn(collapsed && "md:hidden")}>Contact</span>
            </Link>
            <p className={cn("px-2 pt-2 text-xs text-faint", collapsed && "md:hidden")}>
              US market. {peers.length} peers.
            </p>
            <Link to="/runs" className={cn("block px-2 pt-1 text-sm font-semibold text-link", collapsed && "md:hidden")}>
              Run a live Glance
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 border-b border-line bg-paper px-4 py-3 md:hidden">
            <button aria-label="Open menu" onClick={() => setRail(true)} className="grid size-10 place-items-center rounded-lg border border-line">
              <Menu className="size-5" />
            </button>
            <div className="min-w-0">
              <div className="truncate font-serif text-lg leading-none">JSSI</div>
              <div className="truncate text-xs text-muted">
                {product.name} · {scopeOf(bu).full}
              </div>
            </div>
          </div>
          <div className="flex justify-end px-5 pt-4 md:px-10">
            <button type="button" onClick={() => setGuide("page")} className="inline-flex items-center gap-2 border border-line bg-card px-3 py-1.5 text-sm font-semibold text-navy">
              <Info className="size-4 text-link" />
              About this page
            </button>
          </div>
          <main className="mx-auto w-full max-w-5xl px-5 py-6 md:px-10 md:py-8">{children}</main>
          <GuideTray />
        </div>
      </div>
    </div>
  );
}

export function useFocus() {
  const productId = useApp((s) => s.productId);
  const bu = useApp((s) => s.bu);
  return { product: productById(productId), bu, unit: scopeOf(bu), productId };
}
