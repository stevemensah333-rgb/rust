import { registerSW } from 'virtual:pwa-register';
import './style.css';

const connectionStatus = document.querySelector('#connection-status');
const offlineStatus = document.querySelector('#offline-status');

function showConnectionStatus() {
  connectionStatus.textContent = navigator.onLine ? 'Online' : 'Offline';
}

function showOfflineReady() {
  offlineStatus.textContent = 'Ready to work offline';
}

window.addEventListener('online', showConnectionStatus);
window.addEventListener('offline', showConnectionStatus);
showConnectionStatus();

// onOfflineReady only fires on the first install, so also check for one from an earlier visit
if (navigator.serviceWorker?.controller) showOfflineReady();
registerSW({ onOfflineReady: showOfflineReady });
