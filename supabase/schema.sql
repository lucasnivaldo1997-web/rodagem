-- Rodagem: banco de dados da gestão de frota
-- Cole tudo no Supabase > SQL Editor > New query e clique em "Run".
-- Pode rodar de novo sem problema: os comandos usam "if not exists".

-- ========== Perfis de usuário ==========
create table if not exists public.perfis (
  id uuid primary key references auth.users on delete cascade,
  nome text,
  email text,
  papel text not null default 'leitor' check (papel in ('admin','lancador','leitor')),
  ativo boolean not null default false,
  criado_em timestamptz not null default now()
);

-- Papel do usuário logado (só conta se a conta estiver ativa)
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.perfis where id = auth.uid() and ativo
$$;

create or replace function public.pode_ler() returns boolean
language sql stable as $$ select public.meu_papel() is not null $$;

create or replace function public.pode_lancar() returns boolean
language sql stable as $$ select public.meu_papel() in ('admin','lancador') $$;

create or replace function public.e_admin() returns boolean
language sql stable as $$ select public.meu_papel() = 'admin' $$;

-- Toda conta nova vira um perfil. A primeira conta criada vira admin ativo;
-- as demais ficam aguardando o admin liberar.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare primeiro boolean;
begin
  select not exists (select 1 from public.perfis) into primeiro;
  insert into public.perfis (id, nome, email, papel, ativo)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)), new.email,
          case when primeiro then 'admin' else 'leitor' end, primeiro);
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.novo_usuario();

-- ========== Cadastros ==========
create table if not exists public.centros_custo (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  responsavel text,
  criado_em timestamptz not null default now()
);

create table if not exists public.veiculos (
  id uuid primary key default gen_random_uuid(),
  placa text not null unique,
  marca text,
  modelo text not null,
  ano int,
  tipo text,
  combustivel text,
  renavam text,
  chassi text,
  centro_custo_id uuid references public.centros_custo on delete set null,
  status text not null default 'Ativo',
  km_inicial numeric not null default 0,
  km_atual numeric not null default 0,
  meta_km_l numeric,
  venc_licenciamento date,
  venc_seguro date,
  obs text,
  criado_em timestamptz not null default now()
);

create table if not exists public.motoristas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf text,
  telefone text,
  cnh text,
  categoria text,
  validade_cnh date,
  centro_custo_id uuid references public.centros_custo on delete set null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ========== Lançamentos ==========
create table if not exists public.abastecimentos (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos on delete cascade,
  motorista_id uuid references public.motoristas on delete set null,
  data date not null,
  km numeric not null,
  litros numeric not null,
  valor numeric not null,
  combustivel text,
  posto text,
  tanque_cheio boolean not null default true,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos on delete cascade,
  motorista_id uuid references public.motoristas on delete set null,
  data date not null,
  km numeric,
  tipo text not null default 'Manutenção',
  categoria text,
  descricao text,
  fornecedor text,
  valor numeric not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists public.multas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos on delete cascade,
  motorista_id uuid references public.motoristas on delete set null,
  data date not null,
  infracao text not null,
  auto text,
  local text,
  valor numeric not null,
  pontos int,
  vencimento date,
  status text not null default 'A pagar',
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists public.lembretes (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos on delete cascade,
  servico text not null,
  intervalo_km numeric,
  intervalo_meses int,
  ultimo_km numeric,
  ultima_data date,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists public.checklists (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos on delete cascade,
  motorista_id uuid references public.motoristas on delete set null,
  data date not null,
  km numeric,
  itens jsonb not null default '{}'::jsonb,
  problemas int not null default 0,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

-- Índices para buscas rápidas com muitos veículos
create index if not exists abast_veic_data on public.abastecimentos (veiculo_id, data);
create index if not exists abast_data on public.abastecimentos (data);
create index if not exists desp_veic_data on public.despesas (veiculo_id, data);
create index if not exists desp_data on public.despesas (data);
create index if not exists multa_veic_data on public.multas (veiculo_id, data);
create index if not exists check_veic_data on public.checklists (veiculo_id, data);
create index if not exists lemb_veic on public.lembretes (veiculo_id);

-- Mantém o km atual do veículo sempre atualizado
create or replace function public.atualiza_km() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.km is not null then
    update public.veiculos set km_atual = greatest(km_atual, km_inicial, new.km) where id = new.veiculo_id;
  end if;
  return new;
end $$;

drop trigger if exists km_abast on public.abastecimentos;
create trigger km_abast after insert or update on public.abastecimentos for each row execute function public.atualiza_km();
drop trigger if exists km_desp on public.despesas;
create trigger km_desp after insert or update on public.despesas for each row execute function public.atualiza_km();
drop trigger if exists km_check on public.checklists;
create trigger km_check after insert or update on public.checklists for each row execute function public.atualiza_km();

create or replace function public.km_inicial_veiculo() returns trigger
language plpgsql as $$
begin
  new.km_atual := greatest(coalesce(new.km_atual,0), coalesce(new.km_inicial,0));
  new.placa := upper(replace(new.placa,' ',''));
  return new;
end $$;
drop trigger if exists veic_km_ini on public.veiculos;
create trigger veic_km_ini before insert or update on public.veiculos for each row execute function public.km_inicial_veiculo();

-- ========== Segurança (quem pode ver e mexer) ==========
-- Leitor: só vê. Lançador: vê, cria e edita. Admin: tudo, inclusive excluir e liberar usuários.
do $$
declare t text;
begin
  foreach t in array array['centros_custo','veiculos','motoristas','abastecimentos','despesas','multas','lembretes','checklists'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists ler on public.%I', t);
    execute format('drop policy if exists criar on public.%I', t);
    execute format('drop policy if exists editar on public.%I', t);
    execute format('drop policy if exists excluir on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.pode_ler())', t);
    execute format('create policy criar on public.%I for insert to authenticated with check (public.pode_lancar())', t);
    execute format('create policy editar on public.%I for update to authenticated using (public.pode_lancar()) with check (public.pode_lancar())', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (public.e_admin())', t);
  end loop;
end $$;

alter table public.perfis enable row level security;
drop policy if exists ver_perfis on public.perfis;
drop policy if exists admin_edita_perfis on public.perfis;
create policy ver_perfis on public.perfis for select to authenticated using (id = auth.uid() or public.pode_ler());
create policy admin_edita_perfis on public.perfis for update to authenticated using (public.e_admin()) with check (public.e_admin());

-- ========== Permissões de tabela ==========
-- Projetos novos do Supabase não liberam as tabelas automaticamente para usuários logados.
-- As regras acima (RLS) continuam decidindo o que cada perfil pode ver e mexer.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
-- Gastos pessoais (fora dos veículos). Só o próprio dono vê e mexe nos seus lançamentos.
create table if not exists public.gastos_pessoais (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  categoria text not null,
  descricao text,
  forma_pagamento text,
  valor numeric not null,
  obs text,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists gasto_pessoal_dono_data on public.gastos_pessoais (criado_por, data);
alter table public.gastos_pessoais enable row level security;
drop policy if exists dono on public.gastos_pessoais;
create policy dono on public.gastos_pessoais for all to authenticated
  using (criado_por = auth.uid()) with check (criado_por = auth.uid());
grant select, insert, update, delete on public.gastos_pessoais to authenticated;
-- Comprovantes (fotos), entradas de dinheiro e reserva (quanto guardei/retirei)
alter table public.gastos_pessoais add column if not exists comprovante text;
alter table public.despesas add column if not exists comprovante text;
alter table public.abastecimentos add column if not exists comprovante text;
alter table public.multas add column if not exists comprovante text;

create table if not exists public.entradas (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  tipo text not null,
  descricao text,
  valor numeric not null,
  comprovante text,
  obs text,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now()
);
create table if not exists public.reserva (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  tipo text not null,
  descricao text,
  valor numeric not null,
  obs text,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists entradas_dono_data on public.entradas (criado_por, data);
create index if not exists reserva_dono_data on public.reserva (criado_por, data);
alter table public.entradas enable row level security;
alter table public.reserva enable row level security;
drop policy if exists dono on public.entradas;
drop policy if exists dono on public.reserva;
create policy dono on public.entradas for all to authenticated using (criado_por = auth.uid()) with check (criado_por = auth.uid());
create policy dono on public.reserva for all to authenticated using (criado_por = auth.uid()) with check (criado_por = auth.uid());
grant select, insert, update, delete on public.entradas, public.reserva to authenticated;

-- Pasta privada de fotos: cada usuário só vê os próprios arquivos (pasta com o id dele)
insert into storage.buckets (id, name, public, file_size_limit)
values ('comprovantes', 'comprovantes', false, 10485760)
on conflict (id) do nothing;
drop policy if exists comprovantes_dono_ler on storage.objects;
drop policy if exists comprovantes_dono_enviar on storage.objects;
drop policy if exists comprovantes_dono_apagar on storage.objects;
create policy comprovantes_dono_ler on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy comprovantes_dono_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy comprovantes_dono_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);
-- Compras parceladas no cartão: cada parcela é uma linha, ligadas pelo compra_id
alter table public.gastos_pessoais add column if not exists parcela int, add column if not exists parcelas int, add column if not exists compra_id uuid, add column if not exists valor_compra numeric;
alter table public.despesas add column if not exists forma_pagamento text, add column if not exists parcela int, add column if not exists parcelas int, add column if not exists compra_id uuid, add column if not exists valor_compra numeric;
create index if not exists gasto_pessoal_compra on public.gastos_pessoais (compra_id);
create index if not exists despesa_compra on public.despesas (compra_id);
alter table public.despesas add column if not exists obs text;
-- Forma de pagamento no abastecimento (para o painel "Todos os gastos" e a conferência do cartão)
alter table public.abastecimentos add column if not exists forma_pagamento text;
