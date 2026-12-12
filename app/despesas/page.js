'use client';
import Crud from '@/components/Crud';
export default function Page() {
  return <Crud tabela="despesas" filtroExtra={{ k: 'tipo', l: 'Tipo', o: ['Manutenção', 'Despesa'] }} />;
}
