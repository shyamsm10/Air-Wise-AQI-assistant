import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarClock,
  Car,
  CheckCircle2,
  Droplets,
  Home,
  Info,
  Leaf,
  Loader2,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingDown,
  Wind,
} from 'lucide-react'
import { DiurnalForecastCard } from '../components/DiurnalForecastCard'
import { FIGMA_EASE, SMART_SPRING } from '../components/MotionPrimitives'
import { api } from '../lib/api'
import { COMMUTE_MODES, HOUSEHOLD_PROFILES, compassDirection } from '../lib/airwise'

export function RoutinesPage({
  city,
  coordinates,
  data,
  household,
  setHousehold,
}) {
  const { aqi, weather } = data
  const [commuteMode, setCommuteMode] = useState('mixed')
  const [hasPurifier, setHasPurifier] = useState(false)
  const [routineTab, setRoutineTab] = useState('plan')
  const [routineData, setRoutineData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [forecast, setForecast] = useState(null)
  const [forecastLoading, setForecastLoading] = useState(false)

  const activeLat = coordinates?.latitude ?? aqi?.location?.latitude
  const activeLon = coordinates?.longitude ?? aqi?.location?.longitude

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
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
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [city, coordinates, household, commuteMode, hasPurifier])

  useEffect(() => {
    if (activeLat == null || activeLon == null) return undefined
    let active = true
    setForecastLoading(true)
    api
      .forecast(activeLat, activeLon)
      .then(res => {
        if (active) setForecast(res.forecast)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setForecastLoading(false)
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
    return `${label} (~${best.value} AQI)`
  }, [forecast])

  const plan = routineData?.content
  const steps = plan?.steps || []
  const indoorActions = plan?.indoor_actions || []
  const alternatives = plan?.lower_emission_alternatives || []
  const windSpeed = Number(weather?.wind_speed ?? 0)
  const humidity = Number(weather?.humidity ?? 0)
  const temp = weather?.temperature ?? '--'

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-8">
      {/* Top Reassurance Banner & Quick Status Stat Strip */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="flex flex-col gap-2 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container label-sm tracking-wider uppercase font-semibold">
              <span className="w-2 h-2 rounded-full bg-tertiary" />
              Micro-Climate Advisory
            </span>
            <span className="text-on-surface-variant label-sm">
              • {aqi?.city || city} ({aqi?.aqi ?? '--'} AQI)
            </span>
          </div>
          <h1 className="headline-lg text-primary tracking-tight font-bold">
            Plan Your Day &amp; Smart Routines
          </h1>
          <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
            {plan?.summary ||
              'Calibrated guidance tailored to local air quality and meteorological dispersion. Schedule errands, children’s activities, and ventilation when air mixes better.'}
          </p>
        </div>

        {/* Quick Status Stat Strip */}
        <div className="flex items-center gap-3 bg-surface-container-lowest p-2.5 rounded-2xl shadow-sm border border-surface-container self-start lg:self-auto">
          <div className="px-3.5 py-1.5 flex flex-col">
            <span className="label-sm text-on-surface-variant uppercase tracking-wider">
              Lowest Model Window
            </span>
            <span className="headline-sm text-tertiary font-bold flex items-center gap-1.5 text-base sm:text-lg">
              <Sun size={18} className="text-tertiary" aria-hidden="true" />
              {cleanestWindow || 'Checking forecast…'}
            </span>
          </div>
          <div className="w-px h-9 bg-surface-container-highest" />
          <div className="px-3.5 py-1.5 flex flex-col">
            <span className="label-sm text-on-surface-variant uppercase tracking-wider">
              Guidance Source
            </span>
            <span className="headline-sm text-primary font-bold text-base sm:text-lg">
              {routineData?.mode === 'groq' ? 'Groq + Local' : 'Evidence-Based'}
            </span>
          </div>
        </div>
      </section>

      {/* Household & Commute Personalization Bar */}
      <section className="p-5 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-xs flex flex-col gap-4">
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
            <label htmlFor="routines-commute" className="label-sm text-on-surface-variant">
              Typical Commute:
            </label>
            <select
              id="routines-commute"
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
            <span>{hasPurifier ? 'HEPA purifier available' : 'No HEPA purifier at home'}</span>
          </button>
        </div>
      </section>

      {/* 1. Exposure Trajectory Chart */}
      <DiurnalForecastCard forecast={forecast} loading={forecastLoading} error="" />

      {/* 2. Daily Decision Matrix (Stitch 2x2 Actionable Protocol) */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="label-sm text-primary uppercase font-bold tracking-wider">
              Actionable Protocol
            </span>
            <h2 className="headline-lg text-on-surface font-bold">
              {plan?.title || 'Daily Decision Matrix'}
            </h2>
          </div>

          <div className="inline-flex p-1 bg-surface-container-high rounded-xl self-start sm:self-auto" role="tablist" aria-label="Routine views">
            {[
              ['plan', 'Plan Your Day'],
              ['indoor', 'At Home Haven'],
              ['choices', 'Lower-Impact Choices'],
            ].map(([id, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={routineTab === id}
                key={id}
                onClick={() => setRoutineTab(id)}
                className={`relative px-3.5 py-1.5 rounded-lg label-md transition-colors cursor-pointer ${
                  routineTab === id
                    ? 'text-primary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {routineTab === id && (
                  <motion.span
                    layoutId="routines-page-tab"
                    transition={SMART_SPRING}
                    className="absolute inset-0 rounded-lg bg-surface-container-lowest shadow-xs"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-error-container/60 text-on-error-container text-sm" role="alert">
            {error}
          </div>
        )}

        {loading && steps.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-outline py-6">
            <Loader2 size={18} className="animate-spin text-primary" aria-hidden="true" />
            <span>Building routine for {city}…</span>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {steps.map((step, idx) => {
                    const highlight = idx === 2
                    return (
                      <motion.article
                        key={`${step.time}-${idx}`}
                        whileHover={{ y: -2 }}
                        transition={SMART_SPRING}
                        className={`rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4 border ${
                          highlight
                            ? 'bg-gradient-to-br from-secondary-container/40 via-surface-container-lowest to-surface-container-lowest ring-1 ring-tertiary/20 border-transparent'
                            : 'bg-surface-container-lowest border-surface-container'
                        }`}
                      >
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full label-sm font-bold ${
                                highlight
                                  ? 'bg-tertiary-container text-on-tertiary-container'
                                  : 'bg-surface-container-high text-on-surface-variant'
                              }`}
                            >
                              <CalendarClock size={14} aria-hidden="true" />
                              {step.time}
                            </span>
                            <span className="label-sm font-semibold px-2.5 py-0.5 rounded-full bg-surface-container text-primary uppercase">
                              {step.category}
                            </span>
                          </div>

                          <div className="flex items-start gap-3 mt-1">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                highlight ? 'bg-tertiary/10 text-tertiary' : 'bg-surface-container text-primary'
                              }`}
                            >
                              {highlight ? (
                                <Sun size={20} aria-hidden="true" />
                              ) : idx === 3 ? (
                                <Home size={20} aria-hidden="true" />
                              ) : (
                                <ShieldCheck size={20} aria-hidden="true" />
                              )}
                            </div>
                            <p className="text-sm sm:text-base text-on-surface font-semibold leading-relaxed">
                              {step.action}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`flex items-center justify-between p-3 rounded-xl label-sm ${
                            highlight ? 'bg-tertiary/10 text-tertiary' : 'bg-surface-container-low/70 text-on-surface-variant'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <TrendingDown size={15} className="text-tertiary shrink-0" aria-hidden="true" />
                            <span>{step.impact}</span>
                          </span>
                        </div>
                      </motion.article>
                    )
                  })}
                </div>
              ) : routineTab === 'indoor' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {indoorActions.map((tip, idx) => (
                    <motion.div
                      key={idx}
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className="p-6 rounded-2xl bg-surface-container-lowest border border-surface-container flex flex-col gap-3 shadow-xs"
                    >
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Home size={19} aria-hidden="true" />
                      </div>
                      <p className="text-sm text-on-surface font-medium leading-relaxed">{tip}</p>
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
                      className="p-6 rounded-2xl bg-secondary-container/25 border border-secondary/20 flex flex-col gap-3 shadow-xs"
                    >
                      <div className="w-10 h-10 rounded-xl bg-tertiary/15 text-tertiary flex items-center justify-center">
                        <Leaf size={19} aria-hidden="true" />
                      </div>
                      <p className="text-sm text-on-surface font-medium leading-relaxed">{alt}</p>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* 3. Meteorological Diagnostics Strip (Real Weather Data) */}
      <section className="bg-surface-container-lowest rounded-2xl p-6 sm:p-8 shadow-sm border border-surface-container flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <span className="label-sm text-primary uppercase font-bold tracking-wider">
              Meteorological Diagnostics
            </span>
            <h2 className="headline-sm text-on-surface font-bold">
              Weather &amp; Dispersion Drivers in {city}
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 bg-secondary-container/50 px-3.5 py-1.5 rounded-full">
            <Sparkles size={14} className="text-secondary" aria-hidden="true" />
            <span className="label-sm text-on-secondary-container font-semibold">
              Source: {weather?.source || 'Open-Meteo'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-2">
            <div className="flex justify-between items-center text-on-surface-variant label-sm">
              <span>SURFACE WIND</span>
              <span className={`font-semibold ${windSpeed < 9 ? 'text-error' : 'text-tertiary'}`}>
                {windSpeed < 9 ? 'Stagnant' : windSpeed < 16 ? 'Moderate' : 'Active'}
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="headline-lg text-on-surface font-extrabold tabular-nums">{windSpeed}</span>
              <span className="label-md text-on-surface-variant">km/h ({compassDirection(weather?.wind_deg)})</span>
            </div>
            <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
              <motion.div
                className="bg-primary h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(10, (windSpeed / 25) * 100))}%` }}
                transition={{ duration: 0.75, ease: FIGMA_EASE }}
              />
            </div>
            <span className="label-sm text-on-surface-variant mt-0.5">
              {windSpeed < 9 ? 'Calm winds slow down smog clearing' : 'Wind movement assists surface mixing'}
            </span>
          </div>

          <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-2">
            <div className="flex justify-between items-center text-on-surface-variant label-sm">
              <span>TEMPERATURE</span>
              <span className="text-primary font-semibold">{weather?.condition || 'Clear'}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="headline-lg text-on-surface font-extrabold tabular-nums">{temp}°C</span>
              <span className="label-md text-on-surface-variant">Feels {weather?.feels_like ?? '--'}°C</span>
            </div>
            <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
              <motion.div
                className="bg-primary h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(10, ((Number(temp) || 20) / 45) * 100))}%` }}
                transition={{ duration: 0.75, delay: 0.08, ease: FIGMA_EASE }}
              />
            </div>
            <span className="label-sm text-on-surface-variant mt-0.5">
              Cool mornings/evenings can trap ground-level haze
            </span>
          </div>

          <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-2">
            <div className="flex justify-between items-center text-on-surface-variant label-sm">
              <span>REL. HUMIDITY</span>
              <span className="text-secondary font-semibold">
                {humidity >= 70 ? 'High Moisture' : 'Moderate'}
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="headline-lg text-on-surface font-extrabold tabular-nums">{humidity}%</span>
              <Droplets size={15} className="text-secondary ml-1" aria-hidden="true" />
            </div>
            <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
              <motion.div
                className="bg-secondary h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, humidity)}%` }}
                transition={{ duration: 0.75, delay: 0.16, ease: FIGMA_EASE }}
              />
            </div>
            <span className="label-sm text-on-surface-variant mt-0.5">
              High humidity with cool air favours morning mist
            </span>
          </div>

          <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-2">
            <div className="flex justify-between items-center text-on-surface-variant label-sm">
              <span>PROVENANCE</span>
              <span className="text-tertiary font-semibold">Verified</span>
            </div>
            <div className="flex items-baseline gap-1">
              <CheckCircle2 size={22} className="text-tertiary" aria-hidden="true" />
              <span className="headline-sm text-tertiary font-bold ml-1">{aqi?.source}</span>
            </div>
            <span className="label-sm text-on-surface-variant mt-1 leading-snug">
              {plan?.provenance_note}
            </span>
          </div>
        </div>

        {plan?.weather_context && (
          <div className="flex items-start gap-2.5 p-3.5 bg-surface-container-low rounded-xl text-sm text-on-surface-variant">
            <Info size={17} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <span>{plan.weather_context}</span>
          </div>
        )}
      </section>
    </div>
  )
}
