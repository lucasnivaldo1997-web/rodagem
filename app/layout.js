import App from '@/components/App';
import './globals.css';

export const metadata = {
  title: 'VisioCash',
  description: 'Seu dinheiro, gastos e veículos num só painel.',
  appleWebApp: { capable: true, title: 'VisioCash', statusBarStyle: 'black' },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b3b38' };

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400;600;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <App>{children}</App>
      </body>
    </html>
  );
}
