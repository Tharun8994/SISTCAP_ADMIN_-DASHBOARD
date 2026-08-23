<div align="center">

# 🚌 SISTCAP BUS PROJECT — ADMIN DASHBOARD PWA
### *Real-Time Fleet Telemetry, Live Geofence Monitoring & Student Safety Engine*

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![PWA](https://img.shields.io/badge/PWA-Progressive_Web_App-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Firebase](https://img.shields.io/badge/Firebase-Realtime_DB-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com)
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet_GPS-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

<p align="center">
  <b>Live GPS Tracking</b> • <b>Dynamic Geofencing</b> • <b>Emergency Broadcasts</b> • <b>Offline PWA Ready</b>
</p>

---

</div>

## 🛰️ Overview

**SISTCAP Admin Dashboard PWA** is a mission-critical progressive web application engineered for school and college transport management authorities. It delivers **sub-second live GPS vehicle tracking**, **geofence boundary trigger detection**, **route deviation alerts**, and **student attendance monitoring** in an intuitive, responsive command center interface.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Drivers["🚌 Fleet Vehicles & IoT GPS"]
        BusTracker["GPS Hardware / Driver App Tracker"]
        GeoSensor["Coordinates Stream (Lat / Lng / Speed / Heading)"]
    end

    subgraph CloudEngine["🔥 Firebase Real-Time Telemetry"]
        RTDB["Firebase Realtime Database"]
        Auth["Admin Role RBAC"]
    end

    subgraph AdminDashboard["🖥️ SISTCAP Admin Command Center (PWA)"]
        LiveMap["🗺️ Live Map & Route Tracker (Leaflet)"]
        GeofenceEngine["📍 Geofence Polygon Trigger Engine"]
        FleetStats["📊 Fleet Analytics & Active Buses"]
        Alerts["🚨 Over-Speed & Delay Alert Dispatcher"]
    end

    BusTracker --> GeoSensor --> RTDB
    RTDB <--> Auth <--> AdminDashboard
    AdminDashboard --> LiveMap & GeofenceEngine & FleetStats & Alerts
```

---

## ✨ Key Capabilities

| Feature | Description | Impact |
| :--- | :--- | :--- |
| **🗺️ Real-Time Live Map** | Live streaming map displaying all campus buses, current speed, route direction, and delay statuses. | Instant situational awareness for transport dispatchers. |
| **📍 Dynamic Geofencing** | Configure custom circular and polygon geofences for campus gates, student pickup zones, and halts. | Automated trigger notifications when buses arrive or depart stations. |
| **📱 PWA Offline Capability** | Full Progressive Web App compliance with service worker caching and home-screen installation. | Reliable operation even under poor cellular connectivity. |
| **⚡ High-Frequency GPS Tracking** | Web-socket based GPS stream via Firebase Realtime Database with jitter smoothing. | Accurate real-time coordinate rendering without visual jumpiness. |
| **🚨 Emergency Alerts & SOS** | Instant broadcast channels for route delays, traffic slowdowns, or emergency incident logging. | Direct communication lifeline ensuring student safety. |

---

## 🚀 Quick Start Guide

### 1. Clone & Install
```bash
# Clone the repository
git clone https://github.com/maniscap/SISTCAP_ADMIN_-DASHBOARD.git
cd SISTCAP_ADMIN_-DASHBOARD

# Install dependencies
npm install
```

### 2. Configure Firebase & GPS Telemetry
Create or verify your `src/firebase.js` and `src/config/gps-config.js` with your project credentials:
```javascript
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "SENDER_ID",
  appId: "APP_ID"
};
```

### 3. Launch Development Server
```bash
npm run dev
```

Open **`http://localhost:5173`** to access the live command center!

---

## 🛠️ Tech Stack Matrix

```
Frontend Architecture  ➔  React 18 • Vite 5 • React Router DOM
Styling & Design System ➔  Modern Modular CSS • Mobile-First Responsive PWA
Mapping Engine         ➔  Leaflet Maps • OpenStreetMap Geocoding • Turf.js
Realtime Backend       ➔  Google Firebase Realtime Database • Firestore
Offline & Deployment   ➔  Service Workers • Manifest PWA • GitHub Actions CI/CD
```

---

<div align="center">
  <sub>Engineered with precision for student transport safety. SISTCAP Engineering Suite &copy; 2026.</sub>
</div>