import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AnalyticsPage } from './pages/Analytics';
import { Dashboard } from './pages/Dashboard';
import { FefoPage } from './pages/Fefo';
import { NgoInboxPage } from './pages/NgoInbox';
import { RescuePage } from './pages/Rescue';

function useIsMobile(breakpointPx = 768): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpointPx : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpointPx]);

  return isMobile;
}

export function App() {
  const isMobile = useIsMobile();

  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/fefo" element={<FefoPage />} />
          <Route path="/rescue" element={<RescuePage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/ngo-inbox" element={<NgoInboxPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster position={isMobile ? 'top-center' : 'bottom-right'} richColors />
      </BrowserRouter>
    </TooltipPrimitive.Provider>
  );
}

export default App;
