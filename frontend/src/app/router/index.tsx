import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

const HomePage = lazy(() => import('@/features/home/pages/HomePage'));

function HomeFallback() {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#0b223c',
        color: '#fbf8f4',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <span>Đang tải không gian gốm 3D vCraft…</span>
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<HomeFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
