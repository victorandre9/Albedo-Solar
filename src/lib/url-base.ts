import "server-only";
import { headers } from "next/headers";

/** URL base fixa (APP_URL) quando configurada; senão, a do próprio acesso. */
export async function urlBase(): Promise<string> {
  const fixa = process.env.APP_URL?.replace(/\/$/, "");
  if (fixa) return fixa;
  const h = await headers();
  if (!h.get("host")) throw new Error("Defina APP_URL.");
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
