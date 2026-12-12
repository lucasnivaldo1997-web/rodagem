'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/backend';
import { Marca } from '@/components/App';

export default function NovaSenha() {
  const router = useRouter();
  const [s, setS] = useState('');
  const [erro, setErro] = useState('');
  async function enviar(e) {
    e.preventDefault(); setErro('');
    if (s.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    try { await api.novaSenha(s); router.replace('/'); } catch (e2) { setErro(e2.message); }
  }
  return (
    <div className="aguarde">
      <form className="caixa" onSubmit={enviar}>
        <Marca />
        <h1>Criar nova senha</h1>
        <label className="campo">Nova senha<input type="password" value={s} onChange={(e) => setS(e.target.value)} autoComplete="new-password" required /></label>
        {erro && <p className="tag perigo" style={{ whiteSpace: 'normal' }}>{erro}</p>}
        <button className="btn pri">Salvar senha</button>
      </form>
    </div>
  );
}
