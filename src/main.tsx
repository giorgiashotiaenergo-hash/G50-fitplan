import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/firago/400.css';
import '@fontsource/firago/500.css';
import '@fontsource/firago/600.css';
import '@fontsource/firago/700.css';
import '@fontsource/firago/800.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import App from './App.tsx';
import './index.css';
import { performAutoRefreshIfOutdated } from './utils/appVersion';

const isNativeCapacitor = (() => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
})();

// Clean up temporary cache-buster query param after an auto-update reload
if (typeof window !== 'undefined' && window.location.search.includes('_upd=')) {
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('_upd');
    const cleanSearch = cleanUrl.searchParams.toString();
    const nextHref =
      cleanUrl.pathname + (cleanSearch ? `?${cleanSearch}` : '') + cleanUrl.hash;
    window.history.replaceState(window.history.state, '', nextHref);
  } catch {
    // ignore
  }
}

if (!isNativeCapacitor) {
  let isRefreshingOnSwUpdate = false;

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (isRefreshingOnSwUpdate) return;
      isRefreshingOnSwUpdate = true;
      window.location.reload();
    });
  }

  // Check /version.json directly so updates trigger automatic refresh even before SW lifecycle completes
  void performAutoRefreshIfOutdated();

  if (typeof window !== 'undefined') {
    window.setInterval(() => {
      void performAutoRefreshIfOutdated();
    }, 30 * 1000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void performAutoRefreshIfOutdated();
      }
    });

    window.addEventListener('focus', () => {
      void performAutoRefreshIfOutdated();
    });
  }

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateSW(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      // Immediately check for newer Service Worker on launch
      registration.update().catch(() => {});

      // Periodically poll for newly deployed versions
      window.setInterval(() => {
        registration.update().catch(() => {});
      }, 30 * 1000);

      // Check whenever app returns to foreground (e.g. from phone home screen)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => {});
        }
      });

      window.addEventListener('focus', () => {
        registration.update().catch(() => {});
      });
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
