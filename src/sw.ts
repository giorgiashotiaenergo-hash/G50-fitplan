import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

interface SWClient {
  id: string;
  url: string;
  focused?: boolean;
  visibilityState?: string;
  focus?: () => Promise<SWClient>;
  postMessage: (message: unknown) => void;
}

interface SWClients {
  claim: () => Promise<void>;
  matchAll: (options?: {
    type?: 'window' | 'worker' | 'sharedworker' | 'all';
    includeUncontrolled?: boolean;
  }) => Promise<SWClient[]>;
  openWindow?: (url: string) => Promise<SWClient | null>;
}

interface SWNotificationEvent {
  action?: string;
  reply?: string;
  notification: {
    tag?: string;
    data?: Record<string, unknown>;
    close: () => void;
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWExtendableEvent {
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWMessageEvent {
  data?: { type?: string };
}

interface SWGlobal {
  __WB_MANIFEST: Array<{ url: string; revision: string | null } | string>;
  skipWaiting: () => Promise<void>;
  clients: SWClients;
  addEventListener: (type: string, listener: (event: any) => void) => void;
}

const sw = self as unknown as SWGlobal;

cleanupOutdatedCaches();
precacheAndRoute((self as unknown as SWGlobal).__WB_MANIFEST || []);

sw.addEventListener('install', () => {
  void sw.skipWaiting();
});

sw.addEventListener('activate', (event: SWExtendableEvent) => {
  event.waitUntil(sw.clients.claim());
});

sw.addEventListener('message', (event: SWMessageEvent) => {
  if (event.data?.type === 'SKIP_WAITING') {
    void sw.skipWaiting();
  }
});

const LIVE_WORKOUT_ACTIONS = new Set([
  'complete_set',
  'undo_set',
  'next_exercise',
  'prev_exercise',
  'skip_rest',
  'add_rest_15',
  'start_rest',
  'quick_command',
]);

function pickPrimaryClient(clientList: SWClient[]): SWClient | undefined {
  return (
    clientList.find((c) => c.focused) ||
    clientList.find((c) => c.visibilityState === 'visible') ||
    clientList[0]
  );
}

sw.addEventListener('notificationclick', (event: SWNotificationEvent) => {
  const action = event.action || '';
  const tag = event.notification?.tag;
  if (tag === 'g50-live-nav') {
    event.notification.close();
  }
  const isLiveWidgetTag = tag === 'g50-live-workout';

  // Handle interactive live workout notification buttons directly from notification shade
  if (isLiveWidgetTag && LIVE_WORKOUT_ACTIONS.has(action)) {
    event.waitUntil(
      (async () => {
        const clientList = await sw.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        const target = pickPrimaryClient(clientList);
        if (target) {
          target.postMessage({
            type: 'G50_LIVE_WORKOUT_ACTION',
            action,
            reply: event.reply,
          });
        } else if (sw.clients.openWindow) {
          await sw.clients.openWindow('/');
        }
      })()
    );
    return;
  }

  // Tapping the live workout notification body opens/focuses the app into the interactive Set Screen without dismissing the shade widget
  if (isLiveWidgetTag) {
    event.waitUntil(
      (async () => {
        const clientList = await sw.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        const target = pickPrimaryClient(clientList);
        if (target) {
          if ('focus' in target && typeof target.focus === 'function') {
            try {
              await target.focus();
            } catch {
              // ignore focus restrictions
            }
          }
          target.postMessage({ type: 'G50_OPEN_LIVE_CONTEXTUAL' });
          return;
        }
        if (sw.clients.openWindow) {
          await sw.clients.openWindow('/');
        }
      })()
    );
    return;
  }

  // Otherwise close the clicked notification and focus or open the app
  event.notification.close();
  event.waitUntil(
    (async () => {
      const clientList = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const target = pickPrimaryClient(clientList);
      if (target) {
        if ('focus' in target && typeof target.focus === 'function') {
          try {
            await target.focus();
          } catch {
            // ignore
          }
        }
        if (tag === 'g50-daily-reminder') {
          target.postMessage({
            type: 'G50_OPEN_TODAY_WORKOUT',
            action,
          });
        }
        return;
      }
      if (sw.clients.openWindow) {
        await sw.clients.openWindow('/');
      }
    })()
  );
});
