'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Crud from '@/components/Crud';
import { useApp } from '@/components/App';
import { api } from '@/lib/backend';
import { TIPOS_ENTRADA, TIPOS_RESERVA } from '@/lib/schemas';
import { brl, n, mesAtual, mesesAte, fimDoMes, nomeMes } from '@/lib/calc';

const mesDe = (x) => String(x.data).slice(0, 7);
const soma = (arr) => arr.reduce((s, x) => s + n(x.valor), 0);

// Saldo guardado ao fim de cada mês. "Saldo atual" corrige o total para o valor informado.
function saldos(reserva, meses) {
  const ord = [...reserva].sort((a, b) => (a.data === b.data ? String(a.criado_em).localeCompare(String(b.criado_em)) : a.data < b.data ? -1 : 1));
  const out = {};
  for (const m of meses) {
    let s = 0;
    for (const x of ord) {
      if (mesDe(x) > m) break;
      if (x.tipo === 'Retirei') s -= n(x.valor);
      else if (x.tipo === 'Saldo atual') s = n(x.valor);
      else s += n(x.valor);
    }
    out[m] = s;
  }
  return out;
}

export default function MeuDinheiro() {
  const { avisar } = useApp();
  const [mes, setMes] = useState(mesAtual());
  const [aba, setAba] = useState('entradas');
  const [d, setD] = useState(null);
  const [versao, setVersao] = useState(0);
  const [comVeic, setComVeic] = useState(true);
  const meses = useMemo(() => mesesAte(mes, 12), [mes]);

  useEffect(() => { try { setComVeic(localStorage.getItem('rodagem-com-veiculos') !== 'nao'); } catch {} }, []);
  const trocaVeic = (x) => { setComVeic(x); try { localStorage.setItem('rodagem-com-veiculos', x ? 'sim' : 'nao'); } catch {} };

  const carregar = useCallback(() => {
    const per = [['data', 'gte', meses[0] + '-01'], ['data', 'lte', fimDoMes(mes)]];
    Promise.all([
      api.list('entradas', { filtros: per }),
      api.list('gastos_pessoais', { filtros: per }),
      api.list('abastecimentos', { filtros: per }),
      api.list('despesas', { filtros: per }),
      api.list('multas', { filtros: per }),
      api.list('reserva', { filtros: [['data', 'lte', fimDoMes(mes)]] }),
    ]).then(([entradas, gastos, abast, despesas, multas, reserva]) => setD({ entradas, gastos, veic: [...abast, ...despesas, ...multas.filter((x) => x.status !== 'Cancelada')], reserva }))
      .catch((e) => { avisar(e.message, true); setD({ entradas: [], gastos: [], veic: [], reserva: [] }); });
  }, [mes, meses, avisar]);
  useEffect(() => { carregar(); }, [carregar, versao]);

  const linhas = useMemo(() => {
    if (!d) return null;
    const sal = saldos(d.reserva, meses);
    return meses.map((m) => {
      const doMes = (arr) => arr.filter((x) => mesDe(x) === m);
      const res = doMes(d.reserva);
      const entrou = soma(doMes(d.entradas)), pessoal = soma(doMes(d.gastos)), veiculos = soma(doMes(d.veic));
      const gastou = pessoal + (comVeic ? veiculos : 0);
      return {
        m, entrou, pessoal, veiculos, gastou, sobrou: entrou - gastou,
        guardei: soma(res.filter((x) => x.tipo === 'Guardei')), retirei: soma(res.filter((x) => x.tipo === 'Retirei')),
        rendeu: soma(res.filter((x) => x.tipo === 'Rendimento')), guardado: sal[m],
      };
    });
  }, [d, meses, comVeic]);

  const a = linhas?.[linhas.length - 1];
  const recarregar = () => setVersao((v) => v + 1);

  return (
    <>
      <section className="faixa">
        <div className="linha-topo">
          <div><h1>Meu dinheiro em {nomeMes(mes)}</h1><span style={{ color: 'var(--ceu)' }}>O que entrou, o que saiu e quanto ficou guardado</span></div>
          <label>Mês<input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>
        </div>
        {!a ? <p>Carregando…</p> : (
          <>
            <div className="total-mes" style={{ color: a.sobrou < 0 ? 'var(--rosa)' : undefined }}>{brl(a.sobrou)}<small>{a.sobrou < 0 ? 'gastei mais do que entrou' : 'sobrou no mês (entrou menos gastou)'}</small></div>
            <div className="kpis">
              <div><span>Entrou</span><b>{brl(a.entrou)}</b></div>
              <div><span>Gastei</span><b>{brl(a.gastou)}</b></div>
              <div><span>Guardei no mês</span><b>{brl(a.guardei - a.retirei)}</b></div>
              <div><span>Total guardado</span><b>{brl(a.guardado)}</b></div>
            </div>
            <p style={{ margin: '14px 0 0', color: 'var(--ceu)', fontSize: 14, display: 'flex', flexWrap: 'wrap', gap: '4px 12px', alignItems: 'center' }}>
              <span>Gastos pessoais: <b>{brl(a.pessoal)}</b> · Veículos: <b>{brl(a.veiculos)}</b></span>
              <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={comVeic} onChange={(e) => trocaVeic(e.target.checked)} /> contar os veículos no “gastei”</label>
            </p>
          </>
        )}
      </section>

      {linhas && (
        <section className="cartao" style={{ marginBottom: 24 }}>
          <h2>Mês a mês</h2>
          <div className="scroll" style={{ overflowX: 'auto' }}>
            <table className="stack">
              <thead><tr><th>Mês</th><th className="n">Entrou</th><th className="n">Gastei</th><th className="n">Sobrou</th><th className="n">Guardei</th><th className="n">Retirei</th><th className="n">Total guardado</th></tr></thead>
              <tbody>
                {[...linhas].reverse().map((x) => (
                  <tr key={x.m}>
                    <td data-l="Mês">{nomeMes(x.m)}</td>
                    <td data-l="Entrou" className="n">{brl(x.entrou)}</td>
                    <td data-l="Gastei" className="n">{brl(x.gastou)}</td>
                    <td data-l="Sobrou" className="n" style={{ color: x.sobrou < 0 ? 'var(--perigo)' : undefined, fontWeight: 600 }}>{brl(x.sobrou)}</td>
                    <td data-l="Guardei" className="n">{brl(x.guardei + x.rendeu)}</td>
                    <td data-l="Retirei" className="n">{brl(x.retirei)}</td>
                    <td data-l="Total guardado" className="n"><b>{brl(x.guardado)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mudo" style={{ marginBottom: 0 }}>Os gastos vêm da aba <Link href="/meus-gastos" className="lnk" style={{ padding: 0 }}>Meus gastos</Link>{comVeic ? ' e dos lançamentos dos veículos' : ''}.</p>
        </section>
      )}

      <div className="abas">
        <button className={aba === 'entradas' ? 'ativa' : ''} onClick={() => setAba('entradas')}>Entradas (salário e outros)</button>
        <button className={aba === 'reserva' ? 'ativa' : ''} onClick={() => setAba('reserva')}>Dinheiro guardado</button>
      </div>
      {aba === 'entradas'
        ? <Crud key="e" tabela="entradas" filtroExtra={{ k: 'tipo', l: 'Tipo', o: TIPOS_ENTRADA }} aoSalvar={recarregar} />
        : (
          <>
            <p className="dica">Use <b>Guardei</b> quando colocar dinheiro de lado, <b>Retirei</b> quando tirar, <b>Rendimento</b> para juros. Para começar, ou para acertar o total de vez em quando, lance <b>Saldo atual</b> com quanto você tem guardado hoje.</p>
            <Crud key="r" tabela="reserva" filtroExtra={{ k: 'tipo', l: 'Tipo', o: TIPOS_RESERVA }} aoSalvar={recarregar} />
          </>
        )}
    </>
  );
}
