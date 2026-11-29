import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Droplets,
  Home,
  Info,
  Leaf,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Thermometer,
  Unplug,
  Wind,
  X,
} from 'lucide-react'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { AqiSpectrumBar } from '../components/AqiSpectrumBar'
import { CitySearchConsole } from '../components/CitySearchConsole'
import { DiurnalForecastCard } from '../components/DiurnalForecastCard'
import { LiveArchitectureFlow } from '../components/LiveArchitectureFlow'
import { FIGMA_EASE, SMART_SPRING } from '../components/MotionPrimitives'
import { api } from '../lib/api'
import {
  COMMUTE_MODES,
  HOUSEHOLD_PROFILES,
  POLLUTANT_META,
  compassDirection,
  formatObservedTime,
  formatRelativeAge,
  formatStandardLabel,
  getToneStyle,
  isStaleData,
  provenanceInfo,
} from '../lib/airwise'

export function DashboardPage({
  city,
  coordinates,
  usingDeviceLocation,
  data,
  chooseCity,
  locateMe,
  locating,
  locationMessage,
  household,
  setHousehold,
}) {
  const { aqi, weather, loading, error, refresh } = data
  const [commuteMode, setCommuteMode] = useState('mixed')
  const [hasPurifier, setHasPurifier] = useState(false)
  const [routineData, setRoutineData] = useState(null)
  const [routineLoading, setRoutineLoading] = useState(true)
  const [routineError, setRoutineError] = useState('')
  const [routineTab, setRoutineTab] = useState('plan')

  const [forecast, setForecast] = useState(null)
  const [forecastLoading, setForecastLoading] = useState(false)
  const [forecastError, setForecastError] = useState('')
  const [stations, setStations] = useState(null)
  const [sourcesInfo, setSourcesInfo] = useState(null)
  const [switchModalOpen, setSwitchModalOpen] = useState(false)

  const activeLat = coordinates?.latitude ?? aqi?.location?.latitude
  const activeLon = coordinates?.longitude ?? aqi?.location?.longitude

  useEffect(() => {
    let active = true
    setRoutineLoading(true)
    setRoutineError('')
    api
      .routine({
        city,
        latitude: coordinates?.latitude,
        longitude: coordinates?.longitude,
        household,
        commute_mode: commuteMode,
        has_purifier: hasPurifier,
      })
      .then(res => {
        if (active) setRoutineData(res)
      })
      .catch(err => {
        if (active) setRoutineError(err.message)
      })
      .finally(() => {
        if (active) setRoutineLoading(false)
      })
    return () => {
      active = false
    }
  }, [city, coordinates, household, commuteMode, hasPurifier])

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

  useEffect(() => {
    if (activeLat == null || activeLon == null) return undefined
    let active = true
    setForecastLoading(true)
    setForecastError('')
    api
      .forecast(activeLat, activeLon)
      .then(res => {
        if (active) setForecast(res.forecast)
      })
      .catch(err => {
        if (active) setForecastError(err.message)
      })
      .finally(() => {
        if (active) setForecastLoading(false)
      })

    api
      .nearbyStations(activeLat, activeLon)
      .then(res => {
        if (active) setStations(res)
      })
      .catch(() => {
        if (active) setStations(null)
      })
    return () => {
      active = false
    }
  }, [activeLat, activeLon])

  const cleanestWindow = useMemo(() => {
    const times = forecast?.hourly?.time || []
    const values = forecast?.hourly?.us_aqi || []
    const now = Date.now()
    let best = null
    for (let i = 0; i < times.length; i += 1) {
      if (values[i] == null) continue
      const ts = new Date(times[i]).getTime()
      if (!Number.isNaN(ts) && ts >= now && ts <= now + 36 * 3600 * 1000) {
        if (!best || values[i] < best.value) {
          best = { time: times[i], value: Math.round(values[i]) }
        }
      }
    }
    if (!best) return null
    const label = new Date(best.time).toLocaleString([], { weekday: 'short', hour: 'numeric' })
    return `${label} (AQI ~${best.value})`
  }, [forecast])

  const prov = provenanceInfo(aqi)
  const toneStyle = getToneStyle(aqi?.category?.tone)
  const stale = isStaleData(aqi)
  const observed = formatObservedTime(aqi?.observed_at || aqi?.updated)
  const age = formatRelativeAge(aqi?.observed_at || aqi?.updated)
  const displayCity = aqi?.city?.split(',')[0] || city

  const pollutantList = aqi?.pollutant_details?.length
    ? aqi.pollutant_details
    : Object.entries(aqi?.pollutants || {}).map(([pollutant, concentration]) => ({
        pollutant,
        concentration,
        unit: POLLUTANT_META[pollutant]?.unit || 'µg/m³',
      }))
  const visiblePollutants = pollutantList
    .filter(item => item.concentration !== null && item.concentration !== undefined)
    .slice(0, 4)

  const plan = routineData?.content
  const steps = plan?.steps || []
  const indoorActions = plan?.indoor_actions || []
  const alternatives = plan?.lower_emission_alternatives || []
  const windSpeed = Number(weather?.wind_speed ?? 0)

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-7">
      {/* SECTION 1: Station Provenance & Location Header */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface-container-lowest/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-surface-container">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <Compass size={26} aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="headline-md text-on-surface font-bold tracking-tight">
                  {aqi?.city || city}
                  {aqi?.location?.state ? `, ${aqi.location.state}` : ''}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container label-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                  {usingDeviceLocation ? 'GPS Coordinates Active' : 'City Lookup'}
                </span>
              </div>
              <p className="text-sm text-on-surface-variant mt-0.5">
                {activeLat != null && activeLon != null
                  ? `${Number(activeLat).toFixed(3)}° N, ${Number(activeLon).toFixed(3)}° E • ${prov.detail}`
                  : 'Resolving local coordinates…'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => refresh(true)}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface label-md flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin text-primary" aria-hidden="true" />
              ) : (
                <RefreshCw size={16} className="text-primary" aria-hidden="true" />
              )}
              <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSwitchModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary label-md hover:bg-primary-container transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <MapPin size={16} aria-hidden="true" />
              <span>Switch City / Location</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-error-container/70 text-on-error-container text-sm"
            role="alert"
          >
            <AlertTriangle size={17} className="shrink-0" aria-hidden="true" />
            <span>{error} Showing the most recent reading available.</span>
          </div>
        )}

        {stale && (
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-100 text-amber-950 text-sm"
            role="status"
          >
            <Clock size={17} className="shrink-0" aria-hidden="true" />
            <span>
              This station reading is older than 90 minutes ({observed}). Refresh or treat as recent context.
            </span>
          </div>
        )}

        {/* Provenance Bar */}
        <div
          className={`flex flex-col md:flex-row items-start md:items-center justify-between gap-3 px-5 py-3 rounded-xl text-sm border ${
            prov.kind === 'official'
              ? 'bg-tertiary-fixed/25 border-tertiary/20 text-on-surface'
              : prov.kind === 'supplementary'
                ? 'bg-secondary-container/40 border-secondary/20 text-on-surface'
                : 'bg-surface-container-low border-surface-container text-on-surface-variant'
          }`}
        >
          <div className="flex items-center gap-2 flex-wrap label-md">
            <span className="inline-flex items-center gap-1.5 text-primary font-bold bg-surface-container-lowest px-2.5 py-1 rounded-full border border-surface-container">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>{prov.label}</span>
            </span>
            <span className="text-outline">/</span>
            <span>Source: {aqi?.source}</span>
            <span className="text-outline">•</span>
            <span>{formatStandardLabel(aqi?.standard)}</span>
          </div>
          <div className="flex items-center gap-1.5 label-sm text-on-surface-variant shrink-0">
            <Clock size={14} aria-hidden="true" />
            <span>
              Observed: {observed}
              {age ? ` (${age})` : ''}
            </span>
          </div>
        </div>
      </section>

      {/* SECTION 2: Hero AQI Indicator & Atmospheric Dynamics (Stitch 7/5 Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        {/* Left: Major AQI & Pollutants (7 cols) */}
        <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-8 rounded-2xl bg-surface-container-lowest shadow-sm border border-surface-container">
          <div className="flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full ${toneStyle.chip}`}>
                <span className={`w-2 h-2 rounded-full ${toneStyle.dot}`} />
                <span className="label-md font-bold uppercase tracking-wide">
                  {aqi?.category?.label || 'Checking'}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                {aqi?.station_summary?.station_count > 1 && (
                  <span className="px-2.5 py-1 rounded-full bg-secondary-container/50 text-on-secondary-container label-sm font-semibold">
                    {aqi.station_summary.station_count} stations ({aqi.station_summary.min_aqi}–{aqi.station_summary.max_aqi} spread • Nearest {aqi.station_summary.primary_station_aqi})
                  </span>
                )}
                <span className="label-sm text-on-surface-variant">
                  {formatStandardLabel(aqi?.standard)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-5 my-1">
              <div className="flex items-baseline gap-2">
                <AnimatedNumber value={aqi?.aqi} className="display-num text-primary" />
                <span className="headline-sm text-on-surface-variant font-medium">/ 500</span>
              </div>
              <div className="flex-1 max-w-sm">
                <AqiSpectrumBar value={aqi?.aqi} showPointer />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-surface-container-low flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-primary label-md font-bold">
                <ShieldCheck size={17} aria-hidden="true" />
                <span>Family Exposure Guidance</span>
              </div>
              <p className="text-sm text-on-surface leading-relaxed">{aqi?.category?.advice}</p>
            </div>

            {visiblePollutants.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {visiblePollutants.map(item => {
                  const key = item.pollutant.toLowerCase()
                  const meta = POLLUTANT_META[key] || {
                    label: item.pollutant.toUpperCase(),
                    subtitle: 'Measured pollutant',
                    unit: item.unit || 'µg/m³',
                  }
                  return (
                    <div key={key} className="bg-surface-container-high/45 p-3 rounded-xl flex flex-col">
                      <span className="label-sm text-on-surface-variant">{meta.label}</span>
                      <span className="headline-sm text-on-surface font-bold mt-1 tabular-nums">
                        {Number(item.concentration).toFixed(1).replace(/\.0$/, '')}{' '}
                        <span className="text-xs font-normal text-on-surface-variant">
                          {(item.unit || meta.unit).replace('ug/m3', 'µg/m³')}
                        </span>
                      </span>
                      <span className="label-sm text-on-surface-variant mt-0.5 truncate">{meta.subtitle}</span>
                    </div>
                  )
                })}
              </div>
            ) : Object.keys(aqi?.sub_indices || {}).length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {Object.entries(aqi.sub_indices).slice(0, 4).map(([key, val]) => {
                  const meta = POLLUTANT_META[key.toLowerCase()] || {
                    label: key.toUpperCase(),
                    subtitle: 'Provider sub-index',
                  }
                  return (
                    <div key={key} className="bg-surface-container-high/45 p-3 rounded-xl flex flex-col">
                      <span className="label-sm text-on-surface-variant">{meta.label}</span>
                      <span className="headline-sm text-on-surface font-bold mt-1 tabular-nums">
                        {val}{' '}
                        <span className="text-xs font-normal text-on-surface-variant">
                          index
                        </span>
                      </span>
                      <span className="label-sm text-on-surface-variant mt-0.5 truncate">
                        {aqi?.source || 'WAQI'} sub-index
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-surface-container-low flex items-center gap-2.5 text-sm text-on-surface-variant">
                <Info size={17} className="text-primary shrink-0" aria-hidden="true" />
                <span>
                  {aqi?.source} did not supply normalized individual pollutant concentrations for this index.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Atmospheric Dynamics & Boundary Layer Card + Midday Relief Banner (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-surface-container flex flex-col justify-between flex-1 gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wind size={19} className="text-secondary" aria-hidden="true" />
                <span className="label-md text-secondary font-bold uppercase tracking-wider">
                  Atmospheric Dynamics
                </span>
              </div>
              <span className="label-sm text-on-surface-variant bg-surface-container-high px-2.5 py-0.5 rounded-full">
                {windSpeed < 9 ? 'Stagnant Air' : 'Active Mixing'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col">
                <span className="label-sm text-on-surface-variant">Surface Temp</span>
                <span className="headline-md text-on-surface font-semibold mt-0.5 tabular-nums flex items-center gap-1">
                  <Thermometer size={17} className="text-primary" aria-hidden="true" />
                  {weather?.temperature ?? '--'}°C
                </span>
                <span className="label-sm text-on-surface-variant">
                  Feels like {weather?.feels_like ?? '--'}°C
                </span>
              </div>

              <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col">
                <span className="label-sm text-on-surface-variant">Wind Speed</span>
                <span className="headline-md text-on-surface font-semibold mt-0.5 tabular-nums">
                  {windSpeed} <span className="text-sm font-normal">km/h</span>
                </span>
                <span className={`label-sm ${windSpeed < 9 ? 'text-error' : 'text-tertiary'}`}>
                  {compassDirection(weather?.wind_deg)} • {windSpeed < 9 ? 'Low dispersion' : 'Good mixing'}
                </span>
              </div>

              <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col">
                <span className="label-sm text-on-surface-variant">Rel. Humidity</span>
                <span className="headline-md text-on-surface font-semibold mt-0.5 tabular-nums flex items-center gap-1">
                  <Droplets size={17} className="text-secondary" aria-hidden="true" />
                  {weather?.humidity ?? '--'}%
                </span>
                <span className="label-sm text-on-surface-variant">{weather?.condition || 'Clear'}</span>
              </div>

              <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col">
                <span className="label-sm text-on-surface-variant">Weather Source</span>
                <span className="headline-sm text-secondary font-semibold mt-1">
                  {weather?.source || 'Open-Meteo'}
                </span>
                <span className="label-sm text-on-surface-variant">Local meteorology</span>
              </div>
            </div>

            {/* Boundary Layer Dispersion Visualizer */}
            <div className="bg-surface-container-low/70 rounded-xl p-3 flex flex-col gap-1.5">
              <div className="flex justify-between items-center label-sm">
                <span className="text-on-surface-variant">Surface Dispersion Condition</span>
                <span className="text-primary font-semibold">
                  {windSpeed < 9 ? 'Calm / Trapping Risk' : 'Ventilated Air Flow'}
                </span>
              </div>
              <svg className="w-full h-11 text-primary" fill="none" viewBox="0 0 340 46" aria-hidden="true">
                <line stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" x1="0" x2="340" y1="42" y2="42" />
                <motion.path
                  d="M0,13 Q85,10 170,15 T340,12"
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  strokeWidth="2"
                  initial={{ pathLength: 0.4, opacity: 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.2, ease: FIGMA_EASE }}
                />
                <rect fill="currentColor" fillOpacity="0.08" height="27" width="340" x="0" y="15" />
                {[
                  { cx: 55, cy: 28, r: 2, op: 0.45, dx: 12, dur: 5.5 },
                  { cx: 135, cy: 24, r: 2, op: 0.55, dx: -10, dur: 6.5 },
                  { cx: 215, cy: 30, r: 2.2, op: 0.5, dx: 14, dur: 7 },
                  { cx: 290, cy: 24, r: 2, op: 0.6, dx: -12, dur: 6 },
                ].map((pt, i) => (
                  <motion.circle
                    key={i}
                    cx={pt.cx}
                    cy={pt.cy}
                    fill="currentColor"
                    fillOpacity={pt.op}
                    r={pt.r}
                    animate={{ x: [0, pt.dx, 0], opacity: [pt.op, pt.op * 1.4, pt.op] }}
                    transition={{ duration: pt.dur, repeat: Infinity, ease: 'easeInOut' }}
                  />
                ))}
              </svg>
            </div>
          </div>

          {/* Predicted Midday Relief Window Banner */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: FIGMA_EASE }}
            whileHover={{ y: -2 }}
            className="bg-primary text-on-primary rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-on-primary/15 flex items-center justify-center shrink-0">
                <Sun size={20} aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="label-md font-semibold">Lowest Projected Model Window</span>
                <span className="text-xs text-on-primary/85">
                  {cleanestWindow || 'Fetching Open-Meteo 36h projection…'}
                </span>
              </div>
            </div>
            <a
              href="#routines-matrix"
              className="px-3 py-1.5 bg-on-primary text-primary label-sm rounded-xl font-bold whitespace-nowrap hover:bg-surface transition-colors"
            >
              Daily Plan
            </a>
          </motion.div>
        </div>
      </section>

      {/* 24-Hour Diurnal Trajectory */}
      <DiurnalForecastCard forecast={forecast} loading={forecastLoading} error={forecastError} />

      {/* SECTION 3: Structured 3-Tab Operational Family Defense */}
      <section className="flex flex-col gap-5" id="routines-matrix">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="label-md text-secondary font-bold uppercase tracking-wider">
              Operational Family Defense • {displayCity}
            </span>
            <h2 className="headline-lg text-on-surface tracking-tight">
              {plan?.title || 'Daily Action Protocols & Home Strategy'}
            </h2>
          </div>

          <div className="inline-flex p-1 bg-surface-container-high rounded-xl self-start">
            {[
              ['plan', 'Plan Your Day'],
              ['indoor', 'At Home & Indoor'],
              ['choices', 'Community Impact'],
            ].map(([id, label]) => (
              <button
                type="button"
                key={id}
                onClick={() => setRoutineTab(id)}
                className={`relative px-4 py-2 rounded-lg label-md font-semibold transition-colors cursor-pointer ${
                  routineTab === id
                    ? 'text-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {routineTab === id && (
                  <motion.span
                    layoutId="dash-routine-tab"
                    transition={SMART_SPRING}
                    className="absolute inset-0 rounded-lg bg-surface-container-lowest shadow-xs"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Household & Lifestyle Filters */}
        <div className="p-4 sm:p-5 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-xs flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Household profile">
            <span className="label-sm text-outline uppercase mr-1">Household:</span>
            {HOUSEHOLD_PROFILES.map(profile => (
              <button
                type="button"
                key={profile.id}
                onClick={() => setHousehold(profile.id)}
                className={`px-3 py-1.5 rounded-full label-sm transition-colors cursor-pointer ${
                  household === profile.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {profile.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-surface-container-low">
            <div className="flex items-center gap-2.5">
              <Car size={16} className="text-primary" aria-hidden="true" />
              <label htmlFor="dash-commute" className="label-sm text-on-surface-variant">
                Commute:
              </label>
              <select
                id="dash-commute"
                value={commuteMode}
                onChange={e => setCommuteMode(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-container-high text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {COMMUTE_MODES.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={hasPurifier}
                onClick={() => setHasPurifier(v => !v)}
                className={`inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full label-sm border transition-colors cursor-pointer ${
                  hasPurifier
                    ? 'bg-secondary-container/60 border-primary/30 text-on-secondary-container'
                    : 'bg-surface-container-low border-surface-container-high text-on-surface-variant'
                }`}
              >
                <span
                  className={`w-7 h-4 rounded-full relative transition-colors ${
                    hasPurifier ? 'bg-primary' : 'bg-outline-variant'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                      hasPurifier ? 'translate-x-3' : ''
                    }`}
                  />
                </span>
                <span>{hasPurifier ? 'HEPA purifier at home' : 'No HEPA purifier'}</span>
              </button>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low text-primary label-sm">
                <Sparkles size={13} aria-hidden="true" />
                {routineData?.mode === 'groq' ? 'Groq + Local Data' : 'Evidence-Based'}
              </span>
            </div>
          </div>
        </div>

        {routineError && (
          <div className="p-3.5 rounded-xl bg-error-container/60 text-on-error-container text-sm" role="alert">
            {routineError}
          </div>
        )}

        {routineLoading && steps.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map(n => (
              <div key={n} className="h-44 rounded-2xl bg-surface-container-low animate-pulse" />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={routineTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: FIGMA_EASE }}
            >
              {routineTab === 'plan' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                  {steps.map((step, idx) => (
                    <motion.article
                      key={`${step.time}-${idx}`}
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className={`flex flex-col justify-between p-6 rounded-2xl shadow-xs border ${
                        idx === 2
                          ? 'bg-secondary-container/25 border-secondary/20'
                          : 'bg-surface-container-lowest border-surface-container'
                      }`}
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface label-sm font-bold">
                            {step.time}
                          </span>
                          {idx === 2 ? (
                            <Sun size={19} className="text-tertiary" aria-hidden="true" />
                          ) : idx === 3 ? (
                            <Home size={19} className="text-primary" aria-hidden="true" />
                          ) : (
                            <ShieldCheck size={19} className="text-secondary" aria-hidden="true" />
                          )}
                        </div>
                        <p className="label-sm uppercase tracking-wide text-primary font-semibold">
                          {step.category || 'Daily Guidance'}
                        </p>
                        <p className="text-sm text-on-surface font-medium leading-relaxed">{step.action}</p>
                      </div>

                      <div className="mt-5 pt-3 border-t border-surface-container flex items-start gap-2 label-sm text-on-surface-variant">
                        <Leaf size={15} className="text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{step.impact}</span>
                      </div>
                    </motion.article>
                  ))}
                </div>
              ) : routineTab === 'indoor' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {indoorActions.map((tip, idx) => (
                    <motion.div
                      key={idx}
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className="p-6 rounded-2xl bg-surface-container-lowest border border-surface-container flex flex-col gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Home size={18} aria-hidden="true" />
                      </div>
                      <p className="text-sm text-on-surface leading-relaxed font-medium">{tip}</p>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {alternatives.map((alt, idx) => (
                    <motion.div
                      key={idx}
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className="p-6 rounded-2xl bg-secondary-container/25 border border-secondary/20 flex flex-col gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl bg-tertiary/15 text-tertiary flex items-center justify-center">
                        <Leaf size={18} aria-hidden="true" />
                      </div>
                      <p className="text-sm text-on-surface leading-relaxed font-medium">{alt}</p>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* SECTION 4: Multi-Source Provenance & Nearby Stations */}
      <section className="flex flex-col gap-5" aria-label="Stations and provider provenance">
        <div className="flex flex-col gap-1">
          <span className="label-md text-secondary font-bold uppercase tracking-wider">
            Multi-Source Provenance &amp; Verification
          </span>
          <h2 className="headline-lg text-on-surface tracking-tight">How Your District AQI is Computed</h2>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            AirWise checks authorized CPCB stations first, supplementary WAQI stations second, and clearly labels Open-Meteo model estimates when ground stations are unavailable.
          </p>
        </div>

        <LiveArchitectureFlow aqi={aqi} weather={weather} sourcesInfo={sourcesInfo} city={displayCity} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-2xl bg-surface-container-lowest border border-surface-container flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="headline-sm text-on-surface font-bold">Nearby Monitoring Stations</h3>
              <span className="px-2.5 py-1 rounded-full bg-surface-container label-sm text-on-surface-variant">
                {stations?.stations?.length || 0} found
              </span>
            </div>

            {stations?.stations?.length > 0 ? (
              <ul className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
                {stations.stations.slice(0, 10).map(st => (
                  <li
                    key={`${st.source}-${st.id}`}
                    className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <b className="text-sm text-on-surface block truncate">{st.name}</b>
                      <span className="label-sm text-on-surface-variant">
                        {st.source} • {st.distance_km != null ? `${st.distance_km} km away` : 'Coordinates logged'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {st.aqi != null && (
                        <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary label-sm font-bold tabular-nums">
                          {st.aqi} AQI
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed/40 text-tertiary label-sm font-bold">
                        {st.available ? 'Active' : 'Offline'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4 rounded-xl bg-surface-container-low flex items-start gap-3 text-sm text-on-surface-variant">
                <Radio size={18} className="text-outline shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  No authorized CPCB or WAQI station keys are returning nearby stations for {displayCity}. AirWise honestly displays Open-Meteo model estimates instead.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-surface-container-lowest border border-surface-container flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="headline-sm text-on-surface font-bold">Backend Provider Adapters</h3>
              <span className="label-sm text-outline">API keys stay on the FastAPI backend</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[...(sourcesInfo?.sources || []), ...(sourcesInfo?.integrations || [])].map(item => (
                <div
                  key={item.name}
                  className="p-3.5 rounded-xl bg-surface-container-low flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    {item.enabled ? (
                      <CheckCircle2 size={17} className="text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Unplug size={17} className="text-outline shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div>
                      <b className="text-sm text-on-surface block">{item.name}</b>
                      <span className="label-sm text-on-surface-variant leading-snug block">{item.note}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full label-sm shrink-0 ${
                      item.enabled
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-surface-container-highest text-outline'
                    }`}
                  >
                    {item.enabled ? (item.type === 'model_estimate' ? 'Model' : 'Live') : 'Unconfigured'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* DISTRICT SWITCHER MODAL */}
      <AnimatePresence>
        {switchModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Switch city or location"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={SMART_SPRING}
              className="bg-surface-container-lowest max-w-2xl w-full rounded-2xl shadow-2xl p-6 flex flex-col gap-4 border border-surface-container-high"
            >
              <div className="flex items-center justify-between">
                <h3 className="headline-sm font-bold text-on-surface">Switch Monitoring City</h3>
                <button
                  type="button"
                  onClick={() => setSwitchModalOpen(false)}
                  aria-label="Close modal"
                  className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <CitySearchConsole
                initialCity={city}
                onChooseCity={next => {
                  setSwitchModalOpen(false)
                  chooseCity(next)
                }}
                locateMe={() => {
                  setSwitchModalOpen(false)
                  locateMe()
                }}
                locating={locating}
                locationMessage={locationMessage}
                aqi={aqi}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
