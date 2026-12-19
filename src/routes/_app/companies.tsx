import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { strengthLabel, units, type Bu, type Strength, type Threat } from "@/data/bus";
import { peersInScope, type Peer } from "@/data/peers";
import { useFocus } from "@/components/shell";
import { GuideButton } from "@/components/guide";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/companies")({
  component: Companies,
});

const threats: Array<Threat | "All"> = ["All", "High", "Medium", "Low"];

function Companies() {
  const { unit, bu } = useFocus();
  const [q, setQ] = useState("");
  const [threat, setThreat] = useState<Threat | "All">("All");
  const [onlyMain, setOnlyMain] = useState(false);
  const [open, setOpen] = useState<Peer | null>(null);

  const rows = useMemo(() => {
    return peersInScope(bu).filter((p) => {
      if (threat !== "All" && p.threat !== threat) return false;
      const here = bu === "all" ? undefined : p.units[bu];
      const mainish =
        bu === "all"
          ? Object.entries(p.units).some(([u, s]) => u !== "advisory" && (s === "main" || s === "strong"))
          : here === "main" || here === "strong";
      if (onlyMain && !mainish) return false;
      if (!q.trim()) return true;
      const hay = `${p.id} ${p.name} ${p.segment} ${p.note ?? ""}`.toLowerCase();
      return hay.includes(q.trim().toLowerCase());
    });
  }, [bu, q, threat, onlyMain]);

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">PEERS · {unit.full.toUpperCase()}</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        Companies
        <GuideButton topic="companies" label="About the peer list" />
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed">
        {rows.length} peers {bu === "all" ? "across the active units. Advisory is retired and left out." : `that show up in ${unit.full}. Main and Strong are the ones a buyer would actually name. The rest reach into this unit from somewhere else.`}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search peers"
          className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm md:w-64"
        />
        {threats.map((t) => (
          <button
            key={t}
            onClick={() => setThreat(t)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm",
              threat === t ? "bg-pine text-pine-ink" : "bg-chip",
            )}
          >
            {t}
          </button>
        ))}
        <button
          onClick={() => setOnlyMain((v) => !v)}
          className={cn("rounded-full px-3 py-1.5 text-sm", onlyMain ? "bg-pine text-pine-ink" : "bg-chip")}
        >
          Main and strong
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-card">
        <div className="hidden grid-cols-12 gap-2 border-b border-line px-4 py-3 text-xs font-semibold tracking-wide text-faint md:grid">
          <div className="col-span-1">ID</div>
          <div className="col-span-4">Peer</div>
          <div className="col-span-3">Segment</div>
          <div className="col-span-2">Threat</div>
          <div className="col-span-2 flex items-center gap-1">
            {bu === "all" ? "Active units" : "In this unit"}
            <GuideButton topic="strength" label="What the strength labels mean" />
          </div>
        </div>
        <ul>
          {rows.map((p) => (
            <li key={p.id} className="border-b border-line last:border-0">
              <button
                onClick={() => setOpen(p)}
                className="grid w-full grid-cols-1 gap-1 px-4 py-3 text-left hover:bg-pine-soft md:grid-cols-12 md:items-center md:gap-2"
              >
                <span className="text-xs text-faint md:col-span-1">{p.id}</span>
                <span className="font-medium md:col-span-4">{p.name}</span>
                <span className="text-sm text-muted md:col-span-3">{p.segment}</span>
                <span className="md:col-span-2">
                  <ThreatPill threat={p.threat} />
                </span>
                <span className="md:col-span-2">
                  {bu === "all" ? (
                    <span className="text-sm text-muted">
                      {(() => {
                        const n = units.filter((u) => !u.retired && p.units[u.id]).length;
                        return `${n} ${n === 1 ? "unit" : "units"}`;
                      })()}
                    </span>
                  ) : (
                    <StrengthPill value={p.units[bu]} />
                  )}
                </span>
              </button>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-8 text-sm text-muted">No peers match.</li>}
        </ul>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" onClick={() => setOpen(null)}>
          <aside
            className="h-full w-full max-w-md overflow-y-auto bg-card p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-semibold tracking-widest text-faint">{open.id}</p>
            <h2 className="mt-1 font-serif text-3xl">{open.name}</h2>
            <p className="mt-2 text-sm text-muted">
              {open.segment} · {open.threat} threat
              {open.domain ? ` · ${open.domain}` : ""}
            </p>
            {open.note && <p className="mt-4 text-sm leading-relaxed">{open.note}</p>}
            <h3 className="mt-6 text-xs font-semibold tracking-widest text-faint">WHERE THEY COMPETE</h3>
            <ul className="mt-3 space-y-2">
              {units.map((u) => (
                <li key={u.id} className={cn("flex items-center justify-between gap-3 text-sm", u.retired && "text-faint line-through")}>
                  <span>{u.full}{u.retired ? " · retired" : ""}</span>
                  <StrengthPill value={open.units[u.id as Bu]} empty="—" />
                </li>
              ))}
            </ul>
            <button onClick={() => setOpen(null)} className="mt-8 text-sm font-semibold text-link">
              Close
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}

function ThreatPill({ threat }: { threat: Threat }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold",
        threat === "High" && "bg-pine text-pine-ink",
        threat === "Medium" && "bg-chip text-brass",
        threat === "Low" && "bg-chip text-muted",
      )}
    >
      {threat}
    </span>
  );
}

function StrengthPill({ value, empty = "None" }: { value?: Strength; empty?: string }) {
  if (!value) return <span className="text-xs text-faint">{empty}</span>;
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold",
        value === "main" && "bg-pine text-pine-ink",
        value === "strong" && "bg-pine-soft text-pine",
        (value === "partial" || value === "weak" || value === "claim") && "bg-chip text-ink",
      )}
    >
      {strengthLabel[value]}
    </span>
  );
}
