const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// API Routes – proxy weather requests so the frontend never exposes keys
// Uses Open-Meteo (free, no API key required)
// ---------------------------------------------------------------------------

// Geocode a city name → lat/lon
app.get('/api/geocode', async (req, res, next) => {
  try {
    const { city } = req.query;
    if (!city) {
      return res.status(400).json({ error: 'Missing "city" query parameter' });
    }
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5&language=en&format=json`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Geocoding API responded with ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// Fetch weather for given coordinates
app.get('/api/weather', async (req, res, next) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) {
      return res.status(400).json({ error: 'Missing "lat" and/or "lon" query parameters' });
    }
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum&timezone=auto&forecast_days=7`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Weather API responded with ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// Health check – useful for Azure probes
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
  });
});

// SPA fallback – serve index.html for any unmatched route
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---------------------------------------------------------------------------
// Global Error Handler – prevents unhandled errors from crashing the app
// ---------------------------------------------------------------------------
app.use((err, _req, res, _next) => {
  console.error('[ERROR]', err.message || err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// ---------------------------------------------------------------------------
// Process-level safety nets – prevent runtime crashes on Azure
// ---------------------------------------------------------------------------
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

// ---------------------------------------------------------------------------
// Graceful shutdown – Azure sends SIGTERM during restarts / slot swaps
// ---------------------------------------------------------------------------
function gracefulShutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully…`);
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000);
}

const server = app.listen(PORT, () => {
  console.log(`⛅ Weather app listening on http://localhost:${PORT}`);
});

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
