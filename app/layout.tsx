import type { Metadata } from 'next';
import './globals.css';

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
    <html lang="en" suppressHydrationWarning>
      <body
        className="font-sans antialiased bg-white text-[#0D0D0D] dark:bg-[#212121] dark:text-[#ECECEC] selection:bg-[#0D0D0D]/10 dark:selection:bg-white/15"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
