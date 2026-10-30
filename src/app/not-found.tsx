'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full liquid-glass rounded-2xl p-8 border border-slate-200/90 shadow-sm text-center space-y-4">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-sky-50 text-sky-600 font-mono font-bold text-lg mb-2">
          404
        </div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Draft Session Not Found</h1>
        <p className="text-xs text-slate-500 leading-relaxed">
          The requested draft session or page could not be located. It may have expired or been moved.
        </p>
        <div className="pt-2 flex justify-center">
          <Button asChild size="sm" className="bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs h-9 px-4 rounded-xl gap-2">
            <Link href="/">
              <Home className="w-3.5 h-3.5" />
              Return to Control Panel
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
