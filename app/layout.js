import App from '@/components/App';
import './globals.css';

export const metadata = {
  title: 'Rodagem | Gestão de frota',
  description: 'Controle de veículos, abastecimentos, manutenções, multas e custos da frota.',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a2540' };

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
