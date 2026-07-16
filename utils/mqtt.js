import { getRealtimeAction, getRealtimeFrame } from '@/utils/mock-db';

export function connectRealtimeFeed(callbacks) {
  let cancelled = false;

  const pump = async () => {
    if (cancelled) {
      return;
    }
    const [frame, action] = await Promise.all([getRealtimeFrame(), getRealtimeAction()]);
    if (!cancelled) {
      callbacks.onFrame?.(frame);
      callbacks.onAction?.(action);
    }
  };

  pump();
  const timer = window.setInterval(pump, 1800);

  return {
    disconnect() {
      cancelled = true;
      window.clearInterval(timer);
    }
  };
}
