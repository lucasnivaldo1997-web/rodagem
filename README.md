# Rodagem: gestão de frota

Sistema web para controlar a frota da empresa: veículos, motoristas, abastecimentos (com consumo km/l e custo por km), gastos e manutenções, lembretes por km ou data, multas, checklists, painel com avisos e relatórios por veículo, centro de custo, mês e motorista. Exporta tudo para planilha e importa cadastros em massa por CSV.

Perfis de acesso:

| Perfil | O que pode fazer |
|---|---|
| Administrador | Tudo, inclusive excluir registros e liberar usuários |
| Lançador | Ver tudo, cadastrar e editar |
| Somente leitura | Ver painel, listas e relatórios |

A primeira conta criada vira administrador automaticamente. As próximas ficam aguardando liberação na tela **Usuários**.

## Como colocar no ar (uma vez só)

### 1. Banco de dados (Supabase)
1. Entre em https://supabase.com e clique em **New project**. Dê o nome `rodagem`, crie uma senha do banco (guarde com você) e escolha a região **South America (São Paulo)**.
2. Quando o projeto terminar de criar, abra **SQL Editor** > **New query**, cole todo o conteúdo do arquivo `supabase/schema.sql` e clique em **Run**.
3. Em **Authentication** > **URL Configuration**, coloque o endereço do site (da Vercel) em **Site URL** depois do passo 2.
4. Em **Project Settings** > **API**, copie o **Project URL** e a chave **anon public**. Elas vão na Vercel, não precisam ser enviadas para ninguém.

### 2. Site (Vercel)
1. Entre em https://vercel.com, clique em **Add New** > **Project** e importe o repositório `rodagem`.
2. Em **Environment Variables**, adicione:
   - `NEXT_PUBLIC_SUPABASE_URL` = o Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = a chave anon public
3. Clique em **Deploy**. Em um ou dois minutos o site fica no ar em um endereço `.vercel.app`.

### 3. Primeiro acesso
1. Abra o site, clique em **Criar uma conta** e confirme o e-mail. Essa conta é a do administrador.
2. Cadastre os centros de custo, depois importe os veículos pela tela **Importar planilha**.
3. Mande o endereço para as outras pessoas criarem a conta e libere cada uma em **Usuários**.

## Modo demonstração
Sem as duas variáveis acima, o site abre em modo demonstração, com dados de exemplo salvos só no navegador. Serve para conhecer as telas.

## Rodar no computador (opcional, para desenvolvedores)
```
npm install
npm run dev
```
