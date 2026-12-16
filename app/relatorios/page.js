'use client';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/components/App';
import { api } from '@/lib/backend';
import { brl, num, n, mesAtual, fimDoMes, somaMeses, somaDias, calcConsumo, nomeMes, hoje } from '@/lib/calc';
import { baixarCSV, numCSV } from '@/lib/csv';
import { PESSOAL } from '@/lib/config';

const TODOS = [['veiculo', 'Veículo'], ['centro', 'Centro de custo'], ['mes', 'Mês'], ['motorista', 'Motorista'], ['tipo', 'Tipo de veículo'], ['categoria', 'Categoria de gasto']];
const GRUPOS = PESSOAL ? TODOS.filter(([k]) => ['veiculo', 'mes', 'categoria'].includes(k)) : TODOS;

export default function Relatorios() {
  const { base, avisar } = useApp();
  const [de, setDe] = useState(somaMeses(mesAtual() + '-15', -2).slice(0, 7));
  const [ate, setAte] = useState(mesAtual());
  const [grupo, setGrupo] = useState('veiculo');
  const [centro, setCentro] = useState('');
  const [d, setD] = useState(null);

  useEffect(() => {
    setD(null);
    const ini = de + '-01', fim = fimDoMes(ate);
    Promise.all([
      api.list('abastecimentos', { filtros: [['data', 'gte', somaDias(ini, -45)], ['data', 'lte', fim]] }),
      api.list('despesas', { filtros: [['data', 'gte', ini], ['data', 'lte', fim]] }),
      api.list('multas', { filtros: [['data', 'gte', ini], ['data', 'lte', fim]] }),
    ]).then(([a, dd, m]) => setD({ a, dd, m, ini, fim })).catch((e) => avisar(e.message, true));
  }, [de, ate, avisar]);

  const linhas = useMemo(() => {
    if (!d) return [];
    const vMap = Object.fromEntries(base.veiculos.map((v) => [v.id, v]));
    const ok = (x) => vMap[x.veiculo_id] && (!centro || vMap[x.veiculo_id].centro_custo_id === centro);
    const consumo = calcConsumo(d.a.filter(ok));
    const noPer = (x) => x.data >= d.ini && x.data <= d.fim && ok(x);
    const nomeCentro = (id) => base.centros.find((c) => c.id === id)?.nome || 'Sem centro de custo';
    const nomeMot = (id) => base.motoristas.find((m) => m.id === id)?.nome || 'Sem motorista';
    const chave = (x, cat) => {
      const v = vMap[x.veiculo_id];
      if (grupo === 'veiculo') return [v.id, `${v.placa} · ${v.modelo}`];
      if (grupo === 'centro') return [v.centro_custo_id || '-', nomeCentro(v.centro_custo_id)];
      if (grupo === 'mes') return [x.data.slice(0, 7), nomeMes(x.data.slice(0, 7))];
      if (grupo === 'motorista') return [x.motorista_id || '-', nomeMot(x.motorista_id)];
      if (grupo === 'tipo') return [v.tipo || '-', v.tipo || 'Sem tipo'];
      return [cat, cat];
    };
    const g = {};
    const add = (x, cat, campo, valor, extra) => {
      const [k, nome] = chave(x, cat);
      const l = (g[k] ||= { k, nome, combustivel: 0, manutencao: 0, despesas: 0, multas: 0, litros: 0, km: 0, litrosTrecho: 0, qtd: 0 });
      l[campo] += valor; l.qtd++;
      if (extra) { l.litros += n(x.litros); if (consumo[x.id]) { l.km += consumo[x.id].km; l.litrosTrecho += consumo[x.id].litros; } }
    };
    for (const x of d.a.filter(noPer)) add(x, 'Combustível', 'combustivel', n(x.valor), true);
    for (const x of d.dd.filter(noPer)) add(x, x.categoria || (x.tipo === 'Manutenção' ? 'Manutenção' : 'Outras despesas'), x.tipo === 'Manutenção' ? 'manutencao' : 'despesas', n(x.valor));
    for (const x of d.m.filter(noPer)) add(x, 'Multas', 'multas', n(x.valor));
    return Object.values(g).map((l) => ({ ...l, total: l.combustivel + l.manutencao + l.despesas + l.multas, custoKm: l.km ? (l.combustivel + l.manutencao + l.despesas + l.multas) / l.km : 0, kml: l.litrosTrecho ? l.km / l.litrosTrecho : 0 }))
      .sort((a, b) => (grupo === 'mes' ? a.k.localeCompare(b.k) : b.total - a.total));
  }, [d, base, grupo, centro]);

  const tot = linhas.reduce((t, l) => { for (const k of ['combustivel', 'manutencao', 'despesas', 'multas', 'total', 'litros', 'km', 'litrosTrecho']) t[k] = (t[k] || 0) + l[k]; return t; }, {});
  const usaKm = !['categoria'].includes(grupo);
  const nomeGrupo = GRUPOS.find((x) => x[0] === grupo)[1];

  function exportar() {
    const cab = [nomeGrupo, 'Combustível', 'Manutenção', 'Outras despesas', 'Multas', 'Total', ...(usaKm ? ['Litros', 'Km rodados', 'Custo por km', 'Consumo (km/l)'] : [])];
    baixarCSV(`relatorio-${grupo}-${de}-a-${ate}`, cab, linhas.map((l) => [l.nome, ...['combustivel', 'manutencao', 'despesas', 'multas', 'total'].map((k) => numCSV(l[k])), ...(usaKm ? [numCSV(l.litros), numCSV(l.km), numCSV(l.custoKm), numCSV(l.kml)] : [])]));
  }

  return (
    <>
      <div className="cab">
        <div><h1>Relatórios</h1><p className="mudo" style={{ margin: 0 }}>Custos agrupados por {nomeGrupo.toLowerCase()}, de {nomeMes(de)} a {nomeMes(ate)}.</p></div>
        <div className="acoes"><button className="btn pri" onClick={exportar} disabled={!linhas.length}>Exportar planilha</button></div>
      </div>
      <div className="filtros">
        <label>Agrupar por<select value={grupo} onChange={(e) => setGrupo(e.target.value)}>{GRUPOS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>De<input type="month" value={de} onChange={(e) => e.target.value && setDe(e.target.value)} /></label>
        <label>Até<input type="month" value={ate} onChange={(e) => e.target.value && setAte(e.target.value)} /></label>
        {!PESSOAL && base.centros.length > 0 && <label>Centro de custo<select value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Todos</option>{base.centros.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
      </div>
      <div className="tabela">
        {!d ? <div className="vazio">Carregando…</div> : !linhas.length ? <div className="vazio">Nenhum lançamento nesse período.</div> : (
          <div className="scroll">
            <table className="stack">
              <thead><tr><th>{nomeGrupo}</th><th className="n">Combustível</th><th className="n">Manutenção</th><th className="n">Outras despesas</th><th className="n">Multas</th><th className="n">Total</th>{usaKm && <><th className="n">Km rodados</th><th className="n">Custo por km</th><th className="n">Consumo</th></>}</tr></thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.k}>
                    <td data-l={nomeGrupo}>{l.nome}</td>
                    <td data-l="Combustível" className="n">{brl(l.combustivel)}</td>
                    <td data-l="Manutenção" className="n">{brl(l.manutencao)}</td>
                    <td data-l="Outras despesas" className="n">{brl(l.despesas)}</td>
                    <td data-l="Multas" className="n">{brl(l.multas)}</td>
                    <td data-l="Total" className="n"><b>{brl(l.total)}</b></td>
                    {usaKm && <><td data-l="Km rodados" className="n">{num(l.km)}</td><td data-l="Custo por km" className="n">{l.custoKm ? brl(l.custoKm) : ''}</td><td data-l="Consumo" className="n">{l.kml ? num(l.kml, 1) + ' km/l' : ''}</td></>}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr>
                <td data-l="">Total</td><td data-l="Combustível" className="n">{brl(tot.combustivel)}</td><td data-l="Manutenção" className="n">{brl(tot.manutencao)}</td><td data-l="Outras despesas" className="n">{brl(tot.despesas)}</td><td data-l="Multas" className="n">{brl(tot.multas)}</td><td data-l="Total" className="n">{brl(tot.total)}</td>
                {usaKm && <><td data-l="Km rodados" className="n">{num(tot.km)}</td><td data-l="Custo por km" className="n">{tot.km ? brl(tot.total / tot.km) : ''}</td><td data-l="Consumo" className="n">{tot.litrosTrecho ? num(tot.km / tot.litrosTrecho, 1) + ' km/l' : ''}</td></>}
              </tr></tfoot>
            </table>
          </div>
        )}
      </div>
      <p className="mudo" style={{ fontSize: 14, marginTop: 12 }}>Km rodados e consumo vêm dos abastecimentos com tanque cheio. Gerado em {hoje().split('-').reverse().join('/')}.</p>
    </>
  );
}
