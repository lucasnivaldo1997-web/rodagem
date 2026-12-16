'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api, DEMO, resetDemo } from '@/lib/backend';
import { PESSOAL } from '@/lib/config';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const MENU_EMPRESA = [
  ['Visão geral', [['/', 'Painel'], ['/relatorios', 'Relatórios']]],
  ['Lançamentos', [['/abastecimentos', 'Abastecimentos'], ['/despesas', 'Gastos e manutenções'], ['/multas', 'Multas'], ['/checklists', 'Checklists']]],
  ['Controle', [['/lembretes', 'Lembretes de manutenção'], ['/veiculos', 'Veículos'], ['/motoristas', 'Motoristas'], ['/centros', 'Centros de custo']]],
  ['Administração', [['/importar', 'Importar planilha', 'lancar'], ['/usuarios', 'Usuários', 'admin']]],
];
const MENU_PESSOAL = [
  ['Visão geral', [['/tudo', 'Todos os gastos'], ['/meu-dinheiro', 'Meu dinheiro'], ['/meus-gastos', 'Meus gastos']]],
  ['Veículos', [['/', 'Painel dos veículos'], ['/abastecimentos', 'Abastecimentos'], ['/despesas', 'Gastos e manutenções'], ['/multas', 'Multas'], ['/lembretes', 'Lembretes'], ['/veiculos', 'Meus veículos']]],
  ['Análises', [['/relatorios', 'Relatórios']]],
];
const MENU = PESSOAL ? MENU_PESSOAL : MENU_EMPRESA;
const PUBLICAS = ['/login', '/senha'];

export default function App({ children }) {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(undefined);
  const [perfil, setPerfil] = useState(null);
  const [erroPerfil, setErroPerfil] = useState('');
  const [base, setBase] = useState({ veiculos: [], motoristas: [], centros: [], ok: false });
  const [toast, setToast] = useState(null);
  const [menu, setMenu] = useState(false);

  const avisar = useCallback((msg, erro) => {
    setToast({ msg, erro }); clearTimeout(window.__t); window.__t = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  useEffect(() => {
    api.user().then(setUser);
    return api.onAuth(setUser);
  }, []);

  useEffect(() => {
    if (user === undefined) return;
    if (!user) { setPerfil(null); if (!PUBLICAS.includes(path)) router.replace('/login'); return; }
    setErroPerfil('');
    api.perfil(user.id).then((p) => { if (!p) setErroPerfil('Seu perfil não foi encontrado no banco.'); setPerfil(p); })
      .catch((e) => { setPerfil(null); setErroPerfil(e?.message || 'Erro ao carregar seu perfil.'); });
  }, [user]); // eslint-disable-line

  const recarregarBase = useCallback(async () => {
    const [veiculos, motoristas, centros] = await Promise.all([
      api.list('veiculos', { ordem: ['placa', true] }),
      api.list('motoristas', { ordem: ['nome', true] }),
      api.list('centros_custo', { ordem: ['nome', true] }),
    ]);
    setBase({ veiculos, motoristas, centros, ok: true });
  }, []);

  useEffect(() => { if (perfil?.ativo) recarregarBase().catch((e) => avisar(e.message, true)); }, [perfil, recarregarBase, avisar]);
  useEffect(() => setMenu(false), [path]);

  const podeLancar = perfil?.ativo && ['admin', 'lancador'].includes(perfil.papel);
  const admin = perfil?.ativo && perfil.papel === 'admin';
  const valor = { user, perfil, podeLancar, admin, base, recarregarBase, avisar };

  if (PUBLICAS.includes(path)) return <Ctx.Provider value={valor}>{children}{toast && <Toast t={toast} />}</Ctx.Provider>;
  if (user && erroPerfil && !perfil) return (
    <div className="aguarde">
      <div className="caixa">
        <Marca />
        <h1>Não consegui abrir sua conta</h1>
        <p>{erroPerfil}</p>
        <p className="mudo">Avise o administrador do sistema.</p>
        <button className="btn" onClick={() => api.sair()}>Sair</button>
      </div>
    </div>
  );
  if (user === undefined || (user && perfil === null && !DEMO)) return <div className="carregando">Carregando…</div>;
  if (!user) return <div className="carregando">Abrindo a tela de login…</div>;
  if (perfil && !perfil.ativo) return (
    <div className="aguarde">
      <div className="caixa">
        <Marca />
        <h1>Conta criada. Falta a liberação.</h1>
        <p>O administrador da frota precisa liberar seu acesso e definir o seu perfil. Assim que ele liberar, é só entrar de novo.</p>
        <button className="btn" onClick={() => api.sair()}>Sair</button>
      </div>
    </div>
  );

  return (
    <Ctx.Provider value={valor}>
      <div className="app">
        <aside className={menu ? 'lateral aberto' : 'lateral'}>
          <div className="topo-lateral"><Marca /></div>
          <nav>
            {MENU.map(([grupo, itens]) => {
              const vis = itens.filter(([, , req]) => !req || (req === 'admin' ? admin : podeLancar));
              if (!vis.length) return null;
              return (
                <div key={grupo} className="grupo">
                  <span>{grupo}</span>
                  {vis.map(([href, label]) => (
                    <Link key={href} href={href} className={path === href || (href !== '/' && path.startsWith(href)) ? 'ativo' : ''}>{label}</Link>
                  ))}
                </div>
              );
            })}
          </nav>
          <div className="quem">
            <b>{perfil?.nome}</b>
            {!PESSOAL && <span>{{ admin: 'Administrador', lancador: 'Lançador', leitor: 'Somente leitura' }[perfil?.papel]}</span>}
            {DEMO ? (
              <button className="lnk claro" onClick={() => { resetDemo(); location.reload(); }}>Recriar dados de exemplo</button>
            ) : (
              <button className="lnk claro" onClick={() => api.sair()}>Sair</button>
            )}
          </div>
        </aside>
        <div className="conteudo">
          <header className="barra">
            <button className="hamb" aria-label="Abrir menu" onClick={() => setMenu(!menu)}><i /><i /><i /></button>
            <Marca curta />
            {DEMO && <span className="demo">Modo demonstração: dados de exemplo</span>}
          </header>
          <main>{base.ok ? children : <div className="carregando">Carregando…</div>}</main>
        </div>
        {menu && <div className="veu" onClick={() => setMenu(false)} />}
      </div>
      {toast && <Toast t={toast} />}
    </Ctx.Provider>
  );
}

export function Marca({ curta }) {
  return (
    <span className={curta ? 'marca curta' : 'marca'}>
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 9.5 12.5 24 27 6.5" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /><circle cx="27" cy="6.5" r="3.4" fill="currentColor" /><path d="M5 27.5h22" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity=".45" /></svg>
      <span>Visio<em>Cash</em></span>
    </span>
  );
}

function Toast({ t }) { return <div className={t.erro ? 'toast erro' : 'toast'} role="status">{t.msg}</div>; }
