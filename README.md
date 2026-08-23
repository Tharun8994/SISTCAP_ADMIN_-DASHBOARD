<div align="center">

<!-- HERO BANNER -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=20,12,6,1&height=220&section=header&text=🚌%20SISTCAP%20ADMIN%20PWA&fontSize=38&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Real-Time%20Fleet%20Telemetry%20%E2%80%A2%20Sub-Second%20GPS%20Tracking%20%E2%80%A2%20Dynamic%20Geofencing&descSize=14&descAlignY=62&descColor=fde047" width="100%" alt="SISTCAP Header" />

<br/>

<!-- BADGE SHIELDS ROW 1 -->
[![React 18](https://img.shields.io/badge/React-18.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![PWA Ready](https://img.shields.io/badge/PWA-Progressive_Web_App-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Firebase](https://img.shields.io/badge/Firebase-Realtime_DB-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com)

<!-- BADGE SHIELDS ROW 2 -->
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet_GPS-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com)
[![OpenStreetMap](https://img.shields.io/badge/Geocoding-OpenStreetMap-7EBC6F?style=for-the-badge&logo=openstreetmap&logoColor=white)](https://openstreetmap.org)
[![CI Build](https://img.shields.io/badge/Build-Passing-brightgreen?style=for-the-badge&logo=githubactions&logoColor=white)](https://github.com/maniscap/SISTCAP_ADMIN_-DASHBOARD/actions)
[![License](https://img.shields.io/badge/License-MIT-00E676?style=for-the-badge)](LICENSE)

<br/>

<p align="center">
  <a href="#-overview"><b>Overview</b></a> •
  <a href="#-live-telemetry-architecture"><b>Architecture</b></a> •
  <a href="#-core-modules--features"><b>Core Modules</b></a> •
  <a href="#-quick-start"><b>Quick Start</b></a> •
  <a href="#-geofence-engine"><b>Geofences</b></a>
</p>

---

</div>

## 🛰️ Overview

**SISTCAP Admin Dashboard PWA** is a high-performance progressive web application designed for campus transport dispatchers, school administrators, and fleet managers. 

Integrating **ESP32 IoT hardware GPS trackers** with **Firebase Realtime Database**, SISTCAP provides **live sub-second vehicle coordinate streaming**, **3D top-down vehicle rotation**, **zoom-adaptive marker scaling**, and **interactive polygonal/circular geofence boundaries** with automated arrival/departure alerts.

---

## 🏛️ Live Telemetry Architecture

```mermaid
flowchart TD
    classDef iot fill:#1e293b,stroke:#f59e0b,stroke-width:2px,color:#fff;
    classDef cloud fill:#0f172a,stroke:#3b82f6,stroke-width:2px,color:#fff;
    classDef pwa fill:#042f2e,stroke:#10b981,stroke-width:2px,color:#fff;
    classDef alert fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fff;

    subgraph Hardware["🚌 Fleet Hardware & Mobile Tracker"]
        ESP32["📡 ESP32 GPS Tracker Module"]:::iot
        DriverApp["📱 Driver Mobile Companion App"]:::iot
        Stream["🌐 Lat / Lng / Speed / Heading Stream"]:::iot
    end

    subgraph FirebaseCloud["🔥 Cloud Real-Time Backend"]
        RTDB["⚡ Firebase Realtime Database (WebSocket)"]:::cloud
        Firestore["📁 Firestore (Geofences & Historical Logs)"]:::cloud
    end

    subgraph Dashboard["🖥️ SISTCAP Command Center (React 18 PWA)"]
        LiveMap["🗺️ LiveMap with 3D SVG Glowing Bus Marker"]:::pwa
        Geofence["📍 Dynamic Geofence Polygon Engine"]:::pwa
        SignalStatus["📶 Signal Health & Stale Detector"]:::pwa
        AlertDispatcher["🚨 SOS & Delay Alert Dispatcher"]:::alert
    end

    ESP32 --> Stream --> RTDB
    DriverApp --> Stream
    RTDB <--> LiveMap
    Firestore <--> Geofence
    LiveMap --> SignalStatus
    Geofence --> AlertDispatcher
```

---

## 💎 Core Modules & Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🗺️ Real-Time 3D Live Map</h3>
      <ul>
        <li><b>3D Top-Down Bus Visuals:</b> Custom-engineered glowing SVG bus icon with dynamic rotation according to vehicle heading.</li>
        <li><b>Zoom-Adaptive Scaling:</b> Smoothly rescales bus geometry across map zoom levels without pixelation.</li>
        <li><b>Signal State Indicator:</b> Real-time status badges (<font color="#10b981"><b>Online</b></font>, <font color="#f59e0b"><b>Offline</b></font>, <font color="#ef4444"><b>Signal Lost</b></font>).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📍 Dynamic Geofence Engine</h3>
      <ul>
        <li><b>Interactive Radius Creation:</b> Click anywhere on the map to deploy circular or polygon geofences.</li>
        <li><b>Color Coded Zones:</b> Campus gates, student boarding stops, and service halts.</li>
        <li><b>Automated Triggers:</b> Instant webhook notifications on geofence entry and exit.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📱 Offline-First PWA Architecture</h3>
      <ul>
        <li><b>Service Worker Caching:</b> Operates reliably even in areas with spotty cellular coverage.</li>
        <li><b>Home Screen Installable:</b> Launches as a native standalone desktop & mobile application.</li>
        <li><b>Lightweight Bundle:</b> Ultra-fast load times powered by Vite 5.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🚨 Safety & Delay Alert Center</h3>
      <ul>
        <li><b>Emergency Broadcasts:</b> Push real-time route deviation or breakdown alerts.</li>
        <li><b>Historical Log Replay:</b> Review past vehicle trails and timestamp histories.</li>
        <li><b>Student Safety First:</b> Verifies bus arrivals before school bell timings.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🚀 Quick Start & Installation

```bash
# 1. Clone the repository
git clone https://github.com/maniscap/SISTCAP_ADMIN_-DASHBOARD.git
cd SISTCAP_ADMIN_-DASHBOARD

# 2. Install dependencies
npm install

# 3. Configure Firebase Credentials
# Verify src/firebase.js with your project settings

# 4. Start Local Development Server
npm run dev
```

Open **`http://localhost:5173`** in your browser to access the live fleet command center!

---

## 📂 Repository Structure

```
SISTCAP_ADMIN_-DASHBOARD/
├── .github/workflows/          # ⚙️ GitHub Actions CI/CD PWA validation
│   └── ci.yml
├── public/                     # 🌐 Web App Manifest & icons
├── src/
│   ├── components/
│   │   ├── Header.jsx          # 🧭 Navigation header & active alerts
│   │   └── Sidebar.jsx         # 🗂️ Route selector & fleet status
│   ├── config/
│   │   └── gps-config.js       # ⚙️ GPS tracker parameters & default zoom
│   ├── pages/
│   │   ├── Dashboard.jsx       # 📊 Fleet overview & signal health cards
│   │   ├── Geofences.jsx       # 📍 Geofence polygon builder & zone manager
│   │   └── LiveMap.jsx         # 🗺️ Leaflet live map with 3D bus rendering
│   ├── services/
│   │   └── gps-tracker.js      # 🛰️ Firebase Realtime DB listener hook
│   ├── firebase.js             # 🔥 Firestore & Realtime DB initialization
│   ├── App.jsx                 # ⚛️ Root component & router definitions
│   └── index.css               # 🎨 Design system & responsive layout styles
├── index.html                  # 📄 HTML entry point
└── vite.config.js              # ⚡ Vite & PWA bundler configuration
```

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=20,12,6,1&height=100&section=footer" width="100%" alt="Footer Banner" />

<sub>Engineered with precision for student transport safety. SISTCAP Engineering Suite &copy; 2026.</sub>

</div>