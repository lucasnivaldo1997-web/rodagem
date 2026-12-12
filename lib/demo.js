// Dados de exemplo para o modo demonstração (não vão para o banco real)
import { ITENS_CHECKLIST } from './calc';

const pad = (x) => String(x).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function gerarDemo() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  let k = 0;
  const id = (p) => `${p}-${++k}`;

  const centros = ['Operações', 'Comercial', 'Logística', 'Manutenção predial'].map((nome) => ({ id: id('cc'), nome }));
  const modelos = [
    ['Fiat', 'Strada 1.3', 'Utilitário', 'Flex', 13.5], ['Volkswagen', 'Saveiro 1.6', 'Utilitário', 'Flex', 12],
    ['Fiat', 'Mobi 1.0', 'Carro', 'Flex', 15], ['Renault', 'Kwid 1.0', 'Carro', 'Flex', 15.5],
    ['Chevrolet', 'S10 2.8', 'Caminhonete', 'Diesel', 10], ['Toyota', 'Hilux 2.8', 'Caminhonete', 'Diesel', 9.5],
    ['Mercedes-Benz', 'Accelo 1016', 'Caminhão', 'Diesel', 6], ['Honda', 'CG 160', 'Moto', 'Gasolina', 38],
  ];
  const letras = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const hojeD = new Date();
  const veiculos = Array.from({ length: 24 }, (_, i) => {
    const [marca, modelo, tipo, combustivel, kml] = pick(modelos);
    const km = Math.round(20000 + rnd() * 90000);
    const lic = new Date(hojeD); lic.setDate(lic.getDate() + Math.round(rnd() * 200 - 20));
    return {
      id: id('v'), placa: `${pick(letras)}${pick(letras)}${pick(letras)}${Math.floor(rnd() * 10)}${pick(letras)}${pad(Math.floor(rnd() * 100))}`,
      marca, modelo, ano: 2018 + Math.floor(rnd() * 7), tipo, combustivel, centro_custo_id: pick(centros).id,
      status: i === 23 ? 'Em manutenção' : 'Ativo', km_inicial: km, km_atual: km, meta_km_l: kml,
      venc_licenciamento: ymd(lic), _kml: kml,
    };
  });
  const nomes = ['Carlos Souza', 'Ana Ribeiro', 'José Lima', 'Marcos Pereira', 'Fernanda Alves', 'Paulo Santos', 'Rafael Costa', 'Juliana Rocha', 'Bruno Martins', 'Luciana Dias', 'André Gomes', 'Patrícia Melo'];
  const motoristas = nomes.map((nome, i) => {
    const v = new Date(hojeD); v.setDate(v.getDate() + (i === 2 ? 12 : i === 5 ? -8 : 200 + i * 30));
    return { id: id('m'), nome, telefone: `(11) 9${Math.floor(1000 + rnd() * 8999)}-${Math.floor(1000 + rnd() * 8999)}`, cnh: String(Math.floor(1e10 + rnd() * 9e10)), categoria: pick(['B', 'AB', 'C', 'D']), validade_cnh: ymd(v), centro_custo_id: pick(centros).id, ativo: true };
  });

  const abastecimentos = [], despesas = [], multas = [], checklists = [], lembretes = [];
  const inicio = new Date(hojeD); inicio.setMonth(inicio.getMonth() - 5); inicio.setDate(1);
  for (const v of veiculos) {
    let km = v.km_inicial;
    const preco = v.combustivel === 'Diesel' ? 6.1 : v.combustivel === 'Gasolina' ? 6.3 : 5.9;
    const mot = pick(motoristas).id;
    for (let d = new Date(inicio); d <= hojeD; d.setDate(d.getDate() + 6 + Math.floor(rnd() * 6))) {
      const litros = Math.round((v.tipo === 'Moto' ? 9 : v.tipo === 'Caminhão' ? 110 : 40) * (0.7 + rnd() * 0.3) * 100) / 100;
      km += Math.round(litros * v._kml * (0.85 + rnd() * 0.25));
      abastecimentos.push({ id: id('a'), veiculo_id: v.id, motorista_id: mot, data: ymd(d), km, litros, valor: Math.round(litros * preco * (0.97 + rnd() * 0.06) * 100) / 100, combustivel: v.combustivel === 'Flex' ? 'Gasolina' : v.combustivel, posto: pick(['Posto Shell Centro', 'Ipiranga Rod. 101', 'BR Mania Av. Brasil', 'Posto São Jorge']), tanque_cheio: rnd() > 0.1 });
      if (rnd() < 0.1) despesas.push({ id: id('d'), veiculo_id: v.id, motorista_id: mot, data: ymd(d), km, tipo: rnd() < 0.7 ? 'Manutenção' : 'Despesa', categoria: pick(['Troca de óleo', 'Pneus', 'Revisão', 'Freios', 'Lavagem', 'Pedágio', 'Estacionamento']), descricao: '', fornecedor: pick(['Auto Center Silva', 'Oficina do Zé', 'Concessionária']), valor: Math.round(80 + rnd() * 1200) });
      if (rnd() < 0.025) { const venc = new Date(d); venc.setDate(venc.getDate() + 40); multas.push({ id: id('mu'), veiculo_id: v.id, motorista_id: mot, data: ymd(d), infracao: pick(['Excesso de velocidade até 20%', 'Estacionar em local proibido', 'Avançar sinal vermelho', 'Uso de celular ao dirigir']), auto: 'A' + Math.floor(rnd() * 1e8), local: 'Av. Principal', valor: pick([130.16, 195.23, 293.47]), pontos: pick([4, 5, 7]), vencimento: ymd(venc), status: venc < hojeD ? pick(['Paga', 'Paga', 'A pagar']) : 'A pagar' }); }
      if (rnd() < 0.08) { const itens = Object.fromEntries(ITENS_CHECKLIST.map((it) => [it, rnd() < 0.06 ? 'Problema' : 'OK'])); checklists.push({ id: id('c'), veiculo_id: v.id, motorista_id: mot, data: ymd(d), km, itens, problemas: Object.values(itens).filter((x) => x === 'Problema').length, obs: '' }); }
    }
    v.km_atual = km;
    const ultimoOleo = km - Math.round(rnd() * 11000);
    lembretes.push({ id: id('l'), veiculo_id: v.id, servico: 'Troca de óleo e filtro', intervalo_km: 10000, intervalo_meses: 6, ultimo_km: ultimoOleo, ultima_data: ymd(inicio), ativo: true });
    delete v._kml;
  }
  return { centros_custo: centros, veiculos, motoristas, abastecimentos, despesas, multas, checklists, lembretes };
}
