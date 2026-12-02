export function enderecoTexto(i: { logradouro: string; numero?: string | null; bairro: string; cidade: string; uf: string }): string {
  return `${i.logradouro}${i.numero ? `, ${i.numero}` : ""} - ${i.bairro}, ${i.cidade} - ${i.uf}`;
}

/** Link do Google Maps com as paradas na ordem (a última é o destino). Abre o app de mapas no celular. */
export function linkRota(enderecos: string[]): string | null {
  if (enderecos.length === 0) return null;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", enderecos[enderecos.length - 1]);
  if (enderecos.length > 1) url.searchParams.set("waypoints", enderecos.slice(0, -1).join("|"));
  url.searchParams.set("travelmode", "driving");
  return url.toString();
}
