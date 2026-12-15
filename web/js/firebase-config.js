// Paste your Firebase web app config here (Firebase console > Project settings > Your apps > Web app).
// While this is null the game runs in guest mode: saves stay on this device and the market is local.
export const firebaseConfig = null;
/* Example:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123"
};
*/

// How often the shared market moves, in milliseconds (5 minutes).
export const MARKET_TICK_MS = 5 * 60 * 1000;
// Share of an issue's commodity shock that reaches the shared market (one player shouldn't swing it alone).
export const SHARED_SHOCK_SCALE = 0.35;
