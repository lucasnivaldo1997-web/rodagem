'use client';
import Crud from '@/components/Crud';
export default function Page() {
  return <Crud tabela="multas" filtroExtra={{ k: 'status', l: 'Situação', o: ['A pagar', 'Paga', 'Em recurso', 'Condutor indicado', 'Cancelada'] }} />;
}
