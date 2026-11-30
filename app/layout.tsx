import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Hoziana',
  description:
    'Conversational AI workspace with streaming responses, web search, reasoning, canvas editing, voice mode, projects, and custom GPTs.',
  openGraph: {
    title: 'Hoziana',
    description:
      'Conversational AI workspace with streaming responses, web search, reasoning, canvas editing, voice mode, projects, and custom GPTs.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hoziana',
    description:
      'Conversational AI workspace with streaming responses, web search, reasoning, canvas editing, voice mode, projects, and custom GPTs.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body
        className="font-sans antialiased bg-white text-[#0D0D0D] dark:bg-[#212121] dark:text-[#ECECEC] selection:bg-[#0D0D0D]/10 dark:selection:bg-white/15"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
