import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Garante atualização automática do PWA (especialmente no iOS/iPhone) quando houver nova versão publicada
if ('serviceWorker' in navigator) {
  let recarregando = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregando) return;
    recarregando = true;
    window.location.reload();
  });

  const verificarAtualizacaoSW = () => {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        reg.update().catch(() => {});
      });
    });
  };

  window.addEventListener('load', verificarAtualizacaoSW);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      verificarAtualizacaoSW();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
