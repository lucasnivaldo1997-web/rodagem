'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Crud from '@/components/Crud';
import { useApp } from '@/components/App';
import { api } from '@/lib/backend';
import { CATEGORIAS_PESSOAIS } from '@/lib/schemas';
import { brl, n, mesAtual, mesesAte, fimDoMes, nomeMes, num } from '@/lib/calc';

const curto = (v) => (v >= 1000 ? num(v / 1000, v >= 10000 ? 0 : 1) + ' mil' : num(v));

// Gastos pessoais: ficam separados dos veículos (não entram no Painel nem nos Relatórios)
export default function MeusGastos() {
  const { avisar } = useApp();
  const [mes, setMes] = useState(mesAtual());
  const [rows, setRows] = useState(null);
  const [versao, setVersao] = useState(0);
  const meses = useMemo(() => mesesAte(mes, 6), [mes]);

  const carregar = useCallback(() => {
    api.list('gastos_pessoais', { filtros: [['data', 'gte', meses[0] + '-01'], ['data', 'lte', fimDoMes(mes)]] })
      .then(setRows).catch((e) => { avisar(e.message, true); setRows([]); });
  }, [mes, meses, avisar]);
  useEffect(() => { carregar(); }, [carregar, versao]);

  const r = useMemo(() => {
    if (!rows) return null;
    const doMes = rows.filter((x) => String(x.data).slice(0, 7) === mes);
    const total = doMes.reduce((s, x) => s + n(x.valor), 0);
    const somaPor = (k) => doMes.reduce((o, x) => { const c = x[k] || 'Não informado'; o[c] = (o[c] || 0) + n(x.valor); return o; }, {});
    const porMes = meses.map((m) => ({ m, total: rows.filter((x) => String(x.data).slice(0, 7) === m).reduce((s, x) => s + n(x.valor), 0) }));
    const anteriores = porMes.slice(0, -1).filter((x) => x.total > 0);
    const media = anteriores.length ? anteriores.reduce((s, x) => s + x.total, 0) / anteriores.length : 0;
    return { total, qtd: doMes.length, porCat: Object.entries(somaPor('categoria')).sort((a, b) => b[1] - a[1]), porForma: Object.entries(somaPor('forma_pagamento')).sort((a, b) => b[1] - a[1]), porMes, media, maior: doMes.reduce((m, x) => (n(x.valor) > n(m?.valor) ? x : m), null) };
  }, [rows, mes, meses]);

  const maxCat = r?.porCat[0]?.[1] || 1;
  const maxMes = r ? Math.max(1, ...r.porMes.map((x) => x.total)) : 1;

  return (
    <>
      <section className="faixa">
        <div className="linha-topo">
          <div><h1>Meus gastos de {nomeMes(mes)}</h1><span style={{ color: 'var(--ceu)' }}>Separado dos veículos: não entra no Painel nem nos Relatórios</span></div>
          <label>Mês<input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>
        </div>
        {!r ? <p>Carregando…</p> : (
          <>
            <div className="total-mes">{brl(r.total)}<small>gasto pessoal no mês</small></div>
            <div className="kpis">
              <div><span>Lançamentos</span><b>{r.qtd}</b></div>
              <div><span>Média dos meses anteriores</span><b>{r.media ? brl(r.media) : '—'}</b></div>
              <div><span>Maior categoria</span><b>{r.porCat[0]?.[0] || '—'}</b></div>
              <div><span>Maior gasto</span><b>{r.maior ? brl(r.maior.valor) : '—'}</b></div>
            </div>
          </>
        )}
      </section>

      {r && (
        <div className="grade g2" style={{ marginBottom: 24 }}>
          <section className="cartao">
            <h2>Para onde foi o dinheiro</h2>
            {r.porCat.length ? (
              <div className="barras">
                {r.porCat.map(([c, t]) => (
                  <div key={c} className="item">
                    <div className="topo"><span>{c} <span className="mudo">{num((t / (r.total || 1)) * 100)}%</span></span><b>{brl(t)}</b></div>
                    <div className="trilho"><i style={{ width: `${(t / maxCat) * 100}%`, background: 'var(--mar)' }} /></div>
                  </div>
                ))}
              </div>
            ) : <p className="mudo">Nenhum gasto lançado neste mês. Use o botão “+ Novo gasto pessoal” logo abaixo.</p>}
          </section>
          <section className="cartao">
            <h2>Últimos 6 meses</h2>
            <div className="colunas">
              {r.porMes.map((x) => (
                <div className="col" key={x.m} title={`${nomeMes(x.m)}: ${brl(x.total)}`}>
                  <span className="val">{x.total ? curto(x.total) : ''}</span>
                  <div className="pilha" style={{ height: `${(x.total / maxMes) * 100}%` }}><i className="c-comb" style={{ height: '100%' }} /></div>
                  <small>{nomeMes(x.m, true)}</small>
                </div>
              ))}
            </div>
            {r.porForma.length > 0 && (
              <>
                <h2 style={{ marginTop: 20 }}>Como paguei no mês</h2>
                <div className="barras">
                  {r.porForma.map(([f, t]) => <div key={f} className="item"><div className="topo"><span>{f}</span><b>{brl(t)}</b></div></div>)}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <Crud tabela="gastos_pessoais" filtroExtra={{ k: 'categoria', l: 'Categoria', o: CATEGORIAS_PESSOAIS }} aoSalvar={() => setVersao((v) => v + 1)} />
    </>
  );
}
