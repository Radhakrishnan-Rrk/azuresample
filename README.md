# SkyPulse — Weather Dashboard

A beautiful, real-time weather dashboard built with Node.js and Express, designed for seamless deployment on **Azure App Service**.

![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?logo=node.js&logoColor=white)
![Azure](https://img.shields.io/badge/Azure-App_Service-0078D4?logo=microsoft-azure&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue)

## ✨ Features

- 🌡️ **Current conditions** — temperature, humidity, wind, precipitation
- ⏰ **24-hour forecast** — scrollable hourly cards with precipitation probability
- 📅 **7-day forecast** — daily highs/lows with weather descriptions
- 🔍 **City search** — debounced autocomplete with global coverage
- 🌙 **Dark glassmorphism UI** — animated gradients, micro-interactions
- 🏥 **Health endpoint** — `GET /api/health` for Azure monitoring probes
- 🛡️ **Zero runtime exceptions** — global error handlers, graceful shutdown

## 🚀 Quick Start (Local)

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev

# Open in browser
open http://localhost:8080
```

## ☁️ Deploy to Azure App Service

### From GitHub (Recommended)

1. Push this repo to GitHub
2. In Azure Portal → **App Services** → Create new Web App
3. Choose **Node 22 LTS** runtime
4. Under **Deployment Center**, connect your GitHub repo
5. Azure will auto-deploy on every push to `main`

### Startup Command (Linux App Service)

If Azure doesn't auto-detect the start command, set:

```
node server.js
```

## 📁 Project Structure

```
├── server.js          # Express server with API proxy & error handling
├── package.json       # Dependencies & scripts
├── web.config         # Azure IIS configuration (Windows)
├── .gitignore
├── public/
│   ├── index.html     # Dashboard UI
│   ├── style.css      # Glassmorphism dark theme
│   └── app.js         # Client-side interactivity
└── README.md
```

## 🔗 API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/health` | Health check (uptime, timestamp) |
| `GET /api/geocode?city=London` | City → lat/lon lookup |
| `GET /api/weather?lat=51.5&lon=-0.1` | Full weather data |

## 🛡️ Error Handling

- Express global error middleware catches all route errors
- `uncaughtException` and `unhandledRejection` handlers prevent crashes
- Graceful shutdown on `SIGTERM` / `SIGINT` (Azure restart safety)

## 📄 License

MIT
