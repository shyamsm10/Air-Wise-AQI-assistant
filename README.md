# AirWise — Source-Aware GenAI Air Quality & Family Guidance Assistant

AirWise is a calm, location-aware air-quality and weather assistant built with **React + Vite + Framer Motion + WebGL** on the frontend and **FastAPI** on the backend. It helps families navigate urban air pollution and winter smog with honest source provenance, multi-station city-wide WAQI averaging, tailored daily routines, personal choice impact analysis, and the interactive **`airwise.ai`** assistant.

---

## Key Features

- **Source-Aware Telemetry Hierarchy:** Prioritizes official CPCB integrations when authorized, falls back to supplementary **WAQI multi-station bounds averaging** (computing city average, median, min–max station spread, and nearest station), and uses **Open-Meteo** atmospheric modeling + 72-hour hourly forecasts when ground station feeds are unavailable.
- **Interactive `airwise.ai` Agent (WebGL + Framer Motion):**
  - **Hero Orb (`AirWiseOrb`):** 60fps GLSL curved-ribbon emerald sphere (`idle` → `listening` → `search` → `answer`) with a morphing liquid-glass prompt bar (`s0` → `s2` checking pill → `s3` verified → `s4` unfolded frosted glass thread).
  - **Floating 3D Jelly Mascot (`AirWiseBuddy`):** 3D dome-shaded WebGL emerald jelly droplet with cursor-tracking eyes, natural blinking, proactive toast greeting, and spring squash morph into a speech bubble when opened.
- **Grounded GenAI Chat (`GroqLLMProvider`):** Uses Groq chat completions (`openai/gpt-oss-120b` with automatic model fallback) strictly grounded in live validated backend telemetry, with question-aware deterministic guidance when unconfigured.
- **6 Core Views:** Landing (`/`), Live District Dashboard (`/dashboard`), Routines & Diurnal Advisory (`/routines`), India State & Station Mesh Explorer (`/explore`), `airwise.ai` Workspace (`/chat`), and Choice Impact Explorer (`/impact`).

---

## Project Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend (React 18 + Vite + Tailwind v4 + Framer Motion + WebGL)"]
    UI["Pages: Landing, Dashboard, Routines, Explorer, airwise.ai Chat, Impact"]
    Buddy["Global Overlay: AirWiseBuddy + AgentWidget + AirWiseOrb"]
    ApiClient["frontend/src/lib/api.js (/api boundary)"]
    UI --> ApiClient
    Buddy --> ApiClient
  end

  subgraph Backend["Backend (FastAPI - backend/app)"]
    Routes["API Routes: aqi, weather, location, explorer, guidance, health"]
    Container["Service Container & Cache (In-Memory / Redis)"]

    subgraph Services["Domain Services"]
      AQISvc["AirQualityService (CPCB -> WAQI Bounds Avg -> Open-Meteo)"]
      WeatherSvc["WeatherService (OpenWeather -> Open-Meteo)"]
      LocSvc["LocationService (Open-Meteo Geocode / Nominatim Reverse)"]
      GuidSvc["GuidanceService (Routines, Impact, Safe Context, Fallbacks)"]
      ValSvc["DataValidationService & CPCB NAQI Calculator"]
    end

    subgraph Providers["Modular Provider Adapters"]
      CPCB["CPCBProvider"]
      WAQI["WAQIProvider (geo + v2/map/bounds + iaqi)"]
      OM["OpenMeteoProvider (current + 72h forecast)"]
      OW["OpenWeatherProvider"]
      Groq["GroqLLMProvider (with fallback models)"]
    end

    ApiClient --> Routes
    Routes --> Container
    Container --> AQISvc & WeatherSvc & LocSvc & GuidSvc
    AQISvc --> ValSvc
    AQISvc --> CPCB & WAQI & OM
    WeatherSvc --> OW & OM
    GuidSvc --> Groq
  end

  subgraph External["External APIs (Backend-Only Secrets via .env)"]
    WAQIAPI["api.waqi.info"]
    OMAPI["air-quality-api / geocoding-api.open-meteo.com"]
    OWAPI["api.openweathermap.org"]
    GroqAPI["api.groq.com/openai/v1/chat/completions"]
  end

  WAQI --> WAQIAPI
  OM --> OMAPI
  OW --> OWAPI
  Groq --> GroqAPI
```

### Design Boundaries

- **Backend owns all secrets & calculations:** Browser code never holds API keys or calculates AQI sub-indices.
- **Single-origin production serving:** When `frontend/dist` exists, FastAPI (`backend/app/main.py`) automatically mounts `/assets` and serves `index.html` for all frontend routes.
- **Honest provenance:** Model estimates (`ESTIMATED`), supplementary WAQI station averages/sub-indices (`PARTIAL` / `STALE`), and authorized CPCB readings (`VALID`) are always distinguished cleanly.

---

## Project Structure

```text
.
├── .env.example                 # Environment variable template (copy to .env)
├── .gitignore                   # Excludes .env, node_modules, __pycache__, dist
├── Dockerfile                   # Multi-stage Node + Python production container
├── render.yaml                  # Render Blueprint for one-click full-stack deploy
├── vercel.json                  # Vercel Services (Beta) config for Vite frontend + FastAPI backend
├── README.md
├── backend/
│   ├── METHODOLOGY.md           # CPCB NAQI breakpoints, validation & precedence rules
│   ├── requirements.txt         # FastAPI, Uvicorn, HTTPX, Pydantic, Pytest, Redis
│   ├── server.py                # Dev/production entry point (127.0.0.1:8000, reload=True)
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, error handlers & SPA static mount
│   │   ├── utils_geo.py         # Haversine distance utility
│   │   ├── api/routes/          # aqi.py, weather.py, location.py, explorer.py, guidance.py, health.py
│   │   ├── calculations/        # cpcb_aqi.py (India CPCB NAQI sub-index formulas)
│   │   ├── core/                # config.py (.env loader), exceptions.py, logging.py
│   │   ├── models/              # aqi.py (Location, Station, StationSpread, AQIResponse)
│   │   ├── providers/           # base.py, cpcb.py, waqi.py, openmeteo.py, openweather.py, groq.py, notifications.py
│   │   └── services/            # container.py, aqi_service.py, weather_service.py, location_service.py,
│   │                            # guidance_service.py, data_validation_service.py, cache_service.py, india_locations.py
│   └── tests/                   # Unit tests (test_api, test_aqi_calculation, test_data_validation,
│                                # test_provider_adapters, test_station_matching)
└── frontend/
    ├── index.html
    ├── package.json             # React 18, Vite 6, Tailwind CSS v4, Framer Motion, Lucide Icons
    ├── vite.config.js           # Proxies /api/* -> http://127.0.0.1:8000 in dev
    └── src/
        ├── App.jsx              # Routes, global state, MotionConfig reducedMotion="user"
        ├── airwise.css          # Theme tokens, typography utilities, scrollbar helpers
        ├── lib/
        │   ├── api.js           # Typed fetch wrapper for all backend endpoints
        │   └── airwise.js       # Routes, household/commute profiles, tone & provenance helpers
        ├── components/
        │   ├── AirWiseOrb.jsx   # WebGL luminous curved-ribbon 3D sphere (+ Canvas2D fallback)
        │   ├── AirWiseBuddy.jsx # WebGL 3D dome-shaded emerald jelly mascot + eye tracking
        │   ├── AgentWidget.jsx  # Floating AirWiseBuddy + proactive toast + glass chat drawer
        │   ├── MotionPrimitives.jsx # Shared springs, easing curves, stagger & mist backdrop
        │   ├── Navbar.jsx, Footer.jsx, CitySearchConsole.jsx, AqiSpectrumBar.jsx,
        │   │   DiurnalForecastCard.jsx, AnimatedNumber.jsx
        │   └── ui/              # badge.jsx, button.jsx, card.jsx, input.jsx
        └── pages/
            ├── LandingPage.jsx
            ├── DashboardPage.jsx
            ├── RoutinesPage.jsx
            ├── ExplorerPage.jsx
            ├── ChatPage.jsx     # airwise.ai hero orb -> checking pill -> glass panel morph
            └── ImpactPage.jsx
```

---

## Prerequisites

- **Python** `3.11+`
- **Node.js** `18+` and **npm**

---

## Environment Configuration

Copy `.env.example` into `.env` (or `backend/.env`):

```powershell
Copy-Item .env.example .env
```

Available variables in [.env.example](.env.example):

| Variable | Default / Required | Description |
| :--- | :--- | :--- |
| `AIRWISE_ENV` | `development` | Environment identifier |
| `GROQ_API_KEY` | Optional (`""`) | Enables live AI responses via Groq (falls back to question-aware deterministic guidance when unset) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Primary Groq chat model (automatically falls back across supported chat models if unavailable) |
| `WAQI_API_TOKEN` | Optional (`""`) | Enables supplementary WAQI nearest-station + `map/bounds` city-average monitoring data |
| `OPENWEATHER_API_KEY` | Optional (`""`) | Enables OpenWeatherMap current meteorology (falls back to Open-Meteo weather) |
| `CPCB_API_BASE_URL` | Optional (`""`) | Authorized CPCB endpoint base URL |
| `CPCB_API_TOKEN` | Optional (`""`) | Authorized CPCB bearer/API token |
| `REDIS_URL` | Optional (`""`) | Optional Redis cache URL (defaults to in-memory TTL cache) |

---

## How to Run Locally

### Option 1: Development Mode (Hot Reload on 2 Terminals)

1. **Install backend & frontend dependencies:**
   ```powershell
   python -m pip install -r backend/requirements.txt
   cd frontend
   npm install
   cd ..
   ```

2. **Terminal 1 — Start the FastAPI backend (`http://127.0.0.1:8000`):**
   ```powershell
   python backend/server.py
   ```

3. **Terminal 2 — Start the Vite frontend (`http://localhost:5173`):**
   ```powershell
   cd frontend
   npm run dev
   ```
   Open `http://localhost:5173`. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

### Option 2: Single-Origin Production Mode (One Port)

Build the React bundle first, then let FastAPI serve both the API and `frontend/dist`:

```powershell
cd frontend
npm install
npm run build
cd ..
python backend/server.py
```

Open `http://127.0.0.1:8000`.

### Option 3: Run with Docker

```powershell
docker build -t airwise .
docker run --rm -p 8000:8000 --env-file .env airwise
```

---

## Running Tests

```powershell
python -m pytest backend/tests -v
```

Frontend production bundle check:

```powershell
cd frontend
npm run build
```

---

## API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Service status and source-aware architecture info |
| `/api/aqi?city=Delhi&refresh=false` | `GET` | Current AQI, station spread summary, WAQI `sub_indices` / pollutants, and warnings |
| `/api/weather?city=Delhi` | `GET` | Local weather (`OpenWeatherMap` or `Open-Meteo`) |
| `/api/location?latitude=...&longitude=...` | `GET` | Reverse geocoding for browser GPS |
| `/api/current?latitude=...&longitude=...` | `GET` | Combined live AQI + weather payload |
| `/api/aqi/states` | `GET` | Indian state capital overview with multi-station metadata |
| `/api/aqi/cities?state=Delhi` | `GET` | Cities within a selected state |
| `/api/aqi/search?q=Pune` | `GET` | Geocoded Indian locality autocomplete |
| `/api/chat`, `/api/agent` | `POST` | Grounded AI Q&A (`airwise.ai` workspace & floating buddy) |
| `/api/routine` | `POST` | Daily routines, indoor air steps & low-emission alternatives |
| `/api/impact` | `POST` | Exposure, household air & environmental impact explanation for a chosen action |
| `/api/v2/aqi/current` | `GET` | Normalized v2 AQI schema with provenance & alternatives |
| `/api/v2/aqi/nearby-stations` | `GET` | Nearby CPCB/WAQI stations within radius with distance & live AQI |
| `/api/v2/aqi/forecast` | `GET` | 72-hour hourly Open-Meteo `us_aqi`, `pm2_5`, and `pm10` forecast |
| `/api/v2/aqi/sources` | `GET` | Active & unconfigured backend provider adapters |

---

## Deploying Live (Free Cloud Hosting)

Because AirWise includes a Python FastAPI backend that protects your API keys, deploy it on a full-stack host (GitHub Pages alone only serves static HTML/JS):

### Deploy via Vercel (`vercel.json` Services — Beta)

1. Push this repository to **GitHub** (`https://github.com/shyamsm10/Air-Wise-AQI-assistant`).
2. Import the repository on **Vercel** (`vercel.json` configures the Vite `frontend` service and FastAPI `backend` service together under one deployment).
3. Set `GROQ_API_KEY`, `GROQ_MODEL`, `WAQI_API_TOKEN`, and `OPENWEATHER_API_KEY` in Vercel Project Environment Variables.

### Deploy via Render (`render.yaml` Blueprint)

1. Push this repository to **GitHub** (public or private).
2. Sign in to [Render](https://render.com) → **New +** → **Blueprint**, connect your GitHub repository, and select `render.yaml`.
3. When prompted for environment variables (`sync: false`), enter your `GROQ_API_KEY`, `WAQI_API_TOKEN`, and `OPENWEATHER_API_KEY`.
4. Render builds `frontend/dist`, launches `uvicorn app.main:app`, and gives you a live `https://<your-app>.onrender.com` URL.

*(You can also deploy the included `Dockerfile` directly on **Railway**, **Koyeb**, or **Fly.io**.)*

---

AirWise provides general educational air-quality information and is not medical advice.
