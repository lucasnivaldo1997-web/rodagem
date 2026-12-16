-- Compras parceladas no cartão: cada parcela é uma linha, ligadas pelo compra_id
alter table public.gastos_pessoais add column if not exists parcela int, add column if not exists parcelas int, add column if not exists compra_id uuid, add column if not exists valor_compra numeric;
alter table public.despesas add column if not exists forma_pagamento text, add column if not exists parcela int, add column if not exists parcelas int, add column if not exists compra_id uuid, add column if not exists valor_compra numeric;
create index if not exists gasto_pessoal_compra on public.gastos_pessoais (compra_id);
create index if not exists despesa_compra on public.despesas (compra_id);
