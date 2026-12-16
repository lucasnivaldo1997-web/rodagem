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
          <h1>{PESSOAL ? <>Enxergue para onde vai <b>cada real.</b></> : <>A frota inteira, <b>em um só lugar.</b></>}</h1>
          <p>{PESSOAL ? 'Casa, faculdade, cartão, Pix, carro e moto num só painel: o que entrou, o que saiu, parcelas, comprovantes e avisos antes de vencer.' : 'Abastecimentos, manutenções, multas, checklists e custos por veículo e centro de custo, com avisos antes de vencer.'}</p>
        </div>
        <svg className="estrada" viewBox="0 0 520 170" aria-hidden="true">
          {[[20, 70], [90, 100], [160, 60], [230, 120], [300, 95], [370, 140]].map(([x, h]) => <rect key={x} x={x} y={160 - h} width="44" height={h} rx="8" fill="#13524d" />)}
          <path d="M42 118 L112 92 L182 126 L252 64 L322 80 L392 30 L470 12" stroke="#7fe3c6" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="470" cy="12" r="9" fill="#f2b84b" />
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
