import { useState, type ReactNode } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { Header } from './Header';
import { OfflineBanner } from './OfflineBanner';
import { ScannerModal } from '../scanner/ScannerModal';
import { QuickSettingsDrawer } from './QuickSettingsDrawer';
import { Sidebar } from './Sidebar';

export interface AppShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen bg-slate-50 text-slate-900">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />
        <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
          <OfflineBanner />
          <Header
            title={title}
            subtitle={subtitle}
            onOpenScanner={() => setScannerOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 md:px-6 md:py-6">
            {children}
          </main>
        </div>
      </div>

      <QuickSettingsDrawer open={settingsOpen} onOpenChange={setSettingsOpen} />
      <ScannerModal open={scannerOpen} onOpenChange={setScannerOpen} />
    </ErrorBoundary>
  );
}
