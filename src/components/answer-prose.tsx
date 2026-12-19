import { cleanUrl } from "@/lib/score";
import type { ReactNode } from "react";

export function AnswerProse({ text }: { text: string }) {
  const lines = (text || "No answer stored.").replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="list-disc space-y-1 pl-5">
        {bullets.map((item, index) => <li key={index}>{inline(item)}</li>)}
      </ul>,
    );
    bullets = [];
  };
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      return;
    }
    const bullet = trimmed.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1]);
      return;
    }
    flush();
    const heading = trimmed.match(/^\*\*(.+)\*\*:?$/);
    if (heading) {
      blocks.push(<p key={index} className="font-semibold text-navy">{heading[1]}</p>);
      return;
    }
    blocks.push(<p key={index}>{inline(trimmed)}</p>);
  });
  flush();
  return <div className="space-y-2 text-sm leading-relaxed">{blocks}</div>;
}

function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, index) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = cleanUrl(link[2]);
      return <a key={index} className="text-link break-all" href={href} target="_blank" rel="noreferrer">{link[1]}</a>;
    }
    return <span key={index}>{part}</span>;
  });
}
