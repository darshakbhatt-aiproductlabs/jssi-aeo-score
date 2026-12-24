import { create } from "zustand";
import type { Bu, Scope } from "@/data/bus";
import type { Intent, PromptRow } from "@/data/prompts";
import { DEFAULT_MODEL, modelById, type PlanId } from "@/lib/engines";
import type { Fan } from "@/lib/fan";
import type { Evaluation } from "@/lib/judge";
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

export type GuideTopic =
  | "home"
  | "aeo"
  | "dashboard"
  | "voice"
  | "companies"
  | "strength"
  | "prompts"
  | "add-question"
  | "weight"
  | "operator"
  | "runs"
  | "groups"
  | "filters"
  | "rivals"
  | "saved"
  | "in-run"
  | "results"
  | "reading"
  | "models"
  | "claims"
  | "trusted"
  | "publish"
  | "scoreboard"
  | "mention"
  | "intents"
  | "actions"
  | "peersat"
  | "domains"
  | "owned"
  | "optimize"
  | "articles"
  | "brief"
  | "progress"
  | "sources"
  | "fanout"
  | "takeaway"
  | "history"
  | "matrix"
  | "answers"
  | "siteaccess"
  | "desk"
  | "model"
  | "log"
  | "plans"
  | "phase2";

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
  moment?: string;
  persona?: string;
  read?: "primary" | "second";
  pass?: number;
  turn?: 1 | 2;
  judge?: Evaluation;
  fan?: Fan;
} & Score;

export type RunFilters = {
  group: string;
  source: "all" | "pack" | "custom";
  intent: "all" | Intent;
  voice: "all" | "clean" | "asr";
  rivalFilter: "any" | "yes" | "no";
  unitFilter: "all" | Bu;
  weight: string;
  search: string;
  persona: "all" | "dom" | "owner" | "broker" | "technician" | "pilot";
};

export type Composer = {
  scope: string;
  picked: string[];
  rivals: string[];
  name: string;
  plan: PlanId;
  filters: RunFilters;
  second: boolean;
  repeat: boolean;
  follow: boolean;
  modelA: string;
  modelB: string;
};

export type SavedSetup = {
  id: string;
  name: string;
  createdAt: string;
  bu: Scope;
  productId: string;
  promptIds: string[];
  rivals: string[];
  plan: PlanId;
  second: boolean;
  modelA?: string;
  modelB?: string;
};

export const emptyFilters: RunFilters = {
  group: "all",
  source: "all",
  intent: "all",
  voice: "all",
  rivalFilter: "any",
  unitFilter: "all",
  weight: "any",
  search: "",
  persona: "all",
};

const emptyComposer: Composer = {
  scope: "",
  picked: [],
  rivals: [],
  name: "",
  plan: "glance",
  filters: emptyFilters,
  second: false,
  repeat: false,
  follow: false,
  modelA: "",
  modelB: "",
};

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
  expected?: number;
  status?: "running" | "done" | "error";
  error?: string;
  rows: AnswerRow[];
};

type State = {
  productId: string;
  bu: Scope;
  railOpen: boolean;
  guide: GuideTopic | null;
  collapsed: boolean;
  runs: Analysis[];
  setups: SavedSetup[];
  composer: Composer;
  custom: PromptRow[];
  openRunId: string | null;
  deskToken: string | null;
  deskEmail: string | null;
  model: string;
  people: DeskPerson[];
  audit: AuditEvent[];
  tasks: Record<string, "open" | "drafted" | "live">;
  theme: ThemeMode;
  hydrated: boolean;
  setProduct: (id: string, bu: Scope) => void;
  setBu: (bu: Scope) => void;
  setRail: (open: boolean) => void;
  setGuide: (topic: GuideTopic | null) => void;
  setCollapsed: (v: boolean) => void;
  addRun: (run: Analysis) => void;
  appendRunRows: (id: string, rows: AnswerRow[]) => void;
  patchRun: (id: string, partial: Partial<Analysis>) => void;
  saveSetup: (setup: SavedSetup) => void;
  deleteSetup: (id: string) => void;
  patchComposer: (partial: Partial<Composer>) => void;
  addCustom: (row: PromptRow) => void;
  addMany: (rows: PromptRow[]) => void;
  setOpenRun: (id: string | null) => void;
  setDesk: (email: string, token: string) => void;
  clearDesk: () => void;
  setModel: (model: string) => void;
  deleteRun: (id: string) => void;
  importRuns: (incoming: Analysis[]) => number;
  record: (email: string, action: AuditAction, detail: string) => void;
  setTask: (question: string, state: "open" | "drafted" | "live") => void;
  setTheme: (theme: ThemeMode) => void;
  clearRuns: () => void;
  hydrate: () => void;
};

export type ThemeMode = "light" | "dark";

const THEME_KEY = "jssi-theme";

export function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme: ThemeMode) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle("dark", theme === "dark");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#08090a" : "#f6f8fb");
}

const KEY = "jssi-aeo-v1";
const DESK = "jssi-desk";

export const useApp = create<State>((set, get) => ({
  productId: "all",
  bu: "all",
  railOpen: false,
  guide: null,
  collapsed: false,
  runs: [],
  setups: [],
  composer: emptyComposer,
  custom: [],
  openRunId: null,
  deskToken: null,
  deskEmail: null,
  model: DEFAULT_MODEL,
  people: seedPeople,
  audit: [],
  tasks: {},
  theme: "light",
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
  setGuide: (guide) => set({ guide }),
  setCollapsed: (collapsed) => set({ collapsed }),
  addRun: (run) => {
    set({ runs: [run, ...get().runs].slice(0, 24), openRunId: run.id });
    persist(get());
  },
  appendRunRows: (id, rows) => {
    set({
      runs: get().runs.map((run) => (run.id === id ? { ...run, rows: [...run.rows, ...rows] } : run)),
    });
    persist(get());
  },
  patchRun: (id, partial) => {
    set({
      runs: get().runs.map((run) => (run.id === id ? { ...run, ...partial } : run)),
    });
    persist(get());
  },
  saveSetup: (setup) => {
    set({ setups: [setup, ...get().setups.filter((item) => item.id !== setup.id)].slice(0, 40) });
    persist(get());
  },
  deleteSetup: (id) => {
    set({ setups: get().setups.filter((item) => item.id !== id) });
    persist(get());
  },
  patchComposer: (partial) => {
    const current = get().composer;
    set({
      composer: {
        ...current,
        ...partial,
        filters: partial.filters ? { ...current.filters, ...partial.filters } : current.filters,
      },
    });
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
  importRuns: (incoming) => {
    const seen = new Set(get().runs.map((run) => run.id));
    const fresh = incoming.filter((run) => run?.id && Array.isArray(run.rows) && !seen.has(run.id));
    if (!fresh.length) return 0;
    const runs = [...fresh, ...get().runs].slice(0, 24);
    set({ runs, openRunId: fresh[0].id });
    persist(get());
    return fresh.length;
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
  setTask: (question, state) => {
    set({ tasks: { ...get().tasks, [question]: state } });
    persist(get());
  },
  setTheme: (theme) => {
    set({ theme });
    if (typeof window === "undefined") return;
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
  },
  clearRuns: () => {
    set({ runs: [], openRunId: null });
    persist(get());
  },
  hydrate: () => {
    if (get().hydrated || typeof window === "undefined") return;
    const theme = readStoredTheme();
    applyTheme(theme);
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
          runs: (saved.runs ?? []).map((run) =>
            run.status === "running"
              ? { ...run, status: "error" as const, error: "This run stopped before it finished. Start it again." }
              : run,
          ),
          setups: saved.setups ?? [],
          composer: {
            ...emptyComposer,
            ...(saved.composer ?? {}),
            filters: { ...emptyFilters, ...(saved.composer?.filters ?? {}) },
          },
          custom: saved.custom ?? [],
          model: (saved.model ?? DEFAULT_MODEL) === "gpt-4.1" ? DEFAULT_MODEL : modelById(saved.model ?? DEFAULT_MODEL).id,
          people: saved.people?.length ? saved.people : seedPeople,
          audit: saved.audit ?? [],
          tasks: saved.tasks ?? {},
          theme,
          deskEmail,
          deskToken,
          hydrated: true,
        });
        return;
      }
    } catch {
      /* ignore broken storage */
    }
    set({ hydrated: true, deskEmail, deskToken, theme });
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
      setups: state.setups,
      composer: state.composer,
      custom: state.custom,
      model: state.model,
      people: state.people,
      audit: state.audit,
      tasks: state.tasks,
    }),
  );
}
