'use client';
import { useState } from 'react';
import Papa from 'papaparse';
import { useApp } from '@/components/App';
import { api } from '@/lib/backend';
import { TABELAS } from '@/lib/schemas';
import { n } from '@/lib/calc';
import { baixarCSV } from '@/lib/csv';

const TIPOS = ['veiculos', 'motoristas', 'abastecimentos', 'despesas', 'multas'];
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const APELIDOS = { veiculo_id: ['placa', 'veiculo'], motorista_id: ['motorista', 'condutor'], centro_custo_id: ['centrodecusto', 'centro', 'setor', 'departamento'], km: ['km', 'odometro', 'hodometro', 'kmnohodometro', 'quilometragem'], valor: ['valor', 'valortotal', 'total', 'valorr'], litros: ['litros', 'quantidade', 'volume'], km_inicial: ['kmnocadastro', 'kminicial', 'km', 'kmatual', 'odometro'] };

function data(s) {
  if (!s) return null;
  const t = String(s).trim();
  let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : 'erro';
}

export default function Importar() {
  const { base, podeLancar, avisar, recarregarBase } = useApp();
  const [tipo, setTipo] = useState('veiculos');
  const [prev, setPrev] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const def = TABELAS[tipo];
  const campos = def.campos.filter((c) => !c.so && c.t !== 'itens' && c.t !== 'foto' && !c.virtual && !c.soNovo);

  function modelo() {
    const ex = { placa: 'ABC1D23', marca: 'Fiat', modelo: 'Strada 1.3', ano: '2022', tipo: 'Utilitário', combustivel: 'Flex', centro_custo_id: 'Comercial', status: 'Ativo', km_inicial: '45200', nome: 'Maria Silva', validade_cnh: '15/08/2027', categoria: 'B', data: '05/12/2026', veiculo_id: 'ABC1D23', motorista_id: 'Maria Silva', km: '45650', litros: '38,5', valor: '230,90', tanque_cheio: 'Sim', infracao: 'Excesso de velocidade até 20%', vencimento: '20/01/2027', tipo_d: 'Manutenção', categoria_d: 'Troca de óleo' };
    baixarCSV(`modelo-${tipo}`, campos.map((c) => c.l), [campos.map((c) => (tipo === 'despesas' && c.k === 'tipo' ? ex.tipo_d : tipo === 'despesas' && c.k === 'categoria' ? ex.categoria_d : ex[c.k] ?? ''))]);
  }

  function ler(file) {
    Papa.parse(file, {
      header: true, skipEmptyLines: true, transformHeader: (h) => h.replace(/^﻿/, ''),
      complete: ({ data: linhas, meta }) => {
        const cab = meta.fields || [];
        const mapa = {};
        for (const c of campos) {
          const opcoes = [norm(c.l), norm(c.k), ...(APELIDOS[c.k] || [])];
          const h = cab.find((x) => opcoes.includes(norm(x)));
          if (h) mapa[c.k] = h;
        }
        const placas = Object.fromEntries(base.veiculos.map((v) => [norm(v.placa), v.id]));
        const mots = Object.fromEntries(base.motoristas.map((m) => [norm(m.nome), m.id]));
        const novosCentros = new Set();
        const out = linhas.map((l, i) => {
          const o = {}, erros = [];
          for (const c of campos) {
            const bruto = mapa[c.k] ? String(l[mapa[c.k]] ?? '').trim() : '';
            let x = bruto === '' ? null : bruto;
            if (x !== null) {
              if (c.t === 'veiculo') { x = placas[norm(x)] || null; if (!x) erros.push(`placa ${bruto} não cadastrada`); }
              else if (c.t === 'motorista') { x = mots[norm(x)] || null; if (!x) erros.push(`motorista "${bruto}" não cadastrado (ficará em branco)`); }
              else if (c.t === 'centro') { const cc = base.centros.find((y) => norm(y.nome) === norm(x)); if (cc) x = cc.id; else { novosCentros.add(bruto); x = '__novo:' + bruto; } }
              else if (['num', 'money'].includes(c.t)) x = n(String(x).replace(/r\$\s?/i, ''));
              else if (c.t === 'int') x = Math.round(n(x));
              else if (c.t === 'date') { x = data(x); if (x === 'erro') { erros.push(`data inválida em ${c.l}`); x = null; } }
              else if (c.t === 'bool') x = !/^(n|nao|não|false|0)$/i.test(x);
              else if (c.up) x = x.toUpperCase().replace(/\s/g, '');
            } else if (c.def !== undefined) x = typeof c.def === 'function' ? c.def() : c.def;
            if (c.req && (x === null || x === '')) erros.push(`falta ${c.l}`);
            o[c.k] = x;
          }
          if (tipo === 'veiculos' && o.placa && placas[norm(o.placa)]) erros.push('placa já cadastrada (será ignorada)');
          return { linha: i + 2, o, erros, bloqueia: erros.some((e) => !e.includes('ficará em branco')) };
        });
        setPrev({ nome: file.name, mapa, out, novosCentros: [...novosCentros], semMapa: campos.filter((c) => c.req && !mapa[c.k]).map((c) => c.l) });
      },
      error: () => avisar('Não consegui ler o arquivo. Salve a planilha como CSV e tente de novo.', true),
    });
  }

  async function importar() {
    setEnviando(true);
    try {
      const ok = prev.out.filter((x) => !x.bloqueia).map((x) => ({ ...x.o }));
      if (prev.novosCentros.length) {
        const criados = await api.insert('centros_custo', prev.novosCentros.map((nome) => ({ nome })));
        const m = Object.fromEntries(criados.map((c) => [c.nome, c.id]));
        ok.forEach((o) => { if (String(o.centro_custo_id || '').startsWith('__novo:')) o.centro_custo_id = m[o.centro_custo_id.slice(7)] || null; });
      }
      await api.insert(tipo, ok);
      avisar(`${ok.length} registro(s) importado(s).`);
      setPrev(null); recarregarBase();
    } catch (e) { avisar(e.message, true); } finally { setEnviando(false); }
  }

  if (!podeLancar) return <div className="vazio">Somente administradores e lançadores podem importar dados.</div>;
  const validos = prev?.out.filter((x) => !x.bloqueia).length || 0;

  return (
    <>
      <div className="cab"><div><h1>Importar planilha</h1><p className="mudo" style={{ margin: 0 }}>Traga muitos registros de uma vez, por exemplo os 150 veículos ou o histórico de abastecimentos.</p></div></div>
      <div className="grade g2">
        <section className="cartao">
          <h2>1. O que você vai importar?</h2>
          <div className="filtros">{TIPOS.map((t) => <button key={t} className={'btn' + (tipo === t ? ' escuro' : '')} onClick={() => { setTipo(t); setPrev(null); }}>{TABELAS[t].titulo}</button>)}</div>
          <p>Baixe o modelo, preencha no Excel ou Google Planilhas (uma linha por registro) e salve como <b>CSV</b>.</p>
          <button className="btn" onClick={modelo}>Baixar modelo de {def.titulo.toLowerCase()}</button>
          {tipo !== 'veiculos' && tipo !== 'motoristas' && <p className="dica" style={{ marginTop: 12 }}>Os veículos precisam estar cadastrados antes. A coluna Veículo usa a placa.</p>}
          {tipo === 'veiculos' && <p className="dica" style={{ marginTop: 12 }}>Centros de custo que ainda não existem são criados sozinhos.</p>}
        </section>
        <section className="cartao">
          <h2>2. Envie o arquivo</h2>
          <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files[0] && ler(e.target.files[0])} />
          <p className="mudo" style={{ marginTop: 10, fontSize: 14 }}>As colunas são reconhecidas pelo nome (Placa, Modelo, Data, Km, Litros, Valor…). A ordem não importa.</p>
        </section>
      </div>
      {prev && (
        <section className="cartao" style={{ marginTop: 16 }}>
          <h2>3. Confira antes de importar</h2>
          {prev.semMapa.length > 0 && <p className="tag perigo" style={{ whiteSpace: 'normal' }}>Não achei a(s) coluna(s): {prev.semMapa.join(', ')}. Confira os nomes no modelo.</p>}
          <p>{prev.nome}: <b>{prev.out.length}</b> linhas, <b>{validos}</b> prontas para importar{prev.out.length - validos ? `, ${prev.out.length - validos} com problema (serão puladas)` : ''}.</p>
          {prev.novosCentros.length > 0 && <p className="mudo">Novos centros de custo: {prev.novosCentros.join(', ')}</p>}
          <div className="tabela" style={{ margin: '12px 0' }}><div className="scroll"><table>
            <thead><tr><th>Linha</th>{campos.filter((c) => prev.mapa[c.k]).map((c) => <th key={c.k}>{c.l}</th>)}<th>Situação</th></tr></thead>
            <tbody>{prev.out.slice(0, 15).map((x) => (
              <tr key={x.linha}><td>{x.linha}</td>{campos.filter((c) => prev.mapa[c.k]).map((c) => <td key={c.k}>{c.t === 'veiculo' ? base.veiculos.find((v) => v.id === x.o[c.k])?.placa || '' : c.t === 'motorista' ? base.motoristas.find((m) => m.id === x.o[c.k])?.nome || '' : c.t === 'centro' ? (base.centros.find((cc) => cc.id === x.o[c.k])?.nome || String(x.o[c.k] || '').replace('__novo:', '')) : String(x.o[c.k] ?? '')}</td>)}
                <td>{x.erros.length ? <span className={'tag ' + (x.bloqueia ? 'perigo' : 'alerta')} style={{ whiteSpace: 'normal' }}>{x.erros.join('; ')}</span> : <span className="tag ok">OK</span>}</td></tr>
            ))}</tbody>
          </table></div></div>
          {prev.out.length > 15 && <p className="mudo">Mostrando as 15 primeiras linhas.</p>}
          <div className="botoes"><button className="btn" onClick={() => setPrev(null)}>Cancelar</button><button className="btn pri" disabled={!validos || enviando} onClick={importar}>{enviando ? 'Importando…' : `Importar ${validos} registro(s)`}</button></div>
        </section>
      )}
    </>
  );
}
