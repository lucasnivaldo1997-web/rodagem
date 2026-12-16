-- Forma de pagamento no abastecimento (para o painel "Todos os gastos" e a conferência do cartão)
alter table public.abastecimentos add column if not exists forma_pagamento text;
