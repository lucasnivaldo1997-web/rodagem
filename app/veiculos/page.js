'use client';
import Crud from '@/components/Crud';
export default function Page() {
  return <Crud tabela="veiculos" linkLinha={(r) => `/veiculos/${r.id}`} filtroExtra={{ k: 'status', l: 'Situação', o: ['Ativo', 'Em manutenção', 'Reserva', 'Inativo'] }} />;
}
