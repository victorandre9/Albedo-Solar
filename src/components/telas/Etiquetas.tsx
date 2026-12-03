import QRCode from "qrcode";

export type Etiqueta = { codigo: string; nome: string; detalhe?: string };

/** Folha de etiquetas para imprimir: QR leva a /q/CODIGO (pede login). */
export async function Etiquetas({ itens, base, marca }: { itens: Etiqueta[]; base: string; marca: string }) {
  const svgs = await Promise.all(itens.map((i) => QRCode.toString(`${base}/q/${i.codigo}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" })));
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4 print:gap-2">
      {itens.map((i, n) => (
        <li key={i.codigo} className="flex break-inside-avoid flex-col items-center gap-1 rounded-xl border border-borda bg-white p-3 text-center text-black">
          <div className="w-32" role="img" aria-label={`QR do código ${i.codigo}`} dangerouslySetInnerHTML={{ __html: svgs[n] }} />
          <span className="font-mono text-lg font-bold tracking-widest">{i.codigo}</span>
          <span className="text-sm font-semibold">{i.nome}</span>
          {i.detalhe && <span className="text-xs">{i.detalhe}</span>}
          <span className="text-xs">{marca}</span>
        </li>
      ))}
    </ul>
  );
}
