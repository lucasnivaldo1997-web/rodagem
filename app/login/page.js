'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, DEMO } from '@/lib/backend';
import { Marca, useApp } from '@/components/App';
import { PESSOAL } from '@/lib/config';

export default function Login() {
  const router = useRouter();
  const { user } = useApp();
  const [modo, setModo] = useState('entrar');
  const [f, setF] = useState({ nome: '', email: '', senha: '' });
  const [msg, setMsg] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => { if (user) router.replace('/'); }, [user, router]);

  async function enviar(e) {
    e.preventDefault(); setErro(''); setMsg(''); setEnviando(true);
    try {
      if (modo === 'entrar') { await api.entrar(f.email.trim(), f.senha); router.replace('/'); }
      else if (modo === 'criar') {
        if (f.senha.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        await api.cadastrar(f.email.trim(), f.senha, f.nome.trim());
        setMsg('Conta criada. Confira seu e-mail para confirmar o cadastro. Depois, o administrador libera o seu acesso.');
        setModo('entrar');
      } else {
        await api.esqueciSenha(f.email.trim());
        setMsg('Se esse e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.');
        setModo('entrar');
      }
    } catch (e2) { setErro(e2.message); } finally { setEnviando(false); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="login">
      <section className="lado">
        <Marca />
        <div>
          <h1>{PESSOAL ? <>Quanto custa o seu carro, <b>na ponta do lápis.</b></> : <>A frota inteira, <b>em um só lugar.</b></>}</h1>
          <p>{PESSOAL ? 'Abastecimentos, manutenções, multas e documentos de cada veículo, com consumo, custo por km e avisos antes de vencer.' : 'Abastecimentos, manutenções, multas, checklists e custos por veículo e centro de custo, com avisos antes de vencer.'}</p>
        </div>
        <svg className="estrada" viewBox="0 0 520 170" aria-hidden="true">
          <path d="M0 150 C 140 150, 200 40, 520 30" stroke="#123457" strokeWidth="44" fill="none" />
          <path d="M0 150 C 140 150, 200 40, 520 30" stroke="#8fd3ff" strokeWidth="3" strokeDasharray="18 16" fill="none" />
          <g transform="translate(300 52) rotate(-12)">
            <rect x="0" y="-26" width="86" height="30" rx="8" fill="#ff5c8a" />
            <rect x="16" y="-42" width="46" height="20" rx="6" fill="#ff5c8a" />
            <rect x="22" y="-38" width="16" height="12" rx="2" fill="#0a2540" opacity=".5" />
            <rect x="42" y="-38" width="16" height="12" rx="2" fill="#0a2540" opacity=".5" />
            <circle cx="20" cy="6" r="9" fill="#fff" /><circle cx="68" cy="6" r="9" fill="#fff" />
          </g>
        </svg>
      </section>
      <form onSubmit={enviar}>
        <h2>{modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Esqueci minha senha'}</h2>
        {DEMO && <p className="dica">Modo demonstração: o banco ainda não está ligado. <a href="/">Abrir o sistema com dados de exemplo</a>.</p>}
        {msg && <p className="dica">{msg}</p>}
        {modo === 'criar' && <label className="campo">Seu nome<input required value={f.nome} onChange={set('nome')} autoComplete="name" /></label>}
        <label className="campo">E-mail<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>
        {modo !== 'esqueci' && <label className="campo">Senha<input type="password" required value={f.senha} onChange={set('senha')} autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} /></label>}
        {erro && <p className="tag perigo" role="alert" style={{ whiteSpace: 'normal' }}>{erro}</p>}
        <button className="btn pri" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Enviar link'}</button>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {modo !== 'entrar' ? <button type="button" className="lnk" onClick={() => setModo('entrar')}>Voltar para entrar</button> : (PESSOAL ? <span /> : <button type="button" className="lnk" onClick={() => setModo('criar')}>Criar uma conta</button>)}
          {modo === 'entrar' && <button type="button" className="lnk" onClick={() => setModo('esqueci')}>Esqueci a senha</button>}
        </div>
      </form>
    </div>
  );
}
