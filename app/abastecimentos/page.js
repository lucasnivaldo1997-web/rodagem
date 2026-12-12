'use client';
import Crud from '@/components/Crud';
import { dicaAbastecimento } from '@/components/Form';
import { brl, calcConsumo, n, num } from '@/lib/calc';
import { numCSV } from '@/lib/csv';

const calcular = (rows) => {
  const c = calcConsumo(rows);
  const out = {};
  for (const r of rows) out[r.id] = { kml: c[r.id]?.kml ?? null, custoKm: c[r.id]?.custoKm ?? null, precoL: n(r.litros) ? n(r.valor) / n(r.litros) : null };
  return out;
};
const extras = [
  { k: 'precoL', l: 'R$/litro', v: (r, c) => (c[r.id]?.precoL ? brl(c[r.id].precoL) : ''), csv: (r, c) => numCSV(c[r.id]?.precoL) },
  { k: 'kml', l: 'Consumo (km/l)', v: (r, c) => (c[r.id]?.kml ? num(c[r.id].kml, 1) : ''), csv: (r, c) => numCSV(c[r.id]?.kml) },
  { k: 'custoKm', l: 'Custo por km', v: (r, c) => (c[r.id]?.custoKm ? brl(c[r.id].custoKm) : ''), csv: (r, c) => numCSV(c[r.id]?.custoKm) },
];
export default function Page() {
  return <Crud tabela="abastecimentos" calcular={calcular} colunasExtra={extras} formExtra={dicaAbastecimento} />;
}
