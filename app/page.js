'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/App';
import { api } from '@/lib/backend';
import { PESSOAL } from '@/lib/config';
import { brl, num, n, mesAtual, mesesAte, fimDoMes, nomeMes, calcConsumo, custosPorVeiculo, montaAlertas, somaDias, hoje } from '@/lib/calc';

const CORES = [['combustivel', 'Combustível', 'c-comb'], ['manutencao', 'Manutenção', 'c-man'], ['despesas', 'Outras despesas', 'c-desp'], ['multas', 'Multas', 'c-mul']];
const curto = (v) => (v >= 1000 ? num(v / 1000, v >= 10000 ? 0 : 1) + ' mil' : num(v));

export default function Painel() {
  const { base, podeLancar, avisar } = useApp();
  const [mes, setMes] = useState(mesAtual());
  const [centro, setCentro] = useState('');
  const [d, setD] = useState(null);
  const meses = useMemo(() => mesesAte(mes, 12), [mes]);

  useEffect(() => {
    const de = meses[0] + '-01', ate = fimDoMes(mes);
    const per = [['data', 'gte', somaDias(de, -45)], ['data', 'lte', ate]];
    Promise.all([
      api.list('abastecimentos', { filtros: per }),
      api.list('despesas', { filtros: [['data', 'gte', de], ['data', 'lte', ate]] }),
      api.list('multas'),
      api.list('lembretes'),
      api.list('checklists', { filtros: [['data', 'gte', somaDias(hoje(), -60)]] }),
    ]).then(([abastecimentos, despesas, multas, lembretes, checklists]) => setD({ abastecimentos, despesas, multas, lembretes, checklists }))
      .catch((e) => avisar(e.message, true));
  }, [mes, meses, avisar]);

  const r = useMemo(() => {
    if (!d) return null;
    const vSel = new Set(base.veiculos.filter((v) => !centro || v.centro_custo_id === centro).map((v) => v.id));
    const doVeic = (x) => vSel.has(x.veiculo_id);
    const consumo = calcConsumo(d.abastecimentos.filter(doVeic));
    const noMes = (m) => (x) => doVeic(x) && x.data?.startsWith(m);
    const porMes = meses.map((m) => {
      const c = custosPorVeiculo({ abastecimentos: d.abastecimentos.filter(noMes(m)), despesas: d.despesas.filter(noMes(m)), multas: d.multas.filter(noMes(m)) }, consumo);
      const t = { m, combustivel: 0, manutencao: 0, despesas: 0, multas: 0, total: 0, km: 0, litrosTrecho: 0, litros: 0 };
      for (const l of Object.values(c)) { for (const k of ['combustivel', 'manutencao', 'despesas', 'multas', 'total', 'litros', 'litrosTrecho']) t[k] += l[k]; t.km += l.kmTrecho; }
      return { ...t, porVeic: c };
    });
    const atual = porMes[porMes.length - 1];
    const vMap = Object.fromEntries(base.veiculos.map((v) => [v.id, v]));
    const ranking = Object.entries(atual.porVeic).map(([id, l]) => ({ v: vMap[id], ...l })).filter((x) => x.v).sort((a, b) => b.total - a.total);
    const porCentro = {};
    for (const x of ranking) { const k = x.v.centro_custo_id || ''; porCentro[k] = (porCentro[k] || 0) + x.total; }
    const mesAtualRows = (arr) => arr.filter(noMes(mes));
    const porCategoria = {};
    for (const x of mesAtualRows(d.abastecimentos)) porCategoria['Combustível'] = (porCategoria['Combustível'] || 0) + n(x.valor);
    for (const x of mesAtualRows(d.despesas)) { const k = x.categoria || x.tipo; porCategoria[k] = (porCategoria[k] || 0) + n(x.valor); }
    for (const x of mesAtualRows(d.multas)) porCategoria['Multas'] = (porCategoria['Multas'] || 0) + n(x.valor);
    const abaixoMeta = ranking.filter((x) => x.v.meta_km_l && x.kml && x.kml < n(x.v.meta_km_l) * 0.9);
    const alertas = montaAlertas({
      veiculos: base.veiculos.filter((v) => vSel.has(v.id)), motoristas: centro ? base.motoristas.filter((m) => m.centro_custo_id === centro) : base.motoristas,
      lembretes: d.lembretes.filter(doVeic), multas: d.multas.filter(doVeic), checklists: d.checklists.filter(doVeic),
    });
    return { porMes, atual, ranking, porCentro: PESSOAL ? porCategoria : porCentro, abaixoMeta, alertas, frota: vSel.size };
  }, [d, base, centro, meses, mes]);

  if (!base.veiculos.length) return (
    <div className="faixa">
      <h1>Bem-vindo ao VisioCash</h1>
      <p>{PESSOAL ? 'Comece cadastrando os seus veículos. Depois é só lançar abastecimentos e gastos que o painel calcula consumo, custo por km e o total do mês.' : 'Comece cadastrando os veículos da frota. Se você já tem uma planilha com as placas, use a importação para trazer tudo de uma vez.'}</p>
      <div className="rapidos" style={{ margin: 0 }}>
        <Link className="btn pri" href="/veiculos">Cadastrar veículos</Link>
        {!PESSOAL && <Link className="btn" href="/importar">Importar planilha</Link>}
      </div>
    </div>
  );

  const a = r?.atual;
  const maxMes = r ? Math.max(1, ...r.porMes.map((x) => x.total)) : 1;
  const maxRank = r?.ranking[0]?.total || 1;
  const maxCentro = r ? Math.max(1, ...Object.values(r.porCentro)) : 1;

  return (
    <>
      <section className="faixa">
        <div className="linha-topo">
          <div><h1>Custos de {nomeMes(mes)}</h1><span style={{ color: 'var(--ceu)' }}>{r ? PESSOAL ? `${r.frota} veículo(s)` : `${r.frota} veículos${centro ? ' neste centro de custo' : ' na frota'}` : ''}</span></div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <label>Mês<input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>
            {!PESSOAL && base.centros.length > 0 && <label>Centro de custo<select value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Todos</option>{base.centros.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
          </div>
        </div>
        {!a ? <p>Carregando…</p> : (
          <>
            <div className="total-mes">{brl(a.total)}<small>gasto total no mês</small></div>
            <div className="barra-empilhada">{CORES.map(([k, , cls]) => a[k] > 0 && <i key={k} className={cls} style={{ width: `${(a[k] / (a.total || 1)) * 100}%` }} />)}</div>
            <div className="legenda">{CORES.map(([k, l, cls]) => <span key={k} className={cls} style={{ background: 'none' }}>{l}: <b>{brl(a[k])}</b></span>)}</div>
            <div className="kpis">
              <div><span>Km rodados</span><b>{num(a.km)}</b></div>
              <div><span>Custo por km</span><b>{a.km ? brl(a.total / a.km) : '—'}</b></div>
              <div><span>Consumo médio</span><b>{a.litrosTrecho ? num(a.km / a.litrosTrecho, 1) + ' km/l' : '—'}</b></div>
              <div><span>Litros abastecidos</span><b>{num(a.litros)}</b></div>
              <div><span>Avisos pendentes</span><b>{r.alertas.length}</b></div>
            </div>
          </>
        )}
      </section>

      {podeLancar && (
        <div className="rapidos">
          <Link className="btn" href="/abastecimentos">+ Abastecimento</Link>
          <Link className="btn" href="/despesas">+ Gasto ou manutenção</Link>
          <Link className="btn" href="/multas">+ Multa</Link>
          {!PESSOAL && <Link className="btn" href="/checklists">+ Checklist</Link>}
        </div>
      )}

      {r && (
        <div className="grade g2">
          <section className="cartao">
            <h2>Avisos {r.alertas.length > 0 && <span className="tag perigo">{r.alertas.length}</span>}</h2>
            {r.alertas.length ? (
              <div className="alertas">
                {r.alertas.map((x, i) => (
                  <Link key={i} href={x.link} className={'alerta n' + x.nivel}>
                    <span className={'tag ' + (x.nivel === 2 ? 'perigo' : 'alerta')}>{x.tipo}</span>
                    <b>{x.titulo}</b><small>{x.detalhe}</small>
                  </Link>
                ))}
              </div>
            ) : <p className="mudo">Nada pendente. Manutenções, multas, CNHs e documentos estão em dia.</p>}
          </section>

          <section className="cartao">
            <h2>Últimos 12 meses</h2>
            <div className="colunas">
              {r.porMes.map((x) => (
                <div className="col" key={x.m} title={`${nomeMes(x.m)}: ${brl(x.total)}`}>
                  <span className="val">{x.total ? curto(x.total) : ''}</span>
                  <div className="pilha" style={{ height: `${(x.total / maxMes) * 100}%` }}>
                    {CORES.map(([k, , cls]) => x[k] > 0 && <i key={k} className={cls} style={{ height: `${(x[k] / x.total) * 100}%` }} />)}
                  </div>
                  <small>{nomeMes(x.m, true)}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="cartao">
            <h2>{PESSOAL ? 'Gasto por veículo no mês' : 'Veículos que mais gastaram no mês'}</h2>
            {r.ranking.length ? (
              <div className="barras">
                {r.ranking.slice(0, 10).map((x) => (
                  <Link key={x.v.id} href={`/veiculos/${x.v.id}`} className="item" style={{ textDecoration: 'none' }}>
                    <div className="topo"><span><span className="placa">{x.v.placa}</span> <span className="mudo">{x.v.modelo}</span></span><b>{brl(x.total)}</b></div>
                    <div className="trilho">{CORES.map(([k, , cls]) => x[k] > 0 && <i key={k} className={cls} style={{ width: `${(x[k] / maxRank) * 100}%` }} />)}</div>
                  </Link>
                ))}
                {r.ranking.length > 10 && <Link href="/relatorios" className="lnk">Ver todos no relatório</Link>}
              </div>
            ) : <p className="mudo">Nenhum lançamento neste mês.</p>}
          </section>

          <section className="cartao">
            <h2>{PESSOAL ? 'Gasto por categoria no mês' : 'Gasto por centro de custo'}</h2>
            {Object.keys(r.porCentro).length ? (
              <div className="barras">
                {Object.entries(r.porCentro).sort((x, y) => y[1] - x[1]).map(([id, t]) => (
                  <div key={id} className="item">
                    <div className="topo"><span>{PESSOAL ? id : base.centros.find((c) => c.id === id)?.nome || 'Sem centro de custo'}</span><b>{brl(t)}</b></div>
                    <div className="trilho"><i className="c-comb" style={{ width: `${(t / maxCentro) * 100}%`, background: 'var(--mar)' }} /></div>
                  </div>
                ))}
              </div>
            ) : <p className="mudo">Nenhum lançamento neste mês.</p>}
            {r.abaixoMeta.length > 0 && (
              <>
                <h2 style={{ marginTop: 20 }}>Consumo abaixo da meta</h2>
                <div className="barras">
                  {r.abaixoMeta.slice(0, 8).map((x) => (
                    <Link key={x.v.id} href={`/veiculos/${x.v.id}`} className="item" style={{ textDecoration: 'none' }}>
                      <div className="topo"><span><span className="placa">{x.v.placa}</span> <span className="mudo">meta {num(x.v.meta_km_l, 1)} km/l</span></span><b style={{ color: 'var(--perigo)' }}>{num(x.kml, 1)} km/l</b></div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
