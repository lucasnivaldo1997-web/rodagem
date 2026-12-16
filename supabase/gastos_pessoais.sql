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
