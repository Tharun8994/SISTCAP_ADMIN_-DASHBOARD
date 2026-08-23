// ╔══════════════════════════════════════════════════════════════════════╗
// ║  🔧 GPS TRACKER CONFIG — PASTE YOUR FRIEND'S DETAILS HERE         ║
// ║                                                                    ║
// ║  Your friend will give you 2 things:                               ║
// ║    1. Firebase Database URL (the "project link")                    ║
// ║    2. Database Secret Key (the "secret key")                       ║
// ║                                                                    ║
// ║  Paste them below and BOTH apps will show the live bus!            ║
// ╚══════════════════════════════════════════════════════════════════════╝

// ⬇️ PASTE YOUR FRIEND'S FIREBASE DATABASE URL HERE ⬇️
// Example: "https://my-gps-tracker-default-rtdb.firebaseio.com"
export const GPS_FIREBASE_URL = "https://elderly-fall-detection-a0f34-default-rtdb.firebaseio.com";

// ⬇️ PASTE YOUR FRIEND'S SECRET KEY HERE (LEAVE EMPTY IF NO AUTH) ⬇️
export const GPS_SECRET_KEY = "";

// ⬇️ DATA PATH — Ask your friend what path the ESP32 writes to ⬇️
// Common paths: "/gps", "/location", "/bus", "/tracker"
// If he doesn't know, try "/gps" first, then "/" to see all data
export const GPS_DATA_PATH = "/telemetry/live";

// How often to fetch GPS data (milliseconds)
// 2000ms = 2 seconds (smooth for demo, not too heavy)
export const GPS_POLL_INTERVAL = 2000;
