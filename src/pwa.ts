/** Yayın derlemesinde service worker'ı kaydeder (AC-19). Geliştirmede kapalı. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(error => console.warn('Service worker kaydedilemedi', error));
  });
}
