import {
  BadgeDollarSign, Building2, CalendarDays, Car, CirclePlus, ClipboardList, Clock, Ellipsis,
  FileCheck2, FileText, Handshake, HardHat, IdCard, Landmark, LayoutDashboard, Package, Repeat,
  Settings, Siren, Truck, Users, Wallet, Wrench, Zap, type LucideProps,
} from "lucide-react";
import type { NomeIcone } from "@/lib/navegacao";

const ICONES: Record<NomeIcone, React.ComponentType<LucideProps>> = {
  painel: LayoutDashboard,
  plantao: Siren,
  comercial: Handshake,
  os: ClipboardList,
  projetos: HardHat,
  orgaos: Landmark,
  laudos: FileCheck2,
  contratos: Repeat,
  clientes: Users,
  estoque: Package,
  frota: Truck,
  ferramentas: Wrench,
  pessoas: IdCard,
  patrimonio: Building2,
  financeiro: Wallet,
  configuracoes: Settings,
  hoje: CalendarDays,
  chamado: Zap,
  ponto: Clock,
  veiculo: Car,
  mais: Ellipsis,
  novo: CirclePlus,
  propostas: FileText,
  comissao: BadgeDollarSign,
};

export function Icone({ nome, ...props }: { nome: NomeIcone } & LucideProps) {
  const Componente = ICONES[nome];
  return <Componente aria-hidden="true" strokeWidth={2} {...props} />;
}
