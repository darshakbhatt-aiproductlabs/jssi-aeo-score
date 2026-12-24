import { useEffect } from "react";

/** One pointer listener for the whole desk. Sets --px/--py on the glass under the cursor. */
export function useGlassSheen() {
  useEffect(() => {
    let frame = 0;
    let last: PointerEvent | null = null;
    const paint = () => {
      frame = 0;
      const event = last;
      if (!event) return;
      const node = (event.target as Element | null)?.closest?.(
        ".glass-panel, .glass-card, .glass-sub, .glass-pill, .glass-orb, .glass-thumb",
      );
      if (!(node instanceof HTMLElement)) return;
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      node.style.setProperty("--px", `${x}%`);
      node.style.setProperty("--py", `${y}%`);
    };
    const onMove = (event: PointerEvent) => {
      last = event;
      if (frame) return;
      frame = requestAnimationFrame(paint);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}
