// Garder l'écran allumé (Screen Wake Lock API), réacquis au retour sur l'onglet.

let sentinel = null;
let wanted = false;

export const isSupported = () => 'wakeLock' in navigator;
export const isEnabled = () => wanted;

async function acquire() {
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => { sentinel = null; });
  } catch {
    sentinel = null;
  }
}

export async function enable() {
  if (!isSupported()) return;
  wanted = true;
  await acquire();
}

export function disable() {
  wanted = false;
  sentinel?.release().catch(() => {});
  sentinel = null;
}

document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible' && !sentinel) acquire();
});
