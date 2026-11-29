# AirWise — Source-Aware GenAI Air Quality & Family Guidance Assistant

AirWise is a calm, location-aware air-quality and weather assistant built with **React + Vite + Framer Motion + WebGL** on the frontend and **FastAPI** on the backend. It helps families navigate urban air pollution and winter smog with honest source provenance, multi-station city-wide WAQI averaging, tailored daily routines, personal choice impact analysis, and the interactive **`airwise.ai`** assistant.

---

## Live Architecture Animation

![AirWise Live End-to-End Architecture](docs/architecture-live.svg)

### Architecture Overview

```mermaid
flowchart LR
  UI["React + Vite + WebGL UI (airwise.ai)"] --> API["/api/* Fetch Boundary (Zero Browser Keys)"]
  API --> FastAPI["FastAPI Service Container & Cache"]
  FastAPI --> CPCB["Rank 1: CPCB Authorized Station"]
  FastAPI --> WAQI["Rank 2: WAQI Bounds City Average"]
  FastAPI --> OM["Rank 3: Open-Meteo Model + 72h Forecast"]
  FastAPI --> Weather["WeatherService (OpenWeather -> Open-Meteo)"]
  FastAPI --> LLM["GroqLLMProvider (openai/gpt-oss-120b + Fallback)"]
```

- **Backend owns all secrets & calculations:** Browser code never stores API keys or computes CPCB indices; FastAPI handles `.env` secrets, validation, and TTL caching (`In-Memory` or optional `Redis`).
- **Source-Aware Telemetry Cascade:** Official authorized CPCB stations take top priority → supplementary **WAQI `v2/map/bounds` multi-station averaging** (`city_average`, `city_median`, `min–max` spread, and nearest station) → **Open-Meteo** model estimates (`ESTIMATED`) when ground feeds are unavailable.
- **Interactive `airwise.ai` Agent:** Combines a 60fps WebGL luminous ribbon sphere (`AirWiseOrb`) with a 3D dome-shaded floating emerald jelly mascot (`AirWiseBuddy`) grounded strictly in live backend telemetry via Groq (`openai/gpt-oss-120b` + automatic model fallback) or question-aware deterministic guidance.
- **Single-Origin Production Serving:** When `frontend/dist` exists, FastAPI (`backend/app/main.py`) mounts `/assets` and serves `index.html` alongside `/api/*`.

---

## Project Structure

```text
.
├── .env.example                    # Environment variable template (copy to .env)
├── .gitignore                      # Excludes .env, node_modules, __pycache__, dist
├── Dockerfile                      # Multi-stage Node 20 + Python 3.12 container
├── render.yaml                     # Render Blueprint for full-stack deployment
├── vercel.json                     # Vercel Services (Beta): Vite frontend + FastAPI backend
├── docs/
│   └── architecture-live.svg       # Animated live architecture & telemetry diagram
├── backend/
│   ├── METHODOLOGY.md              # CPCB NAQI formulas, precedence & validation rules
│   ├── requirements.txt            # Python dependencies
│   ├── server.py                   # Entry point (127.0.0.1:8000, reload=True)
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, error handling & SPA static mount
│   │   ├── utils_geo.py            # Haversine distance calculation
│   │   ├── api/routes/             # aqi, weather, location, explorer, guidance, health
│   │   ├── calculations/           # cpcb_aqi.py (India CPCB NAQI sub-indices)
│   │   ├── core/                   # config.py (.env loader), exceptions.py, logging.py
│   │   ├── models/                 # aqi.py (Location, Station, StationSpread, AQIResponse)
│   │   ├── providers/              # base, cpcb, waqi, openmeteo, openweather, groq, notifications
│   │   └── services/               # container, aqi_service, weather_service, location_service,
│   │                               # guidance_service, data_validation_service, cache_service,
│   │                               # india_locations
│   └── tests/                      # Pytest suite (API, NAQI math, validation, providers, geo)
└── frontend/
    ├── index.html
    ├── package.json                # React 18, Vite 6, Tailwind CSS v4, Framer Motion, Lucide
    ├── vite.config.js              # Proxies /api/* -> http://127.0.0.1:8000 in development
    └── src/
        ├── App.jsx                 # 6 routes & MotionConfig reducedMotion="user"
        ├── airwise.css             # Emerald theme tokens, typography & scrollbar utilities
        ├── lib/                    # api.js (typed fetch boundary) & airwise.js (helpers)
        ├── components/             # AirWiseOrb, AirWiseBuddy, AgentWidget,
        │                           # LiveArchitectureFlow, MotionPrimitives, Navbar,
        │                           # CitySearchConsole, AqiSpectrumBar, DiurnalForecastCard
        └── pages/                  # LandingPage, DashboardPage, RoutinesPage, ExplorerPage,
                                    # ChatPage (airwise.ai), ImpactPage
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

| Variable | Default / Required | Purpose |
| :--- | :--- | :--- |
| `AIRWISE_ENV` | `development` | Environment label |
| `GROQ_API_KEY` | Optional (`""`) | Enables live `airwise.ai` responses via Groq (falls back to question-aware guidance when blank) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Primary Groq chat model with automatic fallback across supported models |
| `WAQI_API_TOKEN` | Optional (`""`) | Enables live WAQI nearest-station + `v2/map/bounds` city-average station readings |
| `OPENWEATHER_API_KEY` | Optional (`""`) | Enables OpenWeatherMap current meteorology (falls back to Open-Meteo weather) |
| `CPCB_API_BASE_URL` | Optional (`""`) | Authorized CPCB endpoint base URL |
| `CPCB_API_TOKEN` | Optional (`""`) | Authorized CPCB bearer/API token |
| `REDIS_URL` | Optional (`""`) | Optional Redis cache URL (defaults to in-memory TTL cache) |

---

## How to Run Locally

### Option 1: Development Mode (2 Terminals with Hot Reload)

```powershell
# 1. Install dependencies
python -m pip install -r backend/requirements.txt
cd frontend
npm install
cd ..
```

```powershell
# 2. Terminal 1 — Start FastAPI backend (http://127.0.0.1:8000)
python backend/server.py
```

```powershell
# 3. Terminal 2 — Start Vite dev server (http://localhost:5173)
cd frontend
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.

### Option 2: Single-Origin Production Mode (One Port)

```powershell
cd frontend
npm install
npm run build
cd ..
python backend/server.py
```

Open `http://127.0.0.1:8000` (FastAPI serves both `/api/*` and `frontend/dist`).

### Option 3: Docker Container

```powershell
docker build -t airwise .
docker run --rm -p 8000:8000 --env-file .env airwise
```

---

## Running Tests & Verification

```powershell
python -m pytest backend/tests -v
```

```powershell
cd frontend
npm run build
```

---

## API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Service status and architecture metadata |
| `/api/aqi?city=Delhi&refresh=false` | `GET` | Current AQI, station spread summary, WAQI `sub_indices` / pollutants, and warnings |
| `/api/weather?city=Delhi` | `GET` | Current weather (`OpenWeatherMap` or `Open-Meteo`) |
| `/api/location?latitude=...&longitude=...` | `GET` | Reverse geocoding for browser GPS |
| `/api/current?latitude=...&longitude=...` | `GET` | Combined AQI + weather payload |
| `/api/aqi/states` | `GET` | Indian state capital readings & station counts |
| `/api/aqi/cities?state=Delhi` | `GET` | Cities within a selected state |
| `/api/aqi/search?q=Pune` | `GET` | Geocoded Indian city autocomplete |
| `/api/chat`, `/api/agent` | `POST` | Grounded GenAI Q&A (`airwise.ai` page & floating buddy) |
| `/api/routine` | `POST` | Tailored daily protocols, indoor air steps & low-emission alternatives |
| `/api/impact` | `POST` | Exposure, household air & environmental impact analysis |
| `/api/v2/aqi/current` | `GET` | Normalized v2 AQI schema with provenance |
| `/api/v2/aqi/nearby-stations` | `GET` | Nearby stations within radius with distance & live AQI |
| `/api/v2/aqi/forecast` | `GET` | 72-hour Open-Meteo hourly forecast |
| `/api/v2/aqi/sources` | `GET` | Active & unconfigured backend adapters |

---

## Deploying Live

### Vercel (`vercel.json` Services — Beta)
1. Import `shyamsm10/Air-Wise-AQI-assistant` into Vercel (`vercel.json` pairs the Vite `frontend` service and FastAPI `backend` service under one URL).
2. Add `GROQ_API_KEY`, `GROQ_MODEL`, `WAQI_API_TOKEN`, and `OPENWEATHER_API_KEY` in Project Environment Variables.

### Render (`render.yaml` Blueprint)
1. In [Render](https://render.com), choose **New + → Blueprint**, connect this repository (`render.yaml`), and enter your secret keys (`GROQ_API_KEY`, `WAQI_API_TOKEN`, `OPENWEATHER_API_KEY`).

---

AirWise provides educational air-quality information and is not medical advice.
