/** Instante da requisição (ponto único para facilitar testes e evitar Date.now() solto em componentes). */
export function agoraMs(): number {
  return Date.now();
}
