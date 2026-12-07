import { create } from "zustand";
import type { Scope } from "@/data/bus";
import type { PromptRow } from "@/data/prompts";
import { DEFAULT_MODEL, modelById } from "@/lib/engines";
import type { Score } from "@/lib/score";

export const DESK_ADMIN = "darshakbhatt94@gmail.com";

export type AuditAction = "unlock" | "lock" | "model" | "run" | "delete" | "person";

export type AuditEvent = {
  id: string;
  at: string;
  email: string;
  action: AuditAction;
  detail: string;
};

export type DeskPerson = {
  email: string;
  role: "admin" | "member";
  addedAt: string;
};

const seedPeople: DeskPerson[] = [{ email: DESK_ADMIN, role: "admin", addedAt: "2026-12-07" }];

export type Mode = "glance" | "pulse" | "dossier";

export type AnswerRow = {
  promptId: string;
  text: string;
  intent: string;
  weight: number;
  asr: boolean;
  engine: string;
  answer: string;
  live: boolean;
} & Score;

export type Analysis = {
  id: string;
  createdAt: string;
  mode: Mode;
  bu: Scope;
  productId: string;
  rivals: string[];
  live: boolean;
  name?: string;
  model?: string;
  note?: string;
  rows: AnswerRow[];
};

type State = {
  productId: string;
  bu: Scope;
  railOpen: boolean;
  collapsed: boolean;
  runs: Analysis[];
  custom: PromptRow[];
  openRunId: string | null;
  deskToken: string | null;
  deskEmail: string | null;
  model: string;
  people: DeskPerson[];
  audit: AuditEvent[];
  hydrated: boolean;
  setProduct: (id: string, bu: Scope) => void;
  setBu: (bu: Scope) => void;
  setRail: (open: boolean) => void;
  setCollapsed: (v: boolean) => void;
  addRun: (run: Analysis) => void;
  addCustom: (row: PromptRow) => void;
  addMany: (rows: PromptRow[]) => void;
  setOpenRun: (id: string | null) => void;
  setDesk: (email: string, token: string) => void;
  clearDesk: () => void;
  setModel: (model: string) => void;
  deleteRun: (id: string) => void;
  record: (email: string, action: AuditAction, detail: string) => void;
  clearRuns: () => void;
  hydrate: () => void;
};

const KEY = "jssi-aeo-v1";
const DESK = "jssi-desk";

export const useApp = create<State>((set, get) => ({
  productId: "all",
  bu: "all",
  railOpen: false,
  collapsed: false,
  runs: [],
  custom: [],
  openRunId: null,
  deskToken: null,
  deskEmail: null,
  model: DEFAULT_MODEL,
  people: seedPeople,
  audit: [],
  hydrated: false,
  setProduct: (productId, bu) => {
    set({ productId, bu });
    persist(get());
  },
  setBu: (bu) => {
    set({ bu });
    persist(get());
  },
  setRail: (railOpen) => set({ railOpen }),
  setCollapsed: (collapsed) => set({ collapsed }),
  addRun: (run) => {
    set({ runs: [run, ...get().runs].slice(0, 24), openRunId: run.id });
    persist(get());
  },
  addCustom: (row) => {
    set({ custom: [row, ...get().custom].slice(0, 400) });
    persist(get());
  },
  addMany: (rows) => {
    if (!rows.length) return;
    set({ custom: [...rows, ...get().custom].slice(0, 400) });
    persist(get());
  },
  setOpenRun: (openRunId) => set({ openRunId }),
  setDesk: (deskEmail, deskToken) => {
    set({ deskEmail, deskToken });
    if (typeof window !== "undefined") sessionStorage.setItem(DESK, JSON.stringify({ deskEmail, deskToken }));
  },
  clearDesk: () => {
    set({ deskEmail: null, deskToken: null });
    if (typeof window !== "undefined") sessionStorage.removeItem(DESK);
  },
  setModel: (model) => {
    set({ model: modelById(model).id });
    persist(get());
  },
  deleteRun: (id) => {
    const runs = get().runs.filter((run) => run.id !== id);
    set({ runs, openRunId: get().openRunId === id ? (runs[0]?.id ?? null) : get().openRunId });
    persist(get());
  },
  record: (email, action, detail) => {
    const event: AuditEvent = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      email,
      action,
      detail: detail.slice(0, 240),
    };
    set({ audit: [event, ...get().audit].slice(0, 200) });
    persist(get());
  },
  clearRuns: () => {
    set({ runs: [], openRunId: null });
    persist(get());
  },
  hydrate: () => {
    if (get().hydrated || typeof window === "undefined") return;
    let deskEmail: string | null = null;
    let deskToken: string | null = null;
    try {
      const desk = JSON.parse(sessionStorage.getItem(DESK) || "null") as { deskEmail?: string; deskToken?: string } | null;
      deskEmail = desk?.deskEmail ?? null;
      deskToken = desk?.deskToken ?? null;
    } catch {
      /* ignore */
    }
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<State>;
        const bu = saved.bu === "advisory" ? "all" : (saved.bu ?? "all");
        const productId = saved.productId === "advisory" ? "all" : (saved.productId ?? "all");
        set({
          productId,
          bu,
          runs: saved.runs ?? [],
          custom: saved.custom ?? [],
          model: modelById(saved.model ?? DEFAULT_MODEL).id,
          people: saved.people?.length ? saved.people : seedPeople,
          audit: saved.audit ?? [],
          deskEmail,
          deskToken,
          hydrated: true,
        });
        return;
      }
    } catch {
      /* ignore broken storage */
    }
    set({ hydrated: true, deskEmail, deskToken });
  },
}));

function persist(state: State) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    KEY,
    JSON.stringify({
      productId: state.productId,
      bu: state.bu,
      runs: state.runs,
      custom: state.custom,
      model: state.model,
      people: state.people,
      audit: state.audit,
    }),
  );
}
