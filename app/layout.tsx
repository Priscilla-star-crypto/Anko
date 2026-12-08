import type {Metadata, Viewport} from 'next';
import {Plus_Jakarta_Sans} from 'next/font/google';
import './globals.css'; // Global styles

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Flashcards de Inglês (Estilo Anki)',
  description: 'Aplicativo web em arquivo HTML único para criar flashcards de inglês com imagens do Unsplash e exportar para o Anki.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Flashcards',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Flashcards de Inglês (Estilo Anki)',
    description: 'Aplicativo web em arquivo HTML único para criar flashcards de inglês com imagens do Unsplash e exportar para o Anki.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Flashcards de Inglês (Estilo Anki)',
    description: 'Aplicativo web em arquivo HTML único para criar flashcards de inglês com imagens do Unsplash e exportar para o Anki.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="pt-BR">
      <body className={plusJakartaSans.className} suppressHydrationWarning>{children}</body>
    </html>
  );
}
