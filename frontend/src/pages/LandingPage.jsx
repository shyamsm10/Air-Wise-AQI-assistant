import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Home,
  Info,
  Lightbulb,
  Navigation,
  Satellite,
  ShieldCheck,
  Users,
  Wind,
} from 'lucide-react'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { AqiSpectrumBar } from '../components/AqiSpectrumBar'
import { CitySearchConsole } from '../components/CitySearchConsole'
import {
  AmbientMistBackdrop,
  AtmosphericCard,
  FIGMA_EASE,
  StaggerGroup,
  StaggerItem,
} from '../components/MotionPrimitives'
import { api } from '../lib/api'
import {
  compassDirection,
  formatStandardLabel,
  getToneStyle,
  provenanceInfo,
} from '../lib/airwise'

export function LandingPage({
  city,
  data,
  chooseCity,
  go,
  locateMe,
  locating,
  locationMessage,
}) {
  const { aqi, weather, loading } = data
  const [sourcesInfo, setSourcesInfo] = useState(null)

  useEffect(() => {
    let active = true
    api
      .sources()
      .then(res => {
        if (active) setSourcesInfo(res)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const prov = provenanceInfo(aqi)
  const toneStyle = getToneStyle(aqi?.category?.tone)
  const numericAqi = Math.max(0, Math.min(500, Number(aqi?.aqi) || 0))
  const circumference = 427
  const dashOffset = circumference * (1 - numericAqi / 500)

  const pm25 = aqi?.pollutants?.pm2_5
  const pm10 = aqi?.pollutants?.pm10

  return (
    <div className="flex flex-col w-full">
      <div className="relative w-full overflow-hidden">
        <AmbientMistBackdrop />

        {/* 1. Hero Welcoming & Location Console */}
        <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-10">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-9">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container/60 text-on-secondary-container label-md mb-5 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-tertiary" />
              <span>National Clean Air Telemetry • Winter Smog Guidance</span>
            </div>
            <h1 className="display-lg text-primary tracking-tight mb-4">
              Clear, calm guidance for every breath your family takes.
            </h1>
            <p className="text-base sm:text-lg text-on-surface-variant max-w-2xl leading-relaxed">
              Location-aware air quality readings, local weather dispersion context, and low-emission daily routines for families navigating severe winter pollution.
            </p>
          </div>

          <CitySearchConsole
            initialCity={city}
            onChooseCity={chooseCity}
            locateMe={locateMe}
            locating={locating}
            locationMessage={locationMessage}
            aqi={aqi}
          />
        </section>
      </div>

      {/* 2. Current Air Preview Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-4 w-full">
        <div className="relative bg-surface-container-lowest rounded-2xl p-6 lg:p-8 shadow-md border border-surface-container">
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Telemetry & Status */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Navigation size={19} className="text-primary" aria-hidden="true" />
                    <h2 className="headline-sm text-on-surface font-bold">
                      {aqi?.city || city}
                      {aqi?.location?.state ? `, ${aqi.location.state}` : ''}
                    </h2>
                  </div>
                  <p className="text-sm text-on-surface-variant pl-7">
                    {prov.detail} • {formatStandardLabel(aqi?.standard)}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container text-on-surface-variant label-sm">
                  <ShieldCheck size={15} className="text-secondary" aria-hidden="true" />
                  <span>{loading ? 'Updating…' : prov.shortLabel}</span>
                </div>
              </div>

              <div className="bg-surface-container-low p-4 rounded-xl flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center text-primary shrink-0 mt-0.5">
                  <Lightbulb size={18} aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <h3 className="label-md text-on-surface font-semibold">
                    Micro-climate Observation • {weather?.condition || 'Local Weather'}
                  </h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {aqi?.category?.advice}
                  </p>
                </div>
              </div>

              {/* 4-Tile Snapshot */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col gap-1">
                  <span className="label-sm text-on-surface-variant">PM2.5 Respirable</span>
                  <div className="flex items-baseline gap-1">
                    <span className="headline-md text-on-surface font-bold tabular-nums">
                      {pm25 != null ? Math.round(pm25) : '—'}
                    </span>
                    <span className="label-sm text-outline">{pm25 != null ? 'µg/m³' : 'N/A'}</span>
                  </div>
                  <div className="w-full bg-surface-container-highest h-1 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${pm25 != null ? Math.min(100, (pm25 / 150) * 100) : 0}%` }}
                    />
                  </div>
                </div>

                <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col gap-1">
                  <span className="label-sm text-on-surface-variant">PM10 Coarse</span>
                  <div className="flex items-baseline gap-1">
                    <span className="headline-md text-on-surface font-bold tabular-nums">
                      {pm10 != null ? Math.round(pm10) : '—'}
                    </span>
                    <span className="label-sm text-outline">{pm10 != null ? 'µg/m³' : 'N/A'}</span>
                  </div>
                  <div className="w-full bg-surface-container-highest h-1 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${pm10 != null ? Math.min(100, (pm10 / 250) * 100) : 0}%` }}
                    />
                  </div>
                </div>

                <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col gap-1">
                  <span className="label-sm text-on-surface-variant">Surface Temp</span>
                  <div className="flex items-baseline gap-1">
                    <span className="headline-md text-on-surface font-bold tabular-nums">
                      {weather?.temperature ?? '--'}°
                    </span>
                    <span className="label-sm text-outline">Celsius</span>
                  </div>
                  <span className="label-sm text-on-surface-variant mt-1">
                    {weather?.humidity ?? '--'}% humidity
                  </span>
                </div>

                <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col gap-1">
                  <span className="label-sm text-on-surface-variant">Wind Dispersion</span>
                  <div className="flex items-baseline gap-1">
                    <span className="headline-md text-on-surface font-bold tabular-nums">
                      {weather?.wind_speed ?? '--'}
                    </span>
                    <span className="label-sm text-outline">km/h</span>
                  </div>
                  <span className="label-sm text-outline mt-1">
                    {compassDirection(weather?.wind_deg)} breeze
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => go('/dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-secondary text-on-primary label-md transition-all active:scale-[0.98] cursor-pointer"
                >
                  <span>View Full District Dashboard</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => go('/chat')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface label-md transition-colors cursor-pointer"
                >
                  <Bot size={17} className="text-primary" aria-hidden="true" />
                  <span>Ask AirAI About School &amp; Sports</span>
                </button>
              </div>
            </div>

            {/* Right: AQI Ring Dial & Spectrum Visualizer */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 bg-surface-container-low rounded-2xl">
              <div className="flex items-center justify-between w-full mb-3 gap-2">
                <span className="label-sm text-on-surface-variant uppercase tracking-wider font-semibold">
                  {formatStandardLabel(aqi?.standard)}
                </span>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full label-sm font-semibold ${toneStyle.chip}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${toneStyle.dot}`} />
                  {aqi?.category?.label || 'Checking'}
                </span>
              </div>

              <div
                className="relative w-44 h-44 flex items-center justify-center my-2"
                aria-label={`Current AQI ${numericAqi}`}
              >
                <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160" role="img" aria-hidden="true">
                  <circle
                    className="text-surface-container-highest"
                    cx="80"
                    cy="80"
                    fill="none"
                    r="68"
                    stroke="currentColor"
                    strokeWidth="12"
                  />
                  <motion.circle
                    cx="80"
                    cy="80"
                    fill="none"
                    r="68"
                    stroke={toneStyle.ring}
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: dashOffset }}
                    transition={{ duration: 0.95, ease: FIGMA_EASE }}
                    strokeLinecap="round"
                    strokeWidth="12"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <AnimatedNumber value={numericAqi} className="display-num text-on-surface leading-none" />
                  <span className="label-sm text-outline mt-1 font-semibold uppercase">AQI Points</span>
                </div>
              </div>

              <div className="text-center mt-2 mb-4">
                <span className={`inline-block px-4 py-1 rounded-full label-md font-bold ${toneStyle.chip}`}>
                  {aqi?.category?.label || 'Checking'}
                </span>
                <p className="text-xs text-on-surface-variant mt-2 max-w-xs leading-relaxed">
                  {aqi?.data_quality === 'ESTIMATED'
                    ? 'Atmospheric model estimate from Open-Meteo; useful for broad local planning.'
                    : 'Station-reported air quality reading with local weather dispersion context.'}
                </p>
              </div>

              <AqiSpectrumBar value={numericAqi} showPointer={false} />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Core Feature Highlights (Stitch 3 Editorial Cards) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <span className="label-md text-primary uppercase tracking-wider font-semibold">
              Evidence-Based Interventions
            </span>
            <h2 className="headline-lg text-on-surface font-bold mt-1">
              Designed for Indian households facing winter inversion.
            </h2>
          </div>
          <p className="text-sm text-on-surface-variant max-w-md">
            AirWise bridges environmental health guidance with pragmatic, achievable family habits rather than unhelpful alarms.
          </p>
        </div>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1 */}
          <StaggerItem>
            <AtmosphericCard
              as="button"
              type="button"
              onClick={() => go('/dashboard')}
              className="w-full h-full text-left group bg-surface-container-lowest rounded-2xl p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow border border-surface-container cursor-pointer"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-secondary-container/50 text-secondary flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <Users size={24} aria-hidden="true" />
                </div>
                <span className="label-sm text-outline uppercase tracking-wider font-semibold">
                  Pediatric &amp; Geriatric
                </span>
                <h3 className="headline-sm text-on-surface font-bold mt-1 mb-2.5">
                  Family Environmental Health
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Household sensitivity profiles, school outdoor play guidance, and calmer activity pacing calibrated to local air quality.
                </p>
              </div>
              <div className="mt-6 pt-4 bg-surface-container-low -mx-6 -mb-6 p-5 rounded-b-2xl flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-on-surface label-md">
                  <span>Daily Routine Matrix</span>
                  <span className="font-semibold text-tertiary">5 Household Profiles</span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant label-sm">
                  <CheckCircle2 size={15} className="text-primary" aria-hidden="true" />
                  <span>Includes asthma &amp; elder guidance</span>
                </div>
              </div>
            </AtmosphericCard>
          </StaggerItem>

          {/* Card 2 */}
          <StaggerItem>
            <AtmosphericCard
              as="button"
              type="button"
              onClick={() => go('/chat')}
              className="w-full h-full text-left group bg-surface-container-lowest rounded-2xl p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow border border-surface-container cursor-pointer"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <Home size={24} aria-hidden="true" />
                </div>
                <span className="label-sm text-outline uppercase tracking-wider font-semibold">
                  Indoor Micro-Climate
                </span>
                <h3 className="headline-sm text-on-surface font-bold mt-1 mb-2.5">
                  Smart Daily Routines &amp; AirAI
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Hourly model projections identifying cleaner airing windows, kitchen exhaust habits, and practical indoor air advice.
                </p>
              </div>
              <div className="mt-6 pt-4 bg-surface-container-low -mx-6 -mb-6 p-5 rounded-b-2xl flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-on-surface label-md">
                  <span>Grounded Assistant</span>
                  <span className="font-semibold text-primary">Live Telemetry Context</span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant label-sm">
                  <Wind size={15} className="text-primary" aria-hidden="true" />
                  <span>Cooking, purifier &amp; ventilation advice</span>
                </div>
              </div>
            </AtmosphericCard>
          </StaggerItem>

          {/* Card 3 */}
          <StaggerItem>
            <AtmosphericCard
              as="button"
              type="button"
              onClick={() => go('/impact')}
              className="w-full h-full text-left group bg-surface-container-lowest rounded-2xl p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow border border-surface-container cursor-pointer"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <HeartHandshake size={24} aria-hidden="true" />
                </div>
                <span className="label-sm text-outline uppercase tracking-wider font-semibold">
                  Collective Agency
                </span>
                <h3 className="headline-sm text-on-surface font-bold mt-1 mb-2.5">
                  Community Clean-Air Choices
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Lower-emission commute shifts, errand batching, and smoke-free home habits with honest impact explanations.
                </p>
              </div>
              <div className="mt-6 pt-4 bg-surface-container-low -mx-6 -mb-6 p-5 rounded-b-2xl flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-on-surface label-md">
                  <span>Choice Impact Explorer</span>
                  <span className="font-semibold text-tertiary">Zero Fabricated Claims</span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant label-sm">
                  <CheckCircle2 size={15} className="text-primary" aria-hidden="true" />
                  <span>Test custom household shifts</span>
                </div>
              </div>
            </AtmosphericCard>
          </StaggerItem>
        </StaggerGroup>
      </section>

      {/* 4. Transparency & Sensor Confidence Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 w-full">
        <div className="bg-surface-container-low rounded-2xl p-6 sm:p-8 lg:p-10 border border-surface-container">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 mb-7">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-primary label-md mb-2">
                <Satellite size={17} aria-hidden="true" />
                <span>Data Hierarchy &amp; Ground Truth</span>
              </div>
              <h3 className="headline-lg text-on-surface font-bold mb-2.5">
                Honest sensor confidence, zero artificial smoothing.
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Every index reported on AirWise discloses its source and standard. We never blur atmospheric model estimates with official CPCB regulatory CAAQMS monitors.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
              {(sourcesInfo?.sources || [
                { name: 'CPCB', enabled: false, standard: 'INDIA_CPCB' },
                { name: 'WAQI', enabled: false, standard: 'WAQI_SOURCE_REPORTED' },
                { name: 'Open-Meteo', enabled: true, type: 'model_estimate', standard: 'US_EPA_AQI_MODEL' },
              ]).map(src => (
                <div
                  key={src.name}
                  className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-surface-container-lowest shadow-xs border border-surface-container"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      src.enabled
                        ? src.type === 'model_estimate'
                          ? 'bg-amber-500'
                          : 'bg-tertiary'
                        : 'bg-outline-variant'
                    }`}
                  />
                  <div className="flex flex-col">
                    <span className="label-md text-on-surface font-semibold">
                      {src.name} • {src.enabled ? (src.type === 'model_estimate' ? 'Model Live' : 'Live') : 'Not Configured'}
                    </span>
                    <span className="label-sm text-outline">{src.standard}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-highest/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-outline shrink-0">
                <Info size={18} aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="label-md text-on-surface font-semibold">
                    How we handle telemetry interruptions
                  </span>
                  <span className="px-2 py-0.5 rounded bg-surface text-outline label-sm">
                    Explicit Provenance
                  </span>
                </div>
                <p className="text-sm text-on-surface-variant mt-0.5">
                  Readings older than 90 minutes are tagged <strong className="text-on-surface">Stale</strong>, and model fallbacks are tagged <strong className="text-on-surface">Estimated</strong> rather than disguising uncertainty.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => go('/explore')}
              className="inline-flex items-center gap-1.5 text-primary hover:text-secondary label-md whitespace-nowrap self-start sm:self-center cursor-pointer"
            >
              <Compass size={16} aria-hidden="true" />
              <span>Compare Indian Cities</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
