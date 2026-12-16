'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './App';
import { brl, n, num, ITENS_CHECKLIST } from '@/lib/calc';
import { api } from '@/lib/backend';
import { abrirFoto, listaFotos } from './Crud';

// Formulário genérico: monta os campos a partir da definição em lib/schemas.js
export default function Form({ titulo, campos, inicial, onSalvar, onFechar, extra, multiVeiculo }) {
  const { base } = useApp();
  const [v, setV] = useState(() => {
    const o = {};
    for (const c of campos) {
      if (inicial && inicial[c.k] !== undefined && inicial[c.k] !== null) o[c.k] = inicial[c.k];
      else o[c.k] = typeof c.def === 'function' ? c.def() : c.def ?? (c.t === 'bool' ? false : c.t === 'itens' ? {} : c.t === 'select' ? c.o[0] : '');
    }
    if (inicial?.id) o.id = inicial.id;
    return o;
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.querySelector('input:not([type=hidden]),select,textarea')?.focus();
    const esc = (e) => e.key === 'Escape' && onFechar();
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [onFechar]);

  const veic = base.veiculos.find((x) => x.id === v.veiculo_id);
  const ativos = useMemo(() => base.veiculos.filter((x) => x.status !== 'Inativo'), [base.veiculos]);

  async function salvar(e) {
    e.preventDefault(); setErro('');
    const o = {};
    for (const c of campos) {
      if (c.so || (c.soNovo && inicial?.id)) continue;
      if (c.se && !c.se(v)) { if (!c.virtual) o[c.k] = null; continue; }
      let x = v[c.k];
      if (c.t === 'num' || c.t === 'money' || c.t === 'int') x = x === '' || x === null ? null : c.t === 'int' ? Math.round(n(x)) : n(x);
      else if (c.t === 'date' || c.t === 'veiculo' || c.t === 'motorista' || c.t === 'centro') x = x || null;
      else if (c.t === 'select' && c.k === 'pontos') x = x ? Number(x) : null;
      else if (typeof x === 'string') { x = x.trim(); if (c.up) x = x.toUpperCase().replace(/\s/g, ''); if (x === '' && !c.req) x = null; }
      if (c.req && (x === null || x === '')) return setErro(`Preencha o campo "${c.l}".`);
      o[c.k] = x;
    }
    if (campos.some((c) => c.t === 'itens')) o.problemas = Object.values(o.itens || {}).filter((s) => s === 'Problema').length;
    setSalvando(true);
    try { await onSalvar(o, v.id); } catch (e2) { setErro(e2.message); setSalvando(false); }
  }

  const set = (k, x) => setV((s) => ({ ...s, [k]: x }));
  const oculto = (c) => c.so || (c.soNovo && inicial?.id) || (c.se && !c.se(v));

  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <form className="modal" onSubmit={salvar} ref={ref} noValidate>
        <div className="topo"><h2 style={{ margin: 0 }}>{titulo}</h2><button type="button" className="x" aria-label="Fechar" onClick={onFechar}>×</button></div>
        <div className="campos">
          {campos.map((c) => {
            if (oculto(c)) return null;
            const id = 'f_' + c.k;
            const val = v[c.k] ?? '';
            if (c.t === 'bool') return <label key={c.k} className="check"><input type="checkbox" checked={!!val} onChange={(e) => set(c.k, e.target.checked)} />{c.l}</label>;
            if (c.t === 'itens') return (
              <fieldset key={c.k} className="itens">
                <legend className="mudo">{c.l}</legend>
                {ITENS_CHECKLIST.map((it, i) => (
                  <div className="it" key={it}>
                    <span>{it}</span>
                    <div className="seg">
                      {['OK', 'Problema'].map((op) => (
                        <label key={op}><input type="radio" name={'it' + i} checked={(val[it] || 'OK') === op} onChange={() => set(c.k, { ...val, [it]: op })} /><span className={op === 'Problema' ? 'mal' : ''}>{op}</span></label>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
            );
            let input;
            if (c.t === 'veiculo') input = (
              <select id={id} value={val} onChange={(e) => set(c.k, e.target.value)}>
                <option value="">Escolha o veículo…</option>
                {multiVeiculo && <option value="__todos">Todos os veículos ativos ({ativos.length})</option>}
                {multiVeiculo && base.centros.map((cc) => <option key={cc.id} value={'__cc:' + cc.id}>Todos do centro: {cc.nome}</option>)}
                {(inicial?.id ? base.veiculos : ativos).map((x) => <option key={x.id} value={x.id}>{x.placa} · {x.modelo}</option>)}
              </select>
            );
            else if (c.t === 'motorista') input = (
              <select id={id} value={val} onChange={(e) => set(c.k, e.target.value)}>
                <option value="">Nenhum</option>
                {base.motoristas.filter((m) => m.ativo || m.id === val).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
            );
            else if (c.t === 'centro') input = (
              <select id={id} value={val} onChange={(e) => set(c.k, e.target.value)}>
                <option value="">Sem centro de custo</option>
                {base.centros.map((cc) => <option key={cc.id} value={cc.id}>{cc.nome}</option>)}
              </select>
            );
            else if (c.t === 'select') input = (
              <select id={id} value={String(val)} onChange={(e) => set(c.k, e.target.value)}>
                {c.o.map((op) => <option key={op} value={op}>{op || '—'}</option>)}
              </select>
            );
            else if (c.t === 'foto') input = <CampoFoto id={id} valor={val} onChange={(x) => set(c.k, x)} />;
            else if (c.t === 'text') input = <textarea id={id} value={val} onChange={(e) => set(c.k, e.target.value)} rows={2} />;
            else input = (
              <input id={id} value={val} placeholder={c.ph || ''} onChange={(e) => set(c.k, e.target.value)}
                type={c.t === 'date' ? 'date' : c.t === 'mes' ? 'month' : 'text'} inputMode={['num', 'money', 'int'].includes(c.t) ? 'decimal' : undefined}
                style={c.up ? { textTransform: 'uppercase' } : undefined} />
            );
            const largo = c.t === 'text' || c.t === 'veiculo' || c.t === 'foto';
            if (c.t === 'foto') return <div key={c.k} className="campo largo">{c.l}{input}</div>;
            return (
              <label key={c.k} className={largo ? 'campo largo' : 'campo'} htmlFor={id}>
                {c.l}{c.req ? ' *' : ''}
                {input}
                {c.k === 'parcelas' && n(v.parcelas) > 1 && n(v.valor) > 0 && <small>{v.parcelas}x de {brl(n(v.valor) / n(v.parcelas))}: cada parcela entra no mês em que vence</small>}
                {c.k === 'km' && veic && <small>Último km registrado: {num(veic.km_atual)}{v.km && n(v.km) < n(veic.km_atual) ? ' (o km informado é menor; confira)' : ''}</small>}
              </label>
            );
          })}
        </div>
        {extra && extra(v, veic)}
        {erro && <p className="tag perigo" role="alert" style={{ whiteSpace: 'normal' }}>{erro}</p>}
        <div className="botoes">
          <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
          <button className="btn pri" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
}

// Dica ao lançar abastecimento: preço por litro e consumo estimado
export function dicaAbastecimento(v, veic) {
  const l = n(v.litros), val = n(v.valor), km = n(v.km);
  const p = [];
  if (l && val) p.push(`Preço: ${brl(val / l)} por litro`);
  if (veic && km > n(veic.km_atual) && l && v.tanque_cheio) p.push(`Consumo aproximado: ${num((km - n(veic.km_atual)) / l, 1)} km/l (se o último abastecimento também encheu o tanque)`);
  return p.length ? <p className="dica">{p.join(' · ')}</p> : null;
}

// Campo de comprovantes: aceita vários arquivos (foto, print ou PDF); no celular abre a câmera ou a galeria
function CampoFoto({ id, valor, onChange }) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const lista = listaFotos(valor);
  async function escolher(e) {
    const fs = [...(e.target.files || [])]; e.target.value = '';
    if (!fs.length) return;
    setErro(''); setEnviando(true);
    const novos = [];
    try { for (const f of fs) novos.push(await api.enviarFoto(f)); } catch (e2) { setErro(e2.message); }
    if (novos.length) onChange([...lista, ...novos].join('|'));
    setEnviando(false);
  }
  return (
    <span className="foto-campo">
      {lista.map((c, i) => (
        <span key={c} className="foto-item">
          <span className="tag ok">Anexo {i + 1}</span>
          <button type="button" className="btn" onClick={() => abrirFoto(c, setErro)}>Ver</button>
          <button type="button" className="btn" onClick={() => onChange(lista.filter((x) => x !== c).join('|'))}>Tirar</button>
        </span>
      ))}
      <label className="btn" htmlFor={id} style={{ cursor: 'pointer' }}>{enviando ? 'Enviando…' : lista.length ? '+ Adicionar outro' : '📷 Tirar foto ou escolher arquivos'}</label>
      <input id={id} type="file" multiple accept="image/*,application/pdf" onChange={escolher} disabled={enviando} style={{ display: 'none' }} />
      {erro && <small style={{ color: 'var(--perigo)' }}>{erro}</small>}
    </span>
  );
}
