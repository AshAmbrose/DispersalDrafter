import type {Metadata} from 'next';
import './globals.css';
import { Suspense } from 'react';
import { DraftProvider } from '@/components/DraftProvider';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { Toaster } from '@/components/ui/toaster';

export const metadata: Metadata = {
  title: 'Dispersal Drafter',
  description: 'Professional turn-based drafting for your league assets.',
  openGraph: {
    title: 'Dispersal Drafter',
    description: 'Professional turn-based drafting for your league assets.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning className="font-body antialiased bg-slate-50 text-slate-900 min-h-screen selection:bg-sky-500/25 selection:text-sky-950 relative overflow-x-hidden">
        {/* Ambient liquid lighting mesh - Lighter Mode Liquid Glass */}
        <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
          <div className="absolute -top-[20%] left-1/2 -translate-x-1/2 w-[1200px] h-[600px] bg-gradient-to-b from-sky-200/50 via-cyan-100/30 to-transparent blur-[120px] pointer-events-none" />
          <div className="absolute top-[30%] -left-[10%] w-[600px] h-[500px] bg-sky-100/60 rounded-full blur-[140px] pointer-events-none" />
          <div className="absolute top-[60%] -right-[10%] w-[650px] h-[550px] bg-blue-100/50 rounded-full blur-[150px] pointer-events-none" />
        </div>
        <FirebaseClientProvider>
          <Suspense fallback={null}>
            <DraftProvider>
              {children}
            </DraftProvider>
          </Suspense>
        </FirebaseClientProvider>
        <Toaster />
      </body>
    </html>
  );
}
