"use client";

import { useEffect } from "react";

/** Registra o service worker do app de campo (abrir sem sinal). */
export function RegistraSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
