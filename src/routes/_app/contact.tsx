import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/_app/contact")({
  component: ContactPage,
});

function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">CONTACT</p>
      <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight">Contact</h1>
      <p className="mt-3 max-w-xl leading-relaxed">
        Notes stay in this browser. Use this when a peer is wrong, a unit is missing, or a question should be in the pack.
      </p>
      {sent ? (
        <p className="mt-6 rounded-2xl border border-line bg-card p-5 text-sm">Saved on this device. It is not emailed.</p>
      ) : (
        <form
          className="mt-6 max-w-xl space-y-3 rounded-2xl border border-line bg-card p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const note = {
              name: String(data.get("name") ?? ""),
              about: String(data.get("about") ?? ""),
              body: String(data.get("body") ?? ""),
              at: new Date().toISOString(),
            };
            const prev = JSON.parse(localStorage.getItem("jssi-notes") ?? "[]") as unknown[];
            localStorage.setItem("jssi-notes", JSON.stringify([note, ...prev].slice(0, 20)));
            setSent(true);
          }}
        >
          <label className="block text-sm">
            Name
            <input name="name" required className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2" />
          </label>
          <label className="block text-sm">
            About
            <select name="about" className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2">
              <option>A peer</option>
              <option>A prompt</option>
              <option>A business unit</option>
              <option>Something else</option>
            </select>
          </label>
          <label className="block text-sm">
            Note
            <textarea name="body" required rows={5} className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2" />
          </label>
          <button className="bg-cta px-4 py-2 text-sm font-semibold text-navy">Save note</button>
        </form>
      )}
    </div>
  );
}
