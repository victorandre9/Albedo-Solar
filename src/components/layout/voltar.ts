/** Para onde o botão voltar leva quando não há tela anterior no histórico (link aberto direto). */
export function destinoVoltar(rota: string, inicio: string): string {
  const partes = rota.split("?")[0].split("/").filter(Boolean);
  if (partes.length <= 1) return inicio;
  const pai = `/${partes.slice(0, -1).join("/")}`;
  // Rotas de detalhe ("/painel/detalhe/X") não têm tela própria no meio: volta ao início.
  return pai.endsWith("/detalhe") ? inicio : pai;
}

/** Na tela inicial do app não há para onde voltar. */
export const mostrarVoltar = (rota: string, inicios: readonly string[]) => !inicios.includes(rota.split("?")[0].replace(/\/$/, "") || "/");
