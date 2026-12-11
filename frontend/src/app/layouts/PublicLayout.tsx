import { Outlet } from 'react-router';
import { SiteFooter } from '@/components/shared/SiteFooter';
import { SiteHeader } from '@/components/shared/SiteHeader';

export interface PublicLayoutProps {
  readonly compactHeader?: boolean;
}

export function PublicLayout({ compactHeader = false }: PublicLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-porcelain text-charcoal">
      <SiteHeader compact={compactHeader} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-8 sm:px-6">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
