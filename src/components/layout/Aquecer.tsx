"use client";

import { useEffect } from "react";

/** Na tela de entrada: acorda o servidor em segundo plano enquanto a pessoa escolhe o perfil. */
export function Aquecer() {
  useEffect(() => {
    fetch("/api/aquecer", { cache: "no-store" }).catch(() => {});
  }, []);
  return null;
}
