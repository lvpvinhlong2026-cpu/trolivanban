import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installGlobalMathPasteHandler } from './utils/clipboardMathParser';

installGlobalMathPasteHandler();

function mountApp() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

let mounted = false;
const safeMount = () => {
  if (mounted) return;
  mounted = true;
  mountApp();
};

if (typeof window !== 'undefined' && (window as any).Office?.onReady) {
  (window as any).Office.onReady(() => {
    safeMount();
  });
  // Fallback phòng trường hợp mở trực tiếp trên trình duyệt ngoài Word
  setTimeout(safeMount, 1200);
} else {
  safeMount();
}
