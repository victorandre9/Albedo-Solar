/** DADOS DE EXEMPLO. */
export const HOJE_TECNICO_EXEMPLO = {
  data: "Quarta, 2 dez",
  dePlantao: true,
  pontoEntrada: "07:58",
  chamado: {
    titulo: "Disjuntor desarmando",
    cliente: "Padaria Pão Nosso",
    bairro: "Savassi",
    distanciaKm: 3.1,
    segundosRestantes: 24 * 60,
    /** Exemplo: número fictício. */
    telefone: "+5531900000000",
  },
  checklistVeiculo: { veiculo: "Fiorino", km: "48.210", fotos: 4, hora: "07:42" },
  agenda: [
    { hora: "10:30", tipo: "Laudo", tom: "secundaria", titulo: "Laudo de SPDA · Condomínio Ipê", detalhe: "Levar terrômetro e câmera termográfica" },
    { hora: "14:00", tipo: "Instalação", tom: "primaria", titulo: "Carregador veicular 7 kW", detalhe: "Residência · Buritis · kit separado" },
  ],
  estoqueFaltando: "Disjuntor 40 A",
} as const;
