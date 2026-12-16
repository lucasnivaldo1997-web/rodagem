'use client';
// Camada de dados: usa o Supabase quando as chaves estão configuradas.
// Sem chaves, roda em "modo demonstração" com dados de exemplo salvos no navegador.
import { createClient } from '@supabase/supabase-js';
import { gerarDemo } from './demo';

// Endereço do banco e chave pública (publishable). Essa chave é feita para ficar no site:
// quem protege os dados são as regras de acesso (RLS) do banco. Nunca coloque aqui a chave secreta.
const URL = 'https://spbibmolvcdczchsnday.supabase.co';
const KEY = 'sb_publishable_0oOOdYEcVj2eUAp5hdPH4Q_P0wckTPL';
export const DEMO = !URL || !KEY;

let sb = null;
if (!DEMO) sb = createClient(URL, KEY);

// ---------- modo demonstração ----------
const LK = 'rodagem-demo-v1';
let mem = null;
function demoDb() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(LK)); } catch { mem = null; }
  if (!mem) { mem = gerarDemo(); salvaDemo(); }
  return mem;
}
function salvaDemo() { try { localStorage.setItem(LK, JSON.stringify(mem)); } catch {} }
export function resetDemo() { mem = gerarDemo(); salvaDemo(); }
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
const DEMO_USER = { id: 'demo-admin', email: 'demo@rodagem.app' };

function aplicaFiltro(rows, filtros = []) {
  return rows.filter((r) => filtros.every(([c, op, v]) => {
    const x = r[c];
    if (op === 'eq') return x === v;
    if (op === 'gte') return x != null && x >= v;
    if (op === 'lte') return x != null && x <= v;
    if (op === 'in') return v.includes(x);
    return true;
  }));
}
function kmDemo(row) {
  if (row.veiculo_id && row.km) {
    const v = mem.veiculos.find((x) => x.id === row.veiculo_id);
    if (v) v.km_atual = Math.max(Number(v.km_atual) || 0, Number(v.km_inicial) || 0, Number(row.km));
  }
}

// ---------- API usada pelas telas ----------
export const api = {
  async user() {
    if (DEMO) return DEMO_USER;
    const { data } = await sb.auth.getSession();
    return data.session?.user || null;
  },
  onAuth(cb) {
    if (DEMO) return () => {};
    const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s?.user || null));
    return () => data.subscription.unsubscribe();
  },
  async entrar(email, senha) {
    if (DEMO) return;
    const { error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
  },
  async cadastrar(email, senha, nome) {
    if (DEMO) return;
    const { error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome }, emailRedirectTo: location.origin } });
    if (error) throw new Error(error.message);
  },
  async esqueciSenha(email) {
    if (DEMO) return;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/senha' });
    if (error) throw new Error(error.message);
  },
  async novaSenha(senha) {
    if (DEMO) return;
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) throw new Error(error.message);
  },
  async sair() { if (!DEMO) await sb.auth.signOut(); },
  async perfil(id) {
    if (DEMO) return { id, nome: 'Demonstração', email: DEMO_USER.email, papel: 'admin', ativo: true };
    const { data, error } = await sb.from('perfis').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },

  // Busca todas as linhas (de 1000 em 1000) com filtros simples
  async list(tabela, { filtros = [], ordem = null } = {}) {
    if (DEMO) {
      let rows = aplicaFiltro(demoDb()[tabela] || [], filtros);
      if (ordem) rows = [...rows].sort((a, b) => (a[ordem[0]] > b[ordem[0]] ? 1 : -1) * (ordem[1] === false ? -1 : 1));
      return rows.map((r) => ({ ...r }));
    }
    const todos = [];
    for (let de = 0; ; de += 1000) {
      let q = sb.from(tabela).select('*').range(de, de + 999);
      for (const [c, op, v] of filtros) q = q[op](c, v);
      if (ordem) q = q.order(ordem[0], { ascending: ordem[1] !== false });
      const { data, error } = await q;
      if (error) throw new Error(traduzErro(error));
      todos.push(...data);
      if (data.length < 1000) break;
    }
    return todos;
  },
  async insert(tabela, linhas) {
    const arr = Array.isArray(linhas) ? linhas : [linhas];
    if (DEMO) {
      const db = demoDb();
      const novos = arr.map((r) => ({ id: uid(), criado_em: new Date().toISOString(), ...r }));
      if (tabela === 'veiculos') novos.forEach((v) => { v.placa = String(v.placa).toUpperCase().replace(/\s/g, ''); v.km_atual = Math.max(Number(v.km_atual) || 0, Number(v.km_inicial) || 0); });
      (db[tabela] ||= []).push(...novos); novos.forEach(kmDemo); salvaDemo();
      return novos;
    }
    const out = [];
    for (let i = 0; i < arr.length; i += 500) {
      const { data, error } = await sb.from(tabela).insert(arr.slice(i, i + 500)).select();
      if (error) throw new Error(traduzErro(error));
      out.push(...data);
    }
    return out;
  },
  async update(tabela, id, patch) {
    if (DEMO) {
      const db = demoDb(); const i = db[tabela].findIndex((r) => r.id === id);
      db[tabela][i] = { ...db[tabela][i], ...patch };
      if (tabela === 'veiculos') db[tabela][i].km_atual = Math.max(Number(db[tabela][i].km_atual) || 0, Number(db[tabela][i].km_inicial) || 0);
      kmDemo(db[tabela][i]); salvaDemo(); return db[tabela][i];
    }
    const { data, error } = await sb.from(tabela).update(patch).eq('id', id).select().maybeSingle();
    if (error) throw new Error(traduzErro(error));
    if (!data) throw new Error('Você não tem permissão para alterar este registro.');
    return data;
  },
  // Comprovantes: foto reduzida (até 1600 px, JPEG) numa pasta privada do usuário
  async enviarFoto(arquivo) {
    if (DEMO) throw new Error('Fotos não funcionam no modo demonstração.');
    const u = await api.user();
    if (!u) throw new Error('Entre novamente para enviar a foto.');
    const corpo = arquivo.type.startsWith('image/') ? await reduzImagem(arquivo) : arquivo;
    const ext = corpo.type === 'application/pdf' ? 'pdf' : 'jpg';
    const caminho = `${u.id}/${Date.now()}-${uid().slice(0, 8)}.${ext}`;
    const { error } = await sb.storage.from('comprovantes').upload(caminho, corpo, { contentType: corpo.type });
    if (error) throw new Error('Não foi possível enviar a foto: ' + error.message);
    return caminho;
  },
  async linkFoto(caminho) {
    const { data, error } = await sb.storage.from('comprovantes').createSignedUrl(caminho, 3600);
    if (error) throw new Error('Não foi possível abrir o comprovante.');
    return data.signedUrl;
  },
  async apagarFoto(caminho) {
    if (!DEMO && caminho) await sb.storage.from('comprovantes').remove([caminho]);
  },
  async updateOnde(tabela, coluna, valor, patch) {
    if (DEMO) { const db = demoDb(); db[tabela] = db[tabela].map((r) => (r[coluna] === valor ? { ...r, ...patch } : r)); salvaDemo(); return; }
    const { error } = await sb.from(tabela).update(patch).eq(coluna, valor);
    if (error) throw new Error(traduzErro(error));
  },
  async removeOnde(tabela, coluna, valor) {
    if (DEMO) { const db = demoDb(); db[tabela] = db[tabela].filter((r) => r[coluna] !== valor); salvaDemo(); return; }
    const { error, count } = await sb.from(tabela).delete({ count: 'exact' }).eq(coluna, valor);
    if (error) throw new Error(traduzErro(error));
    if (count === 0) throw new Error('Só o administrador pode excluir registros.');
  },
  async remove(tabela, id) {
    if (DEMO) { const db = demoDb(); db[tabela] = db[tabela].filter((r) => r.id !== id); salvaDemo(); return; }
    const { error, count } = await sb.from(tabela).delete({ count: 'exact' }).eq('id', id);
    if (error) throw new Error(traduzErro(error));
    if (count === 0) throw new Error('Só o administrador pode excluir registros.');
  },
};

function traduzErro(e) {
  const m = e?.message || String(e);
  if (/duplicate key.*placa/i.test(m)) return 'Já existe um veículo com essa placa.';
  if (/duplicate key/i.test(m)) return 'Esse registro já existe.';
  if (/row-level security/i.test(m)) return 'Você não tem permissão para isso. Peça ao administrador.';
  if (/violates foreign key/i.test(m)) return 'Esse item está ligado a outros registros.';
  return m;
}

// Diminui a foto para economizar espaço (o plano grátis tem 1 GB)
async function reduzImagem(arquivo, max = 1600) {
  try {
    const img = await createImageBitmap(arquivo);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
    return blob || arquivo;
  } catch { return arquivo; }
}
