'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useApp } from '@/components/App';
import Form from '@/components/Form';
import { mostra } from '@/components/Crud';
import { api } from '@/lib/backend';
import { TABELAS } from '@/lib/schemas';
import { brl, num, n, dataBR, hoje, somaMeses, calcConsumo, custosPorVeiculo, statusLembrete, descreveFalta, diasAte } from '@/lib/calc';

const ABAS = [['abastecimentos', 'Abastecimentos'], ['despesas', 'Gastos e manutenções'], ['multas', 'Multas'], ['checklists', 'Checklists'], ['lembretes', 'Lembretes']];

export default function Veiculo() {
  const { id } = useParams();
  const { base, podeLancar, avisar, recarregarBase } = useApp();
  const v = base.veiculos.find((x) => x.id === id);
  const [d, setD] = useState(null);
  const [aba, setAba] = useState('abastecimentos');
  const [editar, setEditar] = useState(false);

  useEffect(() => {
    const f = [['veiculo_id', 'eq', id]];
    Promise.all(ABAS.map(([t]) => api.list(t, { filtros: f, ordem: t === 'lembretes' ? null : ['data', false] })))
      .then((r) => setD(Object.fromEntries(ABAS.map(([t], i) => [t, r[i]])))).catch((e) => avisar(e.message, true));
  }, [id, avisar]);

  const resumo = useMemo(() => {
    if (!d) return null;
    const desde = somaMeses(hoje(), -12);
    const ult = (x) => x.data >= desde;
    const consumo = calcConsumo(d.abastecimentos);
    const c = custosPorVeiculo({ abastecimentos: d.abastecimentos.filter(ult), despesas: d.despesas.filter(ult), multas: d.multas.filter(ult) }, consumo)[id];
    return { c, consumo };
  }, [d, id]);

  if (!v) return <div className="vazio">Veículo não encontrado. <Link href="/veiculos">Voltar para a lista</Link></div>;
  const centro = base.centros.find((c) => c.id === v.centro_custo_id)?.nome;
  const c = resumo?.c;
  const docs = [['Licenciamento', v.venc_licenciamento], ['Seguro', v.venc_seguro]].filter(([, x]) => x);

  return (
    <>
      <p><Link href="/veiculos" className="lnk" style={{ paddingLeft: 0 }}>← Veículos</Link></p>
      <section className="faixa">
        <div className="linha-topo">
          <div>
            <h1><span className="placa" style={{ fontSize: 'inherit', color: 'var(--mar)' }}>{v.placa}</span></h1>
            <span style={{ color: 'var(--ceu)' }}>{[v.marca, v.modelo, v.ano, v.tipo, centro].filter(Boolean).join(' · ')}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className={'tag ' + (v.status === 'Ativo' ? 'ok' : 'alerta')}>{v.status}</span>
            {podeLancar && <button className="btn" onClick={() => setEditar(true)}>Editar veículo</button>}
          </div>
        </div>
        <div className="kpis">
          <div><span>Km atual</span><b>{num(v.km_atual)}</b></div>
          <div><span>Gasto nos últimos 12 meses</span><b>{c ? brl(c.total) : '—'}</b></div>
          <div><span>Custo por km</span><b>{c?.custoKm ? brl(c.custoKm) : '—'}</b></div>
          <div><span>Consumo médio</span><b>{c?.kml ? num(c.kml, 1) + ' km/l' : '—'}</b>{v.meta_km_l ? <span>meta {num(v.meta_km_l, 1)} km/l</span> : null}</div>
          {docs.map(([l, x]) => <div key={l}><span>{l}</span><b style={{ color: diasAte(x) < 0 ? 'var(--rosa)' : diasAte(x) <= 30 ? '#ffc65c' : '#fff' }}>{dataBR(x)}</b></div>)}
        </div>
        {c && (
          <div className="legenda">
            <span className="c-comb" style={{ background: 'none' }}>Combustível: <b>{brl(c.combustivel)}</b></span>
            <span className="c-man" style={{ background: 'none' }}>Manutenção: <b>{brl(c.manutencao)}</b></span>
            <span className="c-desp" style={{ background: 'none' }}>Outras despesas: <b>{brl(c.despesas)}</b></span>
            <span className="c-mul" style={{ background: 'none' }}>Multas: <b>{brl(c.multas)}</b></span>
          </div>
        )}
      </section>

      <div className="rapidos" role="tablist">
        {ABAS.map(([t, l]) => <button key={t} role="tab" aria-selected={aba === t} className={'btn' + (aba === t ? ' escuro' : '')} onClick={() => setAba(t)}>{l} {d ? `(${d[t].length})` : ''}</button>)}
      </div>
      <div className="tabela">
        {!d ? <div className="vazio">Carregando…</div> : !d[aba].length ? <div className="vazio">Nenhum registro.</div> : aba === 'lembretes' ? (
          <div className="scroll"><table className="stack"><thead><tr><th>Serviço</th><th>Situação</th><th>Falta</th></tr></thead><tbody>
            {d.lembretes.map((l) => { const s = statusLembrete(l, v.km_atual); return <tr key={l.id}><td data-l="Serviço">{l.servico}</td><td data-l="Situação"><span className={'tag ' + ({ Vencido: 'perigo', Próximo: 'alerta', 'Em dia': 'ok' }[s.status] || '')}>{s.status}</span></td><td data-l="Falta">{descreveFalta(s)}</td></tr>; })}
          </tbody></table></div>
        ) : (
          <div className="scroll"><table className="stack">
            <thead><tr>{TABELAS[aba].campos.filter((x) => x.lista || x.k === 'data').filter((x) => x.t !== 'veiculo').map((x) => <th key={x.k} className={['money', 'num', 'int'].includes(x.t) ? 'n' : ''}>{x.l}</th>)}{aba === 'abastecimentos' && <th className="n">Consumo</th>}</tr></thead>
            <tbody>
              {d[aba].slice(0, 200).map((r) => (
                <tr key={r.id}>
                  {TABELAS[aba].campos.filter((x) => x.lista || x.k === 'data').filter((x) => x.t !== 'veiculo').map((x) => <td key={x.k} data-l={x.l} className={['money', 'num', 'int'].includes(x.t) ? 'n' : ''}>{mostra(x, r, base)}</td>)}
                  {aba === 'abastecimentos' && <td data-l="Consumo" className="n">{resumo.consumo[r.id] ? num(resumo.consumo[r.id].kml, 1) + ' km/l' : ''}</td>}
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
      {editar && (
        <Form titulo="Editar veículo" campos={TABELAS.veiculos.campos} inicial={v} onFechar={() => setEditar(false)}
          onSalvar={async (o) => { await api.update('veiculos', v.id, o); await recarregarBase(); setEditar(false); avisar('Salvo!'); }} />
      )}
    </>
  );
}
