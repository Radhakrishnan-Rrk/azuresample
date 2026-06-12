/* =========================================================================
   SkyPulse — Client-side Weather App Logic
   Uses the backend proxy at /api/* to fetch Open-Meteo data
   ========================================================================= */

(function () {
  'use strict';

  // ---- DOM refs ----
  const cityInput      = document.getElementById('city-input');
  const searchBtn      = document.getElementById('search-btn');
  const suggestions    = document.getElementById('suggestions');
  const loader         = document.getElementById('loader');
  const errorBanner    = document.getElementById('error-banner');
  const errorMsg       = document.getElementById('error-msg');
  const errorDismiss   = document.getElementById('error-dismiss');
  const weatherContent = document.getElementById('weather-content');
  const welcome        = document.getElementById('welcome');

  // Current weather
  const elLocation  = document.getElementById('current-location');
  const elDate      = document.getElementById('current-date');
  const elEmoji     = document.getElementById('current-emoji');
  const elTemp      = document.getElementById('current-temp');
  const elDesc      = document.getElementById('current-desc');
  const elFeels     = document.getElementById('current-feels');
  const elHumidity  = document.getElementById('humidity-val');
  const elWind      = document.getElementById('wind-val');
  const elPrecip    = document.getElementById('precip-val');
  const elSunrise   = document.getElementById('sunrise-val');
  const elSunset    = document.getElementById('sunset-val');

  // Forecast
  const hourlyScroll = document.getElementById('hourly-scroll');
  const dailyGrid    = document.getElementById('daily-grid');

  // ---- WMO Weather Code → Emoji + Description ----
  const WMO = {
    0:  { emoji: '☀️', desc: 'Clear sky' },
    1:  { emoji: '🌤️', desc: 'Mainly clear' },
    2:  { emoji: '⛅', desc: 'Partly cloudy' },
    3:  { emoji: '☁️', desc: 'Overcast' },
    45: { emoji: '🌫️', desc: 'Foggy' },
    48: { emoji: '🌫️', desc: 'Rime fog' },
    51: { emoji: '🌦️', desc: 'Light drizzle' },
    53: { emoji: '🌦️', desc: 'Moderate drizzle' },
    55: { emoji: '🌧️', desc: 'Dense drizzle' },
    56: { emoji: '🌧️', desc: 'Freezing drizzle' },
    57: { emoji: '🌧️', desc: 'Heavy freezing drizzle' },
    61: { emoji: '🌧️', desc: 'Slight rain' },
    63: { emoji: '🌧️', desc: 'Moderate rain' },
    65: { emoji: '🌧️', desc: 'Heavy rain' },
    66: { emoji: '🌧️', desc: 'Freezing rain' },
    67: { emoji: '🌧️', desc: 'Heavy freezing rain' },
    71: { emoji: '❄️', desc: 'Slight snow' },
    73: { emoji: '❄️', desc: 'Moderate snow' },
    75: { emoji: '❄️', desc: 'Heavy snow' },
    77: { emoji: '🌨️', desc: 'Snow grains' },
    80: { emoji: '🌦️', desc: 'Slight showers' },
    81: { emoji: '🌧️', desc: 'Moderate showers' },
    82: { emoji: '⛈️', desc: 'Violent showers' },
    85: { emoji: '🌨️', desc: 'Slight snow showers' },
    86: { emoji: '🌨️', desc: 'Heavy snow showers' },
    95: { emoji: '⛈️', desc: 'Thunderstorm' },
    96: { emoji: '⛈️', desc: 'Thunderstorm with hail' },
    99: { emoji: '⛈️', desc: 'Thunderstorm with heavy hail' },
  };

  function wmo(code) {
    return WMO[code] || { emoji: '🌡️', desc: 'Unknown' };
  }

  // ---- Helpers ----
  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function showError(msg) {
    errorMsg.textContent = msg;
    show(errorBanner);
  }

  function formatTime(isoStr) {
    const d = new Date(isoStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatDay(isoStr) {
    const d = new Date(isoStr + 'T00:00:00');
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function windDirection(deg) {
    const dirs = ['N','NE','E','SE','S','SW','W','NW'];
    return dirs[Math.round(deg / 45) % 8];
  }

  // ---- Debounced geocode search ----
  let debounceTimer = null;
  let geoResults = [];

  cityInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = cityInput.value.trim();
    if (q.length < 2) { hide(suggestions); return; }

    debounceTimer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?city=${encodeURIComponent(q)}`);
        if (!res.ok) throw new Error('Geocode request failed');
        const data = await res.json();
        geoResults = data.results || [];
        renderSuggestions();
      } catch (err) {
        console.error(err);
        hide(suggestions);
      }
    }, 300);
  });

  function renderSuggestions() {
    if (!geoResults.length) { hide(suggestions); return; }
    suggestions.innerHTML = geoResults.map((r, i) =>
      `<li data-idx="${i}">${r.name}<span class="suggestion-country">${r.admin1 ? r.admin1 + ', ' : ''}${r.country || ''}</span></li>`
    ).join('');
    show(suggestions);
  }

  suggestions.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    const idx = parseInt(li.dataset.idx, 10);
    const place = geoResults[idx];
    if (!place) return;
    cityInput.value = place.name;
    hide(suggestions);
    fetchWeather(place.latitude, place.longitude, `${place.name}${place.admin1 ? ', ' + place.admin1 : ''}, ${place.country || ''}`);
  });

  // Close suggestions on outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrapper')) hide(suggestions);
  });

  // Search button & Enter key
  searchBtn.addEventListener('click', triggerSearch);
  cityInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') triggerSearch();
  });

  function triggerSearch() {
    hide(suggestions);
    const q = cityInput.value.trim();
    if (!q) return;
    // If we have geocode results, use the first one
    if (geoResults.length) {
      const place = geoResults[0];
      fetchWeather(place.latitude, place.longitude, `${place.name}${place.admin1 ? ', ' + place.admin1 : ''}, ${place.country || ''}`);
    } else {
      // Fire a geocode then fetch
      geocodeAndFetch(q);
    }
  }

  async function geocodeAndFetch(city) {
    try {
      show(loader); hide(weatherContent); hide(welcome); hide(errorBanner);
      const res = await fetch(`/api/geocode?city=${encodeURIComponent(city)}`);
      if (!res.ok) throw new Error('Could not geocode city');
      const data = await res.json();
      if (!data.results || !data.results.length) throw new Error(`No results found for "${city}"`);
      const place = data.results[0];
      await fetchWeather(place.latitude, place.longitude, `${place.name}${place.admin1 ? ', ' + place.admin1 : ''}, ${place.country || ''}`);
    } catch (err) {
      hide(loader);
      showError(err.message);
    }
  }

  // ---- Fetch & Render Weather ----
  async function fetchWeather(lat, lon, locationName) {
    try {
      show(loader); hide(weatherContent); hide(welcome); hide(errorBanner);

      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      if (!res.ok) throw new Error('Weather API request failed');
      const data = await res.json();

      renderCurrent(data, locationName);
      renderHourly(data);
      renderDaily(data);

      hide(loader);
      show(weatherContent);

      // Re-trigger slide-up animations
      document.querySelectorAll('.animate-in').forEach(el => {
        el.style.animation = 'none';
        // eslint-disable-next-line no-unused-expressions
        el.offsetHeight; // trigger reflow
        el.style.animation = '';
      });

    } catch (err) {
      hide(loader);
      showError(err.message);
    }
  }

  function renderCurrent(data, locationName) {
    const c = data.current;
    const d = data.daily;
    const w = wmo(c.weather_code);

    elLocation.textContent = locationName;
    elDate.textContent = new Date().toLocaleDateString([], {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    elEmoji.textContent = w.emoji;
    elTemp.textContent = `${Math.round(c.temperature_2m)}°C`;
    elDesc.textContent = w.desc;
    elFeels.textContent = `Feels like ${Math.round(c.apparent_temperature)}°C`;
    elHumidity.textContent = `${c.relative_humidity_2m}%`;
    elWind.textContent = `${Math.round(c.wind_speed_10m)} km/h ${windDirection(c.wind_direction_10m)}`;
    elPrecip.textContent = `${c.precipitation} mm`;

    if (d.sunrise && d.sunrise[0]) elSunrise.textContent = formatTime(d.sunrise[0]);
    if (d.sunset && d.sunset[0])  elSunset.textContent  = formatTime(d.sunset[0]);
  }

  function renderHourly(data) {
    const h = data.hourly;
    if (!h) { hourlyScroll.innerHTML = ''; return; }

    const now = new Date();
    let startIdx = 0;
    for (let i = 0; i < h.time.length; i++) {
      if (new Date(h.time[i]) >= now) { startIdx = i; break; }
    }

    const cards = [];
    for (let i = startIdx; i < Math.min(startIdx + 24, h.time.length); i++) {
      const t = new Date(h.time[i]);
      const w = wmo(h.weather_code[i]);
      const precipProb = h.precipitation_probability ? h.precipitation_probability[i] : null;
      cards.push(`
        <div class="hourly-card">
          <span class="hourly-time">${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <span class="hourly-emoji">${w.emoji}</span>
          <span class="hourly-temp">${Math.round(h.temperature_2m[i])}°</span>
          ${precipProb != null ? `<span class="hourly-precip">💧 ${precipProb}%</span>` : ''}
        </div>
      `);
    }
    hourlyScroll.innerHTML = cards.join('');
  }

  function renderDaily(data) {
    const d = data.daily;
    if (!d) { dailyGrid.innerHTML = ''; return; }

    const rows = [];
    for (let i = 0; i < d.time.length; i++) {
      const w = wmo(d.weather_code[i]);
      rows.push(`
        <div class="daily-row">
          <span class="daily-day">${formatDay(d.time[i])}</span>
          <span class="daily-emoji">${w.emoji}</span>
          <span class="daily-desc">${w.desc}</span>
          <span class="daily-temps">
            <span class="daily-high">${Math.round(d.temperature_2m_max[i])}°</span>
            <span class="daily-low"> / ${Math.round(d.temperature_2m_min[i])}°</span>
          </span>
        </div>
      `);
    }
    dailyGrid.innerHTML = rows.join('');
  }

  // ---- Dismiss error ----
  errorDismiss.addEventListener('click', () => hide(errorBanner));

})();
