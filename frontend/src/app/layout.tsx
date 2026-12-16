import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { Newsreader } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { AppShell } from '@/components/layout/AppShell';
import { SWRProvider } from '@/components/providers/SWRProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';
import './globals.css';

// Downloaded at build time and served from our own origin.
const newsreader = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-newsreader',
});

export const metadata: Metadata = {
  title: 'LLM Journal',
  description: 'Portfolio, trading notes and research in one place',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // lets the tab bar use the safe area
  themeColor: '#1b4a8a',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`dark ${GeistSans.variable} ${GeistMono.variable} ${newsreader.variable}`}>
      <body>
        <AuthProvider>
          <SWRProvider>
            <AppShell>{children}</AppShell>
            <Analytics />
          </SWRProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
