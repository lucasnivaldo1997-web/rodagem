'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/components/App';
import { api, DEMO } from '@/lib/backend';
import { dataBR } from '@/lib/calc';

const PAPEIS = [['admin', 'Administrador', 'Vê e altera tudo, exclui registros e libera usuários'], ['lancador', 'Lançador', 'Vê tudo, cadastra e edita lançamentos'], ['leitor', 'Somente leitura', 'Vê painel, listas e relatórios']];

export default function Usuarios() {
  const { admin, user, avisar } = useApp();
  const [rows, setRows] = useState(null);
  const carregar = useCallback(async () => {
    if (DEMO) return setRows([
      { id: 'demo-admin', nome: 'Demonstração', email: 'demo@rodagem.app', papel: 'admin', ativo: true },
      { id: 'd2', nome: 'Ana (exemplo)', email: 'ana@empresa.com', papel: 'lancador', ativo: true },
      { id: 'd3', nome: 'Pedro (exemplo)', email: 'pedro@empresa.com', papel: 'leitor', ativo: false },
    ]);
    try { setRows(await api.list('perfis', { ordem: ['criado_em', true] })); } catch (e) { avisar(e.message, true); }
  }, [avisar]);
  useEffect(() => { carregar(); }, [carregar]);

  async function mudar(p, patch) {
    if (DEMO) { setRows((r) => r.map((x) => (x.id === p.id ? { ...x, ...patch } : x))); return avisar('No modo demonstração a mudança não é salva.'); }
    try { await api.update('perfis', p.id, patch); avisar('Usuário atualizado.'); carregar(); } catch (e) { avisar(e.message, true); }
  }

  if (!admin) return <div className="vazio">Somente o administrador vê esta tela.</div>;
  const pendentes = (rows || []).filter((r) => !r.ativo).length;

  return (
    <>
      <div className="cab"><div><h1>Usuários</h1><p className="mudo" style={{ margin: 0 }}>{pendentes ? `${pendentes} aguardando liberação` : 'Todos liberados'}</p></div></div>
      <section className="cartao" style={{ marginBottom: 16 }}>
        <h2>Como adicionar alguém</h2>
        <p style={{ margin: 0 }}>Mande o endereço do sistema para a pessoa e peça para ela clicar em <b>Criar uma conta</b>. Ela aparece aqui como "aguardando". Escolha o perfil e clique em <b>Liberar acesso</b>.</p>
      </section>
      <div className="grade g2" style={{ marginBottom: 16 }}>
        {PAPEIS.map(([k, l, d]) => <div key={k} className="cartao" style={{ padding: 14 }}><b>{l}</b><br /><span className="mudo" style={{ fontSize: 14 }}>{d}</span></div>)}
      </div>
      <div className="tabela"><div className="scroll"><table className="stack">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th><th>Desde</th><th aria-label="Ações" /></tr></thead>
        <tbody>
          {(rows || []).map((p) => (
            <tr key={p.id}>
              <td data-l="Nome">{p.nome}</td>
              <td data-l="E-mail">{p.email}</td>
              <td data-l="Perfil">
                <select value={p.papel} disabled={p.id === user?.id} onChange={(e) => mudar(p, { papel: e.target.value })} style={{ width: 'auto' }}>
                  {PAPEIS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </td>
              <td data-l="Situação">{p.ativo ? <span className="tag ok">Liberado</span> : <span className="tag alerta">Aguardando</span>}</td>
              <td data-l="Desde">{dataBR(p.criado_em)}</td>
              <td data-l="">{p.id !== user?.id && (p.ativo ? <button className="lnk del" onClick={() => mudar(p, { ativo: false })}>Bloquear</button> : <button className="btn pri peq" onClick={() => mudar(p, { ativo: true })}>Liberar acesso</button>)}</td>
            </tr>
          ))}
        </tbody>
      </table></div></div>
    </>
  );
}
