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
