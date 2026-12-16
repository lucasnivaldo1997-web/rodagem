'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from './App';
import Form from './Form';
import { api } from '@/lib/backend';
import { TABELAS } from '@/lib/schemas';
import { brl, dataBR, num, n, hoje, somaDias, somaMeses, fimDoMes } from '@/lib/calc';
import { baixarCSV, numCSV } from '@/lib/csv';

const POR_PAGINA = 50;

// Compra parcelada no crédito: vira uma linha por parcela, cada uma no mês em que vence
export function dividirParcelas(o) {
  const { primeira_parcela, ...base } = o;
  const qtd = Math.round(n(o.parcelas));
  if (o.forma_pagamento !== 'Crédito') return { ...base, parcelas: null };
  if (!(qtd > 1)) {
    // À vista no crédito: o gasto entra no mês da fatura
    if (!primeira_parcela) return { ...base, parcelas: null };
    const dia = Number(o.data.slice(8, 10)), ultimo = Number(fimDoMes(primeira_parcela).slice(8, 10));
    return { ...base, parcelas: null, data: `${primeira_parcela}-${String(Math.min(dia, ultimo)).padStart(2, '0')}` };
  }
  const total = n(o.valor);
  const cada = Math.floor((total / qtd) * 100) / 100;
  const compra = crypto.randomUUID();
  const mes0 = primeira_parcela || o.data.slice(0, 7);
  const dia = Number(o.data.slice(8, 10));
  return Array.from({ length: qtd }, (_, i) => {
    const mes = somaMeses(mes0 + '-15', i).slice(0, 7);
    const ultimo = Number(fimDoMes(mes).slice(8, 10));
    return {
      ...base,
      data: `${mes}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`,
      valor: i === qtd - 1 ? Math.round((total - cada * (qtd - 1)) * 100) / 100 : cada,
      parcela: i + 1, parcelas: qtd, compra_id: compra, valor_compra: total,
      ...(i > 0 && 'km' in base ? { km: null } : {}),
      ...(i > 0 && 'comprovante' in base ? { comprovante: base.comprovante } : {}),
    };
  });
}

// Abre a janela na hora do toque (o iPhone bloqueia janelas abertas depois de esperar a internet)
export function abrirFoto(caminho, erro) {
  const w = window.open('', '_blank');
  api.linkFoto(caminho).then((url) => { if (w) w.location.href = url; else location.href = url; })
    .catch((e) => { w?.close(); erro(e.message); });
}
// Vários comprovantes ficam no mesmo campo, separados por "|"
export const listaFotos = (x) => String(x || '').split('|').filter(Boolean);
function VerFoto({ caminho }) {
  const { avisar } = useApp();
  const l = listaFotos(caminho);
  const abre = (c) => abrirFoto(c, (m) => avisar(m, true));
  if (l.length === 1) return <button type="button" className="lnk" onClick={() => abre(l[0])}>📎 Ver</button>;
  return <span style={{ whiteSpace: 'nowrap' }}>📎 {l.map((c, i) => <button key={c} type="button" className="lnk" onClick={() => abre(c)}>{i + 1} </button>)}</span>;
}

// Mostra um valor na tabela de acordo com o tipo do campo
export function mostra(c, r, base) {
  const x = r[c.k];
  if (c.t === 'foto') return x ? <VerFoto caminho={x} /> : '';
  if (c.t === 'text') return x ? <span className="obs" title={x}>{x}</span> : '';
  if (c.t === 'parcela') return r.parcelas > 1 ? <span className="tag azul" title={`Compra de ${brl(r.valor_compra)} em ${r.parcelas}x`}>{r.parcela}/{r.parcelas}</span> : '';
  if (c.t === 'veiculo') { const v = base.veiculos.find((y) => y.id === x); return v ? <span className="placa">{v.placa}</span> : '—'; }
  if (c.t === 'motorista') return base.motoristas.find((y) => y.id === x)?.nome || '';
  if (c.t === 'centro') return base.centros.find((y) => y.id === x)?.nome || '';
  if (c.t === 'money') return brl(x);
  if (c.t === 'num') return x === null || x === undefined || x === '' ? '' : num(x, c.k === 'litros' ? 2 : 0);
  if (c.t === 'date') return dataBR(x);
  if (c.t === 'bool') return x ? 'Sim' : 'Não';
  if (c.k === 'placa') return <span className="placa">{x}</span>;
  if (c.k === 'status') return <span className={'tag ' + ({ Ativo: 'ok', Paga: 'ok', 'A pagar': 'alerta', 'Em manutenção': 'alerta', Inativo: '', 'Em recurso': 'azul' }[x] || '')}>{x}</span>;
  if (c.k === 'problemas') return x > 0 ? <span className="tag perigo">{x}</span> : <span className="tag ok">0</span>;
  return x ?? '';
}
function textoCSV(c, r, base) {
  const x = r[c.k];
  if (c.t === 'veiculo') return base.veiculos.find((y) => y.id === x)?.placa || '';
  if (c.t === 'motorista') return base.motoristas.find((y) => y.id === x)?.nome || '';
  if (c.t === 'centro') return base.centros.find((y) => y.id === x)?.nome || '';
  if (['money', 'num', 'int'].includes(c.t)) return numCSV(x);
  if (c.t === 'date') return dataBR(x);
  if (c.t === 'bool') return x ? 'Sim' : 'Não';
  if (c.t === 'foto') return x ? (listaFotos(x).length > 1 ? `Sim (${listaFotos(x).length})` : 'Sim') : '';
  if (c.t === 'parcela') return r.parcelas > 1 ? `${r.parcela}/${r.parcelas}` : '';
  if (c.t === 'itens') return Object.entries(x || {}).filter(([, s]) => s === 'Problema').map(([k]) => k).join(', ');
  return x ?? '';
}

export default function Crud({ tabela, colunasExtra = [], calcular, filtroExtra, linkLinha, formExtra, aoSalvar }) {
  const def = TABELAS[tabela];
  const router = useRouter();
  const { base, podeLancar, admin, avisar, recarregarBase } = useApp();
  const [rows, setRows] = useState(null);
  const [de, setDe] = useState(somaDias(hoje(), -90));
  const [ate, setAte] = useState(def.futuro ? fimDoMes(somaMeses(hoje(), 12).slice(0, 7)) : hoje());
  const [busca, setBusca] = useState('');
  const [centro, setCentro] = useState('');
  const [extra, setExtra] = useState('');
  const [ord, setOrd] = useState(def.ordem);
  const [pag, setPag] = useState(0);
  const [tudo, setTudo] = useState(false);
  const [form, setForm] = useState(null);
  const [apagar, setApagar] = useState(null);

  // Atalho do app no celular: ?novo=1 já abre o formulário
  useEffect(() => {
    if (podeLancar && new URLSearchParams(location.search).get('novo') === '1') { setForm({}); history.replaceState(null, '', location.pathname); }
  }, [podeLancar]);

  const carregar = useCallback(async () => {
    try {
      const filtros = def.periodo ? [['data', 'gte', de], ['data', 'lte', ate]] : [];
      setRows(await api.list(tabela, { filtros, ordem: def.ordem }));
    } catch (e) { avisar(e.message, true); setRows([]); }
  }, [tabela, de, ate, def, avisar]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => setPag(0), [busca, centro, extra, de, ate]);

  const temVeic = def.campos.some((c) => c.t === 'veiculo');
  const calc = useMemo(() => (rows && calcular ? calcular(rows) : {}), [rows, calcular]);
  const vMap = useMemo(() => Object.fromEntries(base.veiculos.map((v) => [v.id, v])), [base.veiculos]);

  const filtrados = useMemo(() => {
    if (!rows) return [];
    const q = busca.trim().toLowerCase();
    let r = rows.filter((x) => {
      if (centro) { const cc = temVeic ? vMap[x.veiculo_id]?.centro_custo_id : x.centro_custo_id; if (cc !== centro) return false; }
      if (filtroExtra && extra && String(x[filtroExtra.k]) !== extra) return false;
      if (!q) return true;
      const v = vMap[x.veiculo_id];
      const m = base.motoristas.find((y) => y.id === x.motorista_id);
      const txt = [v?.placa, v?.modelo, m?.nome, ...def.campos.filter((c) => !c.t || c.t === 'select').map((c) => x[c.k])].join(' ').toLowerCase();
      return txt.includes(q);
    });
    const [k, asc] = ord;
    const val = (x) => (k === 'veiculo_id' ? vMap[x.veiculo_id]?.placa : calc[x.id]?.[k] ?? x[k]);
    r = [...r].sort((a, b) => {
      const A = val(a), B = val(b);
      if (A === B) return 0; if (A == null || A === '') return 1; if (B == null || B === '') return -1;
      return (typeof A === 'number' && typeof B === 'number' ? A - B : String(A).localeCompare(String(B), 'pt-BR', { numeric: true })) * (asc ? 1 : -1);
    });
    return r;
  }, [rows, busca, centro, extra, ord, vMap, base.motoristas, def, temVeic, filtroExtra, calc]);

  const cols = def.campos.filter((c) => c.lista || c.t === 'veiculo' || c.k === 'data');
  // Lista compacta no celular: uma linha com o nome e o valor, outra com data/categoria/parcela
  const cValor = cols.find((c) => c.k === 'valor');
  const cTitulo = cValor && (cols.find((c) => c.k === 'descricao') || cols.find((c) => c.t === 'select' || !c.t));
  const compacta = !!(cValor && cTitulo && !colunasExtra.length);
  const cMeta = compacta ? cols.filter((c) => c !== cValor && c !== cTitulo) : [];
  const totalValor = !def.semTotal && def.campos.some((c) => c.k === 'valor') ? filtrados.reduce((s, r) => s + n(r.valor), 0) : null;
  const porPag = tudo ? Math.max(filtrados.length, 1) : POR_PAGINA;
  const pagina = filtrados.slice(pag * porPag, (pag + 1) * porPag);
  const paginas = Math.ceil(filtrados.length / porPag);

  async function salvar(o, id) {
    if (id) {
      await api.update(tabela, id, o);
      // Compra parcelada: anexo, descrição, categoria e observação valem para todas as parcelas
      const atual = rows?.find((r) => r.id === id);
      if (atual?.compra_id) {
        const comum = {};
        for (const k of ['comprovante', 'descricao', 'categoria', 'obs', 'fornecedor']) if (k in o) comum[k] = o[k];
        if (Object.keys(comum).length) await api.updateOnde(tabela, 'compra_id', atual.compra_id, comum);
      }
    }
    else await api.insert(tabela, dividirParcelas(o));
    setForm(null); avisar('Salvo!');
    await carregar();
    if (['veiculos', 'motoristas', 'centros_custo'].includes(tabela) || o.km) recarregarBase();
    aoSalvar?.();
  }
  async function excluir(todas) {
    try { if (apagar.compra_id && todas === true) await api.removeOnde(tabela, 'compra_id', apagar.compra_id); else await api.remove(tabela, apagar.id); if (apagar.comprovante && (!apagar.compra_id || todas === true)) listaFotos(apagar.comprovante).forEach((c) => api.apagarFoto(c).catch(() => {})); avisar('Excluído.'); setApagar(null); await carregar(); if (['veiculos', 'motoristas', 'centros_custo'].includes(tabela)) recarregarBase(); aoSalvar?.(); }
    catch (e) { avisar(e.message, true); setApagar(null); }
  }
  function exportar() {
    const cs = def.campos.filter((c) => !c.so || c.lista);
    baixarCSV(`${tabela}-${hoje()}`, [...cs.map((c) => c.l), ...colunasExtra.map((c) => c.l)],
      filtrados.map((r) => [...cs.map((c) => textoCSV(c, r, base)), ...colunasExtra.map((c) => c.csv ? c.csv(r, calc) : '')]));
  }
  const ordenar = (k) => setOrd(([k0, a]) => [k, k0 === k ? !a : true]);

  return (
    <>
      <div className="cab">
        <div><h1>{def.titulo}</h1><p className="mudo" style={{ margin: 0 }}>{rows ? `${filtrados.length} registro(s)` : 'Carregando…'}{totalValor !== null && rows ? ` · total ${brl(totalValor)}` : ''}</p></div>
        <div className="acoes">
          <button className="btn" onClick={exportar} disabled={!filtrados.length}>Exportar planilha</button>
          {podeLancar && <button className="btn pri" onClick={() => setForm({})}>+ {def.fem ? 'Nova' : 'Novo'} {def.singular}</button>}
        </div>
      </div>
      <div className="filtros">
        <label className="busca">Buscar<input type="search" placeholder={temVeic ? 'Placa, modelo, motorista…' : 'Buscar…'} value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        {def.periodo && <label>De<input type="date" value={de} onChange={(e) => e.target.value && setDe(e.target.value)} /></label>}
        {def.periodo && <label>Até<input type="date" value={ate} onChange={(e) => e.target.value && setAte(e.target.value)} /></label>}
        {(temVeic || def.campos.some((c) => c.t === 'centro')) && base.centros.length > 0 && (
          <label>Centro de custo<select value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Todos</option>{base.centros.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        )}
        {filtroExtra && <label>{filtroExtra.l}<select value={extra} onChange={(e) => setExtra(e.target.value)}><option value="">Todos</option>{filtroExtra.o.map((o) => <option key={o}>{o}</option>)}</select></label>}
      </div>
      <div className="tabela">
        {rows === null ? <div className="vazio">Carregando…</div> : !filtrados.length ? (
          <div className="vazio">Nenhum registro {rows.length ? 'com esses filtros' : 'ainda'}.{podeLancar && !rows.length && <><br /><br /><button className="btn pri" onClick={() => setForm({})}>+ {def.fem ? 'Nova' : 'Novo'} {def.singular}</button></>}</div>
        ) : (
          <>
            <div className="scroll">
              <table className={'stack' + (compacta ? ' compacta' : '')}>
                <thead><tr>
                  {cols.map((c) => <th key={c.k} className={'ord' + (['money', 'num', 'int'].includes(c.t) ? ' n' : '')} onClick={() => ordenar(c.k)}>{c.lc || c.l}{ord[0] === c.k ? (ord[1] ? ' ↑' : ' ↓') : ''}</th>)}
                  {colunasExtra.map((c) => <th key={c.k} className="n ord" onClick={() => ordenar(c.k)}>{c.lc || c.l}{ord[0] === c.k ? (ord[1] ? ' ↑' : ' ↓') : ''}</th>)}
                  {(podeLancar || admin) && <th aria-label="Ações" />}
                </tr></thead>
                <tbody>
                  {pagina.map((r) => (
                    <tr key={r.id} className={linkLinha ? 'clicavel' : ''} onClick={linkLinha ? (e) => { if (!e.target.closest('button')) router.push(linkLinha(r)); } : undefined}>
                      {cols.map((c) => <td key={c.k} data-l={c.l} className={['money', 'num', 'int'].includes(c.t) ? 'n' : ''}>{c.k === 'descricao' && r[c.k] ? <span className="corta" title={r[c.k]}>{r[c.k]}</span> : mostra(c, r, base)}</td>)}
                      {compacta && (
                        <td className="m">
                          <div className="m1"><span className="corta">{r[cTitulo.k] || '—'}</span><b>{mostra(cValor, r, base)}</b></div>
                          <div className="m2">
                            {cMeta.map((c) => { const v = mostra(c, r, base); return v === '' || v == null ? null : <span key={c.k}>{v}</span>; })}
                            {(podeLancar || admin) && <span className="m3">
                              {podeLancar && <button className="lnk" onClick={() => setForm(r)}>Editar</button>}
                              {admin && <button className="lnk del" onClick={() => setApagar(r)}>Excluir</button>}
                            </span>}
                          </div>
                        </td>
                      )}
                      {colunasExtra.map((c) => <td key={c.k} data-l={c.l} className="n">{c.v(r, calc)}</td>)}
                      {(podeLancar || admin) && (
                        <td data-l="" style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                          {podeLancar && <button className="lnk" onClick={() => setForm(r)}>Editar</button>}
                          {admin && <button className="lnk del" onClick={() => setApagar(r)}>Excluir</button>}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(paginas > 1 || tudo) && (
              <div className="rodape-tab">
                <span>{tudo ? `Mostrando todos os ${filtrados.length}` : `Mostrando ${pag * POR_PAGINA + 1} a ${Math.min((pag + 1) * POR_PAGINA, filtrados.length)} de ${filtrados.length}`}</span>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!tudo && <button className="btn peq" disabled={!pag} onClick={() => setPag(pag - 1)}>Anterior</button>}
                  {!tudo && <button className="btn peq" disabled={pag >= paginas - 1} onClick={() => setPag(pag + 1)}>Próxima</button>}
                  <button className="btn peq" onClick={() => { setTudo(!tudo); setPag(0); }}>{tudo ? 'Mostrar de 50 em 50' : 'Mostrar tudo'}</button>
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {form && (
        <Form titulo={(form.id ? 'Editar ' : def.fem ? 'Nova ' : 'Novo ') + def.singular} campos={def.campos} inicial={form.id ? form : null}
          onSalvar={salvar} onFechar={() => setForm(null)} extra={formExtra} />
      )}
      {apagar && (
        <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && setApagar(null)}>
          <div className="modal">
            <h2>Excluir {def.fem ? 'esta' : 'este'} {def.singular}?</h2>
            <p className="mudo">{tabela === 'veiculos' ? 'Todos os lançamentos deste veículo também serão apagados. ' : ''}Isso não pode ser desfeito.</p>
            {apagar.parcelas > 1 && <p>Esta é a parcela {apagar.parcela} de {apagar.parcelas} de uma compra de {brl(apagar.valor_compra)}.</p>}
            <div className="botoes">
              <button className="btn" onClick={() => setApagar(null)}>Cancelar</button>
              {apagar.parcelas > 1 && apagar.compra_id ? (
                <>
                  <button className="btn perigo" onClick={() => excluir(false)}>Só esta parcela</button>
                  <button className="btn perigo" onClick={() => excluir(true)}>As {apagar.parcelas} parcelas</button>
                </>
              ) : <button className="btn perigo" onClick={() => excluir(false)}>Excluir</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
