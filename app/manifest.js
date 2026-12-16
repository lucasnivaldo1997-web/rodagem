// Deixa o site "instalável" no celular: vira um ícone na tela inicial e abre em tela cheia
export default function manifest() {
  return {
    name: 'VisioCash',
    short_name: 'VisioCash',
    description: 'Seu dinheiro, gastos e veículos num só painel',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0b3b38',
    theme_color: '#0b3b38',
    lang: 'pt-BR',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Novo gasto pessoal', url: '/meus-gastos?novo=1' },
      { name: 'Novo abastecimento', url: '/abastecimentos?novo=1' },
    ],
  };
}
