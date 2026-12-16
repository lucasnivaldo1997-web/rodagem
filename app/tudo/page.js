'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/App';
import { mostra } from '@/components/Crud';
import { api } from '@/lib/backend';
import { brl, n, num, dataBR, mesAtual, fimDoMes, nomeMes } from '@/lib/calc';
import { baixarCSV, numCSV } from '@/lib/csv';

const FOTO = { k: 'comprovante', t: 'foto' };
const TABS = {
  gastos_pessoais: { link: '/meus-gastos', nome: 'Meus gastos' },
  abastecimentos: { link: '/abastecimentos', nome: 'Abastecimentos' },
  despesas: { link: '/despesas', nome: 'Gastos e manutenções' },
  multas: { link: '/multas', nome: 'Multas' },
};

// Junta os lançamentos de todas as abas num formato só
function junta(tab, rows, veiculos) {
  const veic = (id) => { const v = veiculos.find((x) => x.id === id); return v ? `${v.modelo} (${v.placa})` : 'Veículo'; };
  return rows.map((r) => {
    const base = { id: tab + r.id, tab, data: r.data, valor: n(r.valor), forma: r.forma_pagamento || '', parcela: r.parcelas > 1 ? `${r.parcela}/${r.parcelas}` : '', comprovante: r.comprovante, obs: r.obs || '' };
    if (tab === 'gastos_pessoais') return { ...base, origem: 'Pessoal', categoria: r.categoria || 'Outros', descricao: r.descricao || '' };
    if (tab === 'abastecimentos') return { ...base, origem: veic(r.veiculo_id), categoria: 'Combustível', descricao: [`Abastecimento ${num(r.litros, 2)} L`, r.combustivel, r.posto].filter(Boolean).join(' · ') };
    if (tab === 'despesas') return { ...base, origem: veic(r.veiculo_id), categoria: r.categoria || r.tipo || 'Veículo', descricao: [r.descricao, r.fornecedor].filter(Boolean).join(' · ') };
    return { ...base, origem: veic(r.veiculo_id), categoria: 'Multa', descricao: [r.infracao, r.status].filter(Boolean).join(' · ') };
  });
}

function somaPor(lista, k) {
  const o = {};
  for (const x of lista) { const c = x[k] || 'Não informado'; o[c] = (o[c] || 0) + x.valor; }
  return Object.entries(o).sort((a, b) => b[1] - a[1]);
}

function Barras({ titulo, dados, total, cor }) {
  const max = dados[0]?.[1] || 1;
  return (
    <section className="cartao">
      <h2>{titulo}</h2>
      {dados.length ? (
        <div className="barras">
          {dados.map(([c, t]) => (
            <div key={c} className="item">
              <div className="topo"><span>{c} <span className="mudo">{num((t / (total || 1)) * 100)}%</span></span><b>{brl(t)}</b></div>
              <div className="trilho"><i style={{ width: `${(t / max) * 100}%`, background: cor }} /></div>
            </div>
          ))}
        </div>
      ) : <p className="mudo">Nada lançado no período.</p>}
    </section>
  );
}

// Painel com TODOS os gastos (pessoais + carro + moto), para enxergar tudo junto e baixar em Excel
export default function Tudo() {
  const { base, avisar } = useApp();
  const [de, setDe] = useState(mesAtual() + '-01');
  const [ate, setAte] = useState(fimDoMes(mesAtual()));
  const [rows, setRows] = useState(null);
  const [busca, setBusca] = useState('');
  const [origem, setOrigem] = useState('');
  const [forma, setForma] = useState('');

  const carregar = useCallback(async () => {
    setRows(null);
    const f = { filtros: [['data', 'gte', de], ['data', 'lte', ate]] };
    try {
      const listas = await Promise.all(Object.keys(TABS).map((t) => api.list(t, f).then((r) => junta(t, t === 'multas' ? r.filter((m) => m.status !== 'Cancelada') : r, base.veiculos))));
      setRows(listas.flat().sort((a, b) => String(b.data).localeCompare(String(a.data)) || b.valor - a.valor));
    } catch (e) { avisar(e.message, true); setRows([]); }
  }, [de, ate, base.veiculos, avisar]);
  useEffect(() => { carregar(); }, [carregar]);

  const mes = (m) => { setDe(m + '-01'); setAte(fimDoMes(m)); };
  const mesSel = de.slice(0, 7) === ate.slice(0, 7) && de.endsWith('-01') && ate === fimDoMes(de.slice(0, 7)) ? de.slice(0, 7) : '';

  const lista = useMemo(() => {
    if (!rows) return null;
    const b = busca.trim().toLowerCase();
    return rows.filter((r) => (!origem || r.origem === origem) && (!forma || (r.forma || 'Não informado') === forma)
      && (!b || [r.descricao, r.categoria, r.origem, r.obs].join(' ').toLowerCase().includes(b)));
  }, [rows, busca, origem, forma]);
  const total = lista ? lista.reduce((s, r) => s + r.valor, 0) : 0;
  const origens = rows ? [...new Set(rows.map((r) => r.origem))] : [];
  const formas = rows ? [...new Set(rows.map((r) => r.forma || 'Não informado'))] : [];

  function exportar() {
    baixarCSV(`todos-os-gastos-${de}-a-${ate}`, ['Data', 'Origem', 'Categoria', 'Descrição', 'Forma de pagamento', 'Parcela', 'Valor (R$)', 'Tem anexo', 'Aba', 'Observações'],
      lista.map((r) => [dataBR(r.data), r.origem, r.categoria, r.descricao, r.forma, r.parcela, numCSV(r.valor), r.comprovante ? 'Sim' : '', TABS[r.tab].nome, r.obs]));
  }

  return (
    <>
      <section className="faixa">
        <div className="linha-topo">
          <div><h1>{mesSel ? `Todos os gastos de ${nomeMes(mesSel)}` : 'Todos os gastos'}</h1><span style={{ color: 'var(--ceu)' }}>Pessoal, carro e moto juntos. Cada lançamento continua na sua aba.</span></div>
          <label>Mês<input type="month" value={mesSel} onChange={(e) => e.target.value && mes(e.target.value)} /></label>
        </div>
        {!lista ? <p>Carregando…</p> : (
          <>
            <div className="total-mes">{brl(total)}<small>gasto total no período{origem || forma || busca ? ' (com filtro)' : ''}</small></div>
            <div className="kpis">
              {somaPor(lista, 'origem').slice(0, 4).map(([o, t]) => <div key={o}><span>{o}</span><b>{brl(t)}</b></div>)}
            </div>
          </>
        )}
      </section>

      {lista && (
        <div className="grade g2" style={{ marginBottom: 24 }}>
          <Barras titulo="Por categoria" dados={somaPor(lista, 'categoria')} total={total} cor="var(--mar)" />
          <Barras titulo="Como paguei" dados={somaPor(lista, 'forma')} total={total} cor="var(--ceu)" />
        </div>
      )}

      <div className="cab">
        <div><h1>Lançamentos</h1><p className="mudo" style={{ margin: 0 }}>{lista ? `${lista.length} lançamento(s) · total ${brl(total)}` : 'Carregando…'}</p></div>
        <div className="acoes"><button className="btn" onClick={exportar} disabled={!lista?.length}>Baixar Excel</button></div>
      </div>
      <div className="filtros">
        <label className="busca">Buscar<input type="search" placeholder="Descrição, categoria, observação…" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <label>De<input type="date" value={de} onChange={(e) => e.target.value && setDe(e.target.value)} /></label>
        <label>Até<input type="date" value={ate} onChange={(e) => e.target.value && setAte(e.target.value)} /></label>
        <label>Origem<select value={origem} onChange={(e) => setOrigem(e.target.value)}><option value="">Todas</option>{origens.map((o) => <option key={o}>{o}</option>)}</select></label>
        <label>Pagamento<select value={forma} onChange={(e) => setForma(e.target.value)}><option value="">Todos</option>{formas.map((o) => <option key={o}>{o}</option>)}</select></label>
      </div>
      <div className="tabela">
        {!lista ? <div className="vazio">Carregando…</div> : !lista.length ? <div className="vazio">Nenhum gasto neste período.</div> : (
          <div className="scroll">
            <table className="stack compacta">
              <thead><tr><th>Data</th><th>Origem</th><th>Categoria</th><th>Descrição</th><th>Pagamento</th><th>Parcela</th><th className="n">Valor</th><th>Anexo</th><th /></tr></thead>
              <tbody>
                {lista.map((r) => (
                  <tr key={r.id}>
                    <td data-l="Data">{dataBR(r.data)}</td>
                    <td data-l="Origem">{r.origem}</td>
                    <td data-l="Categoria">{r.categoria}</td>
                    <td data-l="Descrição"><span className="corta" title={r.descricao}>{r.descricao}</span></td>
                    <td data-l="Pagamento">{r.forma}</td>
                    <td data-l="Parcela">{r.parcela && <span className="tag azul">{r.parcela}</span>}</td>
                    <td data-l="Valor" className="n">{brl(r.valor)}</td>
                    <td data-l="Anexo">{mostra(FOTO, r, base)}</td>
                    <td data-l=""><Link className="lnk" href={TABS[r.tab].link}>Abrir aba</Link></td>
                    <td className="m">
                      <div className="m1"><span className="corta">{r.descricao || r.categoria}</span><b>{brl(r.valor)}</b></div>
                      <div className="m2">
                        <span>{dataBR(r.data)}</span><span>{r.origem}</span><span>{r.categoria}</span>
                        {r.parcela && <span className="tag azul">{r.parcela}</span>}
                        {r.comprovante && <span>{mostra(FOTO, r, base)}</span>}
                        <span className="m3"><Link className="lnk" href={TABS[r.tab].link}>Abrir aba</Link></span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
