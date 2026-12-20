import { useRef, type ReactNode } from "react";
import { GuideButton } from "@/components/guide";
import { downloadShot } from "@/lib/export-report";
import type { GuideTopic } from "@/lib/store";
import type { Report } from "@/lib/report";

export function ReportPanel({
  title,
  subtitle,
  topic,
  slug,
  report,
  children,
  toolbar,
  actions,
}: {
  title: string;
  subtitle?: string;
  topic: GuideTopic;
  slug: string;
  report: Report;
  children: ReactNode;
  toolbar?: ReactNode;
  actions?: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  return (
    <section ref={ref} className="overflow-visible rounded-xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-2xl text-navy">{title}</h2>
            <GuideButton topic={topic} label={`What ${title} means`} />
          </div>
          {subtitle && <p className="mt-1 max-w-3xl text-sm text-muted">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button
          type="button"
          className="rounded-lg border border-line bg-paper px-2 py-1 text-xs font-semibold text-navy"
          onClick={() => {
            if (ref.current) void downloadShot(ref.current, report, slug);
          }}
        >
          PNG
        </button>
        </div>
      </div>
      {toolbar}
      <div className="mt-3 overflow-visible">{children}</div>
    </section>
  );
}
