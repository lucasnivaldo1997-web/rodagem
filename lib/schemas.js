// Campos de cada cadastro: usados nos formulários, nas listas, na exportação e na importação
import { hoje, somaMeses } from './calc';
const proximoMes = () => somaMeses(hoje().slice(0, 7) + '-15', 1).slice(0, 7);
import { PESSOAL } from './config';

export const COMBUSTIVEIS = ['Gasolina', 'Etanol', 'Diesel', 'Diesel S10', 'GNV', 'Elétrico'];
export const CATEGORIAS = ['Troca de óleo', 'Pneus', 'Revisão', 'Freios', 'Suspensão', 'Elétrica', 'Funilaria e pintura', 'Peças', 'Mão de obra', 'Lavagem', 'Estacionamento', 'Pedágio', 'Seguro', 'IPVA', 'Licenciamento', 'Guincho', 'Outros'];

const veic = { k: 'veiculo_id', l: 'Veículo', t: 'veiculo', req: true };
const mot = { k: 'motorista_id', l: 'Motorista', t: 'motorista' };
const data = { k: 'data', l: 'Data', t: 'date', req: true, def: hoje };
// Parcelamento no cartão: só aparece ao escolher "Crédito" e só ao lançar (não ao editar)
const ehCredito = (v) => v.forma_pagamento === 'Crédito';
const parcelamento = [
  { k: 'parcelas', l: 'Em quantas vezes?', t: 'int', def: 1, se: ehCredito, soNovo: true },
  { k: 'primeira_parcela', l: 'Mês da fatura (1ª parcela)', t: 'mes', def: proximoMes, se: ehCredito, soNovo: true, virtual: true },
  { k: 'parcela', l: 'Parcela', t: 'parcela', so: true, lista: true },
];
const foto = { k: 'comprovante', l: 'Comprovante (foto)', lc: 'Anexo', t: 'foto', lista: true };

export const CATEGORIAS_PESSOAIS = ['Mercado', 'Alimentação fora', 'Moradia', 'Contas (luz, água, internet)', 'Celular', 'Transporte', 'Saúde', 'Farmácia', 'Cuidados pessoais (cabelo, barba)', 'Educação', 'Lazer', 'Roupas', 'Assinaturas', 'Presentes', 'Cartão de crédito', 'Empréstimos', 'Impostos', 'Investimentos', 'Outros'];
export const TIPOS_ENTRADA = ['Salário', 'Adiantamento', '13º salário', 'Férias', 'Hora extra', 'Renda extra', 'Reembolso', 'Presente', 'Outros'];
// "Saldo atual" corrige o total guardado para o valor informado (útil para atualizar de vez em quando)
export const TIPOS_RESERVA = ['Guardei', 'Retirei', 'Rendimento', 'Saldo atual'];
export const FORMAS_PAGAMENTO = ['Pix', 'Débito', 'Crédito', 'Dinheiro', 'Boleto', 'Transferência'];

export const TABELAS = {
  gastos_pessoais: {
    titulo: 'Meus gastos', singular: 'gasto pessoal', ordem: ['data', false], periodo: true, futuro: true,
    campos: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: hoje, lista: true },
      { k: 'categoria', l: 'Categoria', t: 'select', o: CATEGORIAS_PESSOAIS, req: true, lista: true },
      { k: 'descricao', l: 'Descrição', ph: 'Ex.: compra do mês', lista: true },
      { k: 'forma_pagamento', l: 'Forma de pagamento', lc: 'Pagamento', t: 'select', o: FORMAS_PAGAMENTO, lista: true },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true, lista: true },
      ...parcelamento,
      { k: 'comprovante', l: 'Comprovante (foto)', lc: 'Anexo', t: 'foto', lista: true },
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  entradas: {
    titulo: 'Entradas', singular: 'entrada', fem: true, ordem: ['data', false], periodo: true,
    campos: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: hoje, lista: true },
      { k: 'tipo', l: 'Tipo', t: 'select', o: TIPOS_ENTRADA, req: true, lista: true },
      { k: 'descricao', l: 'Descrição', ph: 'Ex.: salário de janeiro', lista: true },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true, lista: true },
      { k: 'comprovante', l: 'Comprovante (foto)', lc: 'Anexo', t: 'foto' },
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  reserva: {
    titulo: 'Dinheiro guardado', singular: 'movimento', ordem: ['data', false], periodo: true, semTotal: true,
    campos: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: hoje, lista: true },
      { k: 'tipo', l: 'O que aconteceu', t: 'select', o: TIPOS_RESERVA, req: true, lista: true },
      { k: 'descricao', l: 'Descrição', ph: 'Ex.: poupança, caixinha do banco', lista: true },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true, lista: true },
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  veiculos: {
    titulo: 'Veículos', singular: 'veículo', ordem: ['placa', true],
    campos: [
      { k: 'placa', l: 'Placa', req: true, up: true, ph: 'ABC1D23', lista: true },
      { k: 'marca', l: 'Marca', ph: 'Fiat' },
      { k: 'modelo', l: 'Modelo', req: true, ph: 'Strada 1.3', lista: true },
      { k: 'ano', l: 'Ano', t: 'int' },
      { k: 'tipo', l: 'Tipo', t: 'select', o: ['Carro', 'Utilitário', 'Caminhonete', 'Van', 'Caminhão', 'Moto', 'Máquina', 'Outro'], lista: true },
      { k: 'combustivel', l: 'Combustível', t: 'select', o: ['Flex', ...COMBUSTIVEIS] },
      { k: 'centro_custo_id', l: 'Centro de custo', t: 'centro', lista: true },
      { k: 'status', l: 'Situação', t: 'select', o: ['Ativo', 'Em manutenção', 'Reserva', 'Inativo'], def: 'Ativo', lista: true },
      { k: 'km_inicial', l: 'Km no cadastro', t: 'num', req: true, def: 0 },
      { k: 'km_atual', l: 'Km atual', t: 'num', so: true, lista: true },
      { k: 'meta_km_l', l: 'Meta de consumo (km/l)', t: 'num' },
      { k: 'renavam', l: 'Renavam' },
      { k: 'chassi', l: 'Chassi' },
      { k: 'venc_licenciamento', l: 'Vencimento do licenciamento', t: 'date' },
      { k: 'venc_seguro', l: 'Vencimento do seguro', t: 'date' },
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  motoristas: {
    titulo: 'Motoristas', singular: 'motorista', ordem: ['nome', true],
    campos: [
      { k: 'nome', l: 'Nome', req: true, lista: true },
      { k: 'cpf', l: 'CPF' },
      { k: 'telefone', l: 'Telefone', lista: true },
      { k: 'cnh', l: 'Nº da CNH' },
      { k: 'categoria', l: 'Categoria CNH', t: 'select', o: ['', 'A', 'B', 'AB', 'C', 'D', 'E', 'AC', 'AD', 'AE'], lista: true },
      { k: 'validade_cnh', l: 'Validade da CNH', t: 'date', lista: true },
      { k: 'centro_custo_id', l: 'Centro de custo', t: 'centro', lista: true },
      { k: 'ativo', l: 'Ativo', t: 'bool', def: true },
    ],
  },
  abastecimentos: {
    titulo: 'Abastecimentos', singular: 'abastecimento', ordem: ['data', false], periodo: true,
    campos: [
      data, veic, mot,
      { k: 'km', l: 'Km no hodômetro', t: 'num', req: true, lista: true },
      { k: 'litros', l: 'Litros', t: 'num', req: true, lista: true },
      { k: 'valor', l: 'Valor total (R$)', t: 'money', req: true, lista: true },
      { k: 'combustivel', l: 'Combustível', t: 'select', o: COMBUSTIVEIS },
      { k: 'posto', l: 'Posto' },
      { k: 'forma_pagamento', l: 'Forma de pagamento', lc: 'Pagamento', t: 'select', o: FORMAS_PAGAMENTO, lista: true },
      { k: 'tanque_cheio', l: 'Encheu o tanque', t: 'bool', def: true },
      foto,
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  despesas: {
    titulo: 'Gastos e manutenções', singular: 'gasto', ordem: ['data', false], periodo: true, futuro: true,
    campos: [
      data, veic, mot,
      { k: 'km', l: 'Km no hodômetro', t: 'num' },
      { k: 'tipo', l: 'Tipo', t: 'select', o: ['Manutenção', 'Despesa'], lista: true },
      { k: 'categoria', l: 'Categoria', t: 'select', o: CATEGORIAS, lista: true },
      { k: 'descricao', l: 'Descrição', ph: 'Ex.: troca de óleo e filtro' },
      { k: 'fornecedor', l: 'Fornecedor / oficina', lista: true },
      { k: 'forma_pagamento', l: 'Forma de pagamento', lc: 'Pagamento', t: 'select', o: FORMAS_PAGAMENTO },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true, lista: true },
      ...parcelamento,
      foto,
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  multas: {
    titulo: 'Multas', singular: 'multa', fem: true, ordem: ['data', false], periodo: true,
    campos: [
      { ...data, l: 'Data da infração' }, veic, mot,
      { k: 'infracao', l: 'Infração', req: true, ph: 'Ex.: excesso de velocidade até 20%', lista: true },
      { k: 'auto', l: 'Nº do auto de infração' },
      { k: 'local', l: 'Local' },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true, lista: true },
      { k: 'pontos', l: 'Pontos', t: 'select', o: ['', '3', '4', '5', '7'] },
      { k: 'vencimento', l: 'Vencimento', t: 'date', lista: true },
      { k: 'status', l: 'Situação', t: 'select', o: ['A pagar', 'Paga', 'Em recurso', 'Condutor indicado', 'Cancelada'], def: 'A pagar', lista: true },
      foto,
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  checklists: {
    titulo: 'Checklists', singular: 'checklist', ordem: ['data', false], periodo: true,
    campos: [
      data, veic, mot,
      { k: 'km', l: 'Km no hodômetro', t: 'num', lista: true },
      { k: 'itens', l: 'Itens verificados', t: 'itens' },
      { k: 'problemas', l: 'Problemas', t: 'int', so: true, lista: true },
      { k: 'obs', l: 'Observações', t: 'text' },
    ],
  },
  centros_custo: {
    titulo: 'Centros de custo', singular: 'centro de custo', ordem: ['nome', true],
    campos: [
      { k: 'nome', l: 'Nome', req: true, lista: true, ph: 'Ex.: Comercial, Obra Centro, Filial Sul' },
      { k: 'responsavel', l: 'Responsável', lista: true },
    ],
  },
};

// No modo pessoal, tira os campos de motorista e centro de custo
if (PESSOAL) for (const t of Object.values(TABELAS)) t.campos = t.campos.filter((c) => c.t !== 'motorista' && c.t !== 'centro');
