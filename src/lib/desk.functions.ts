import { createServerFn } from "@tanstack/react-start";

function deskEmail() {
  return (process.env.JSSI_DESK_EMAIL || "darshakbhatt94@gmail.com").trim().toLowerCase();
}

function deskSecret() {
  return process.env.JSSI_DESK_SECRET || process.env.JSSI_DESK_PASSWORD || "TestJSSI";
}

async function sign(body: string) {
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", deskSecret()).update(body).digest("hex");
}

export async function signDesk(email: string) {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const body = `${email}.${exp}`;
  return `${body}.${await sign(body)}`;
}

export async function readDesk(token: string | undefined | null) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 3) return null;
  const sig = parts.pop();
  const exp = parts.pop();
  const email = parts.join(".");
  if (!sig || !exp || !email || !/^\d+$/.test(exp)) return null;
  const { timingSafeEqual } = await import("node:crypto");
  const expect = await sign(`${email}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Date.now()) return null;
  return email;
}

export const engineStatus = createServerFn({ method: "GET" }).handler(async () => {
  return {
    openai: Boolean(process.env.OPENAI_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
    grok: Boolean(process.env.XAI_API_KEY),
    claude: Boolean(process.env.ANTHROPIC_API_KEY),
    perplexity: Boolean(process.env.PERPLEXITY_API_KEY),
  };
});

export const unlockDesk = createServerFn({ method: "POST" })
  .validator((input: { email?: string; password?: string }) => ({
    email: String(input?.email ?? "").trim().toLowerCase(),
    password: String(input?.password ?? ""),
  }))
  .handler(async ({ data }) => {
    const password = process.env.JSSI_DESK_PASSWORD || "TestJSSI";
    const emailOk = data.email === deskEmail();
    const passOk = data.password.length === password.length && data.password === password;
    if (!emailOk || !passOk) {
      return { ok: false as const, error: "That email or password is not on the desk." };
    }
    return { ok: true as const, token: await signDesk(data.email), email: data.email };
  });

export const confirmDesk = createServerFn({ method: "POST" })
  .validator((input: { token?: string; password?: string }) => ({
    token: String(input?.token ?? ""),
    password: String(input?.password ?? ""),
  }))
  .handler(async ({ data }) => {
    const who = await readDesk(data.token);
    if (!who) return { ok: false as const, error: "Unlock the desk first." };
    const password = process.env.JSSI_DESK_PASSWORD || "TestJSSI";
    const passOk = data.password.length === password.length && data.password === password;
    if (!passOk) return { ok: false as const, error: "That password does not match the desk." };
    return { ok: true as const, email: who };
  });
