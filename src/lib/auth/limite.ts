/**
 * Limite de tentativas de login por chave (e-mail). Em memória: protege cada
 * instância; em produção com várias instâncias, trocar por armazenamento compartilhado.
 */
export function criarLimitador({ maximo, janelaMs }: { maximo: number; janelaMs: number }) {
  const tentativas = new Map<string, number[]>();
  return {
    /** Registra uma tentativa e diz se ainda está dentro do limite. */
    permitir(chave: string, agora = Date.now()): boolean {
      const recentes = (tentativas.get(chave) ?? []).filter((t) => agora - t < janelaMs);
      recentes.push(agora);
      tentativas.set(chave, recentes);
      return recentes.length <= maximo;
    },
    limpar(chave: string) {
      tentativas.delete(chave);
    },
  };
}

export const limiteLogin = criarLimitador({ maximo: 5, janelaMs: 15 * 60 * 1000 });
