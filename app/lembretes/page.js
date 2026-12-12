'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/App';
import Form from '@/components/Form';
import { api } from '@/lib/backend';
import { statusLembrete, descreveFalta, num, dataBR, hoje } from '@/lib/calc';
import { baixarCSV } from '@/lib/csv';

const CAMPOS = [
  { k: 'veiculo_id', l: 'Veículo', t: 'veiculo', req: true },
  { k: 'servico', l: 'Serviço', req: true, ph: 'Ex.: troca de óleo, rodízio de pneus, revisão' },
  { k: 'intervalo_km', l: 'Repetir a cada (km)', t: 'num', ph: 'Ex.: 10000' },
  { k: 'intervalo_meses', l: 'Repetir a cada (meses)', t: 'int', ph: 'Ex.: 6' },
  { k: 'ultimo_km', l: 'Km em que foi feito pela última vez', t: 'num' },
  { k: 'ultima_data', l: 'Data em que foi feito pela última vez', t: 'date', def: hoje },
  { k: 'ativo', l: 'Lembrete ativo', t: 'bool', def: true },
];
const COR = { Vencido: 'perigo', Próximo: 'alerta', 'Em dia': 'ok', Pausado: '' };
const ORDEM = { Vencido: 0, Próximo: 1, 'Em dia': 2, Pausado: 3 };

export default function Lembretes() {
  const { base, podeLancar, admin, avisar } = useApp();
  const [rows, setRows] = useState(null);
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('');
  const [centro, setCentro] = useState('');
  const [form, setForm] = useState(null);

  const carregar = useCallback(() => api.list('lembretes').then(setRows).catch((e) => avisar(e.message, true)), [avisar]);
  useEffect(() => { carregar(); }, [carregar]);
  const vMap = useMemo(() => Object.fromEntries(base.veiculos.map((v) => [v.id, v])), [base.veiculos]);

  const lista = useMemo(() => (rows || []).map((l) => ({ l, v: vMap[l.veiculo_id], s: statusLembrete(l, vMap[l.veiculo_id]?.km_atual) }))
    .filter((x) => x.v && x.v.status !== 'Inativo')
    .filter((x) => (!status || x.s.status === status) && (!centro || x.v.centro_custo_id === centro))
    .filter((x) => !busca || `${x.v.placa} ${x.v.modelo} ${x.l.servico}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => ORDEM[a.s.status] - ORDEM[b.s.status] || (a.s.faltaKm ?? 1e9) - (b.s.faltaKm ?? 1e9)), [rows, vMap, status, centro, busca]);
  const cont = useMemo(() => { const c = {}; for (const x of (rows || [])) { const v = vMap[x.veiculo_id]; if (!v || v.status === 'Inativo') continue; const s = statusLembrete(x, v.km_atual).status; c[s] = (c[s] || 0) + 1; } return c; }, [rows, vMap]);

  async function salvar(o, id) {
    if (id) await api.update('lembretes', id, o);
    else {
      let alvo = [o.veiculo_id];
      if (o.veiculo_id === '__todos') alvo = base.veiculos.filter((v) => v.status !== 'Inativo').map((v) => v.id);
      else if (o.veiculo_id?.startsWith('__cc:')) alvo = base.veiculos.filter((v) => v.status !== 'Inativo' && v.centro_custo_id === o.veiculo_id.slice(5)).map((v) => v.id);
      if (!alvo.length) throw new Error('Nenhum veículo ativo nessa seleção.');
      // sem km informado, usa o km atual de cada veículo como ponto de partida
      await api.insert('lembretes', alvo.map((vid) => ({ ...o, veiculo_id: vid, ultimo_km: o.ultimo_km ?? vMap[vid]?.km_atual ?? 0 })));
      if (alvo.length > 1) avisar(`Lembrete criado para ${alvo.length} veículos.`);
    }
    setForm(null); carregar();
  }
  async function feito(x) {
    try { await api.update('lembretes', x.l.id, { ultimo_km: x.v.km_atual, ultima_data: hoje() }); avisar(`Registrado: ${x.l.servico} feito em ${x.v.placa}. Próximo aviso reagendado.`); carregar(); }
    catch (e) { avisar(e.message, true); }
  }
  async function excluir(x) {
    try { await api.remove('lembretes', x.l.id); avisar('Lembrete excluído.'); carregar(); } catch (e) { avisar(e.message, true); }
  }
  function exportar() {
    baixarCSV(`lembretes-${hoje()}`, ['Placa', 'Modelo', 'Serviço', 'Situação', 'Km atual', 'Próximo km', 'Próxima data', 'Falta'],
      lista.map((x) => [x.v.placa, x.v.modelo, x.l.servico, x.s.status, x.v.km_atual, x.s.proxKm ?? '', dataBR(x.s.proxData), descreveFalta(x.s)]));
  }

  return (
    <>
      <div className="cab">
        <div><h1>Lembretes de manutenção</h1><p className="mudo" style={{ margin: 0 }}>Avisa por km ou por data. Ao marcar como feito, o próximo aviso é calculado sozinho.</p></div>
        <div className="acoes">
          <button className="btn" onClick={exportar} disabled={!lista.length}>Exportar planilha</button>
          {podeLancar && <button className="btn pri" onClick={() => setForm({})}>+ Novo lembrete</button>}
        </div>
      </div>
      <div className="rapidos">
        {['Vencido', 'Próximo', 'Em dia'].map((s) => (
          <button key={s} className={'btn' + (status === s ? ' escuro' : '')} onClick={() => setStatus(status === s ? '' : s)}>
            <span className={'tag ' + COR[s]}>{cont[s] || 0}</span> {s === 'Próximo' ? 'Próximos' : s === 'Vencido' ? 'Vencidos' : 'Em dia'}
          </button>
        ))}
      </div>
      <div className="filtros">
        <label className="busca">Buscar<input type="search" placeholder="Placa, modelo ou serviço" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        {base.centros.length > 0 && <label>Centro de custo<select value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Todos</option>{base.centros.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
      </div>
      <div className="tabela">
        {rows === null ? <div className="vazio">Carregando…</div> : !lista.length ? <div className="vazio">Nenhum lembrete {rows.length ? 'com esses filtros' : 'ainda. Dica: crie "Troca de óleo a cada 10.000 km" para todos os veículos de uma vez'}.</div> : (
          <div className="scroll">
            <table className="stack">
              <thead><tr><th>Veículo</th><th>Serviço</th><th>Situação</th><th className="n">Km atual</th><th className="n">Próximo km</th><th>Próxima data</th><th>Falta</th>{podeLancar && <th aria-label="Ações" />}</tr></thead>
              <tbody>
                {lista.map((x) => (
                  <tr key={x.l.id}>
                    <td data-l="Veículo"><Link href={`/veiculos/${x.v.id}`} className="placa" style={{ textDecoration: 'none' }}>{x.v.placa}</Link></td>
                    <td data-l="Serviço">{x.l.servico}</td>
                    <td data-l="Situação"><span className={'tag ' + COR[x.s.status]}>{x.s.status}</span></td>
                    <td data-l="Km atual" className="n">{num(x.v.km_atual)}</td>
                    <td data-l="Próximo km" className="n">{x.s.proxKm != null ? num(x.s.proxKm) : ''}</td>
                    <td data-l="Próxima data">{dataBR(x.s.proxData)}</td>
                    <td data-l="Falta">{descreveFalta(x.s)}</td>
                    {podeLancar && (
                      <td data-l="" style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                        <button className="btn peq" onClick={() => feito(x)}>Marcar feito</button>
                        <button className="lnk" onClick={() => setForm(x.l)}>Editar</button>
                        {admin && <button className="lnk del" onClick={() => excluir(x)}>Excluir</button>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {form && (
        <Form titulo={form.id ? 'Editar lembrete' : 'Novo lembrete'} campos={CAMPOS} inicial={form.id ? form : null} multiVeiculo={!form.id}
          onSalvar={salvar} onFechar={() => setForm(null)}
          extra={(v) => <p className="dica">Preencha km, meses ou os dois. Escolhendo vários veículos e deixando o km em branco, cada um começa a contar do km atual dele.</p>} />
      )}
    </>
  );
}
