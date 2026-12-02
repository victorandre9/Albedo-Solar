/** Item ativo: rota exata, ou subrota quando o item não é a raiz de uma seção. */
export function estaAtivo(rotaAtual: string, href: string, raiz = false): boolean {
  if (rotaAtual === href) return true;
  return !raiz && rotaAtual.startsWith(`${href}/`);
}
