// Contas e formatação usadas em todo o sistema

export const n = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  const x = typeof v === 'number' ? v : parseFloat(String(v).replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
  return Number.isFinite(x) ? x : 0;
};
export const brl = (v) => n(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const num = (v, d = 0) => n(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const dataBR = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');

const pad = (x) => String(x).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoje = () => ymd(new Date());
export const mesAtual = () => hoje().slice(0, 7);
export const somaDias = (s, dias) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + dias); return ymd(d); };
export const somaMeses = (s, m) => { const d = new Date(s + 'T12:00'); d.setMonth(d.getMonth() + m); return ymd(d); };
export const diasAte = (s) => Math.round((new Date(s + 'T12:00') - new Date(hoje() + 'T12:00')) / 86400000);
export const fimDoMes = (ym) => { const [y, m] = ym.split('-').map(Number); return ymd(new Date(y, m, 0)); };
export const nomeMes = (ym, curto) => {
  const d = new Date(ym + '-15T12:00');
  if (!curto) return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const m = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  return ym.endsWith('-01') ? `${m}/${ym.slice(2, 4)}` : m;
};
export const mesesAte = (ym, qtd) => Array.from({ length: qtd }, (_, i) => somaMeses(ym + '-15', i - qtd + 1).slice(0, 7));

// Consumo: calculado só em abastecimentos com tanque cheio,
// somando os litros desde o último tanque cheio do mesmo veículo.
export function calcConsumo(abastecimentos) {
  const porVeic = {};
  for (const a of abastecimentos) (porVeic[a.veiculo_id] ||= []).push(a);
  const res = {};
  for (const lista of Object.values(porVeic)) {
    lista.sort((a, b) => n(a.km) - n(b.km));
    let ultimoCheio = null, litros = 0, valor = 0;
    for (const a of lista) {
      if (ultimoCheio === null) { if (a.tanque_cheio !== false) ultimoCheio = n(a.km); continue; }
      litros += n(a.litros); valor += n(a.valor);
      if (a.tanque_cheio !== false) {
        const km = n(a.km) - ultimoCheio;
        if (km > 0 && litros > 0) res[a.id] = { km, litros, valor, kml: km / litros, custoKm: valor / km };
        ultimoCheio = n(a.km); litros = 0; valor = 0;
      }
    }
  }
  return res;
}

export function statusLembrete(l, kmAtual, cfg = { km: 1000, dias: 15 }) {
  const proxKm = l.intervalo_km && l.ultimo_km != null && l.ultimo_km !== '' ? n(l.ultimo_km) + n(l.intervalo_km) : null;
  const proxData = l.intervalo_meses && l.ultima_data ? somaMeses(l.ultima_data, n(l.intervalo_meses)) : null;
  const faltaKm = proxKm != null ? proxKm - n(kmAtual) : null;
  const faltaDias = proxData ? diasAte(proxData) : null;
  let status = 'Em dia';
  if ((faltaKm != null && faltaKm <= 0) || (faltaDias != null && faltaDias <= 0)) status = 'Vencido';
  else if ((faltaKm != null && faltaKm <= cfg.km) || (faltaDias != null && faltaDias <= cfg.dias)) status = 'Próximo';
  if (l.ativo === false) status = 'Pausado';
  return { proxKm, proxData, faltaKm, faltaDias, status };
}

export function descreveFalta(s) {
  const p = [];
  if (s.faltaKm != null) p.push(s.faltaKm > 0 ? `faltam ${num(s.faltaKm)} km` : `passou ${num(-s.faltaKm)} km`);
  if (s.faltaDias != null) p.push(s.faltaDias > 0 ? `faltam ${s.faltaDias} dias` : s.faltaDias === 0 ? 'vence hoje' : `venceu há ${-s.faltaDias} dias`);
  return p.join(' · ');
}

export const ITENS_CHECKLIST = [
  'Pneus e estepe', 'Luzes e setas', 'Freios', 'Nível de óleo', 'Água do radiador', 'Limpador e para-brisa',
  'Documentos (CRLV)', 'Extintor e triângulo', 'Cinto de segurança', 'Lataria sem avarias', 'Limpeza interna', 'Tacógrafo / rastreador',
];

// Monta os alertas do painel
export function montaAlertas({ veiculos, motoristas, lembretes, multas, checklists }) {
  const A = [];
  const vMap = Object.fromEntries(veiculos.map((v) => [v.id, v]));
  for (const l of lembretes) {
    const v = vMap[l.veiculo_id]; if (!v || v.status === 'Inativo') continue;
    const s = statusLembrete(l, v.km_atual);
    if (s.status === 'Vencido' || s.status === 'Próximo')
      A.push({ nivel: s.status === 'Vencido' ? 2 : 1, tipo: 'Manutenção', titulo: `${v.placa}: ${l.servico}`, detalhe: descreveFalta(s), link: '/lembretes' });
  }
  for (const m of multas) {
    if (m.status !== 'A pagar' || !m.vencimento) continue;
    const d = diasAte(m.vencimento);
    if (d <= 10) A.push({ nivel: d < 0 ? 2 : 1, tipo: 'Multa', titulo: `${vMap[m.veiculo_id]?.placa || '?'}: ${brl(m.valor)}`, detalhe: d < 0 ? `venceu em ${dataBR(m.vencimento)}` : `vence em ${dataBR(m.vencimento)}`, link: '/multas' });
  }
  for (const m of motoristas) {
    if (!m.ativo || !m.validade_cnh) continue;
    const d = diasAte(m.validade_cnh);
    if (d <= 30) A.push({ nivel: d < 0 ? 2 : 1, tipo: 'CNH', titulo: `CNH de ${m.nome}`, detalhe: d < 0 ? `vencida desde ${dataBR(m.validade_cnh)}` : `vence em ${dataBR(m.validade_cnh)}`, link: '/motoristas' });
  }
  for (const v of veiculos) {
    if (v.status === 'Inativo') continue;
    for (const [campo, nome] of [['venc_licenciamento', 'Licenciamento'], ['venc_seguro', 'Seguro']]) {
      if (!v[campo]) continue;
      const d = diasAte(v[campo]);
      if (d <= 30) A.push({ nivel: d < 0 ? 2 : 1, tipo: 'Documento', titulo: `${v.placa}: ${nome}`, detalhe: d < 0 ? `vencido desde ${dataBR(v[campo])}` : `vence em ${dataBR(v[campo])}`, link: `/veiculos/${v.id}` });
    }
  }
  const ultimo = {};
  for (const c of checklists) if (!ultimo[c.veiculo_id] || c.data > ultimo[c.veiculo_id].data) ultimo[c.veiculo_id] = c;
  for (const c of Object.values(ultimo)) {
    if (c.problemas > 0) {
      const itens = Object.entries(c.itens || {}).filter(([, s]) => s === 'Problema').map(([k]) => k);
      A.push({ nivel: 1, tipo: 'Checklist', titulo: `${vMap[c.veiculo_id]?.placa || '?'}: ${c.problemas} item(ns) com problema`, detalhe: itens.join(', '), link: '/checklists' });
    }
  }
  return A.sort((a, b) => b.nivel - a.nivel);
}

// Soma custos por veículo e mês a partir dos lançamentos
export function custosPorVeiculo({ abastecimentos, despesas, multas }, consumo) {
  const r = {};
  const linha = (vid) => (r[vid] ||= { combustivel: 0, manutencao: 0, despesas: 0, multas: 0, litros: 0, kmTrecho: 0, litrosTrecho: 0, abastecimentos: 0 });
  for (const a of abastecimentos) {
    const l = linha(a.veiculo_id); l.combustivel += n(a.valor); l.litros += n(a.litros); l.abastecimentos++;
    const c = consumo[a.id]; if (c) { l.kmTrecho += c.km; l.litrosTrecho += c.litros; }
  }
  for (const d of despesas) { const l = linha(d.veiculo_id); if (d.tipo === 'Manutenção') l.manutencao += n(d.valor); else l.despesas += n(d.valor); }
  for (const m of multas) linha(m.veiculo_id).multas += n(m.valor);
  for (const l of Object.values(r)) {
    l.total = l.combustivel + l.manutencao + l.despesas + l.multas;
    l.kml = l.litrosTrecho ? l.kmTrecho / l.litrosTrecho : 0;
    l.custoKm = l.kmTrecho ? l.total / l.kmTrecho : 0;
  }
  return r;
}
