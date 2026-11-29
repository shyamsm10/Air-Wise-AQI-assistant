import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Loader2,
  MapPin,
  Radio,
  Search,
  Share2,
  ShieldCheck,
  Unplug,
} from 'lucide-react'
import { FIGMA_EASE, SMART_SPRING } from '../components/MotionPrimitives'
import { api } from '../lib/api'
import {
  POLLUTANT_META,
  compassDirection,
  formatObservedTime,
  formatStandardLabel,
  getToneStyle,
  provenanceInfo,
} from '../lib/airwise'

export function ExplorerPage({ city, coordinates, data, chooseCity }) {
  const { aqi, weather } = data
  const [states, setStates] = useState([])
  const [statesLoading, setStatesLoading] = useState(true)
  const [statesError, setStatesError] = useState('')
  const [selected, setSelected] = useState('Delhi')
  const [cities, setCities] = useState([])
  const [citiesLoading, setCitiesLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [stations, setStations] = useState(null)
  const [sourcesInfo, setSourcesInfo] = useState(null)

  const activeLat = coordinates?.latitude ?? aqi?.location?.latitude ?? 28.6139
  const activeLon = coordinates?.longitude ?? aqi?.location?.longitude ?? 77.209

  useEffect(() => {
    let active = true
    setStatesLoading(true)
    setStatesError('')
    api
      .states()
      .then(res => {
        if (active) setStates(res.states || [])
      })
      .catch(err => {
        if (active) setStatesError(err.message)
      })
      .finally(() => {
        if (active) setStatesLoading(false)
      })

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
    let active = true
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

  useEffect(() => {
    let active = true
    setCitiesLoading(true)
    api
      .cities(selected)
      .then(res => {
        if (active) setCities(res.cities || [])
      })
      .catch(() => {
        if (active) setCities([])
      })
      .finally(() => {
        if (active) setCitiesLoading(false)
      })
    return () => {
      active = false
    }
  }, [selected])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      return undefined
    }
    const timer = setTimeout(() => {
      setSearching(true)
      api
        .search(trimmed)
        .then(res => setResults(res.results || []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false))
    }, 280)
    return () => clearTimeout(timer)
  }, [query])

  const prov = provenanceInfo(aqi)
  const highest = [...states].slice(0, 5)
  const cleanest = [...states].sort((a, b) => a.aqi - b.aqi).slice(0, 5)

  const bbox = `${(activeLon - 0.08).toFixed(4)},${(activeLat - 0.06).toFixed(4)},${(activeLon + 0.08).toFixed(4)},${(activeLat + 0.06).toFixed(4)}`
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${activeLat},${activeLon}`

  const pollutantDetails = aqi?.pollutant_details?.length
    ? aqi.pollutant_details
    : Object.entries(aqi?.pollutants || {}).map(([pollutant, concentration]) => ({
        pollutant,
        concentration,
        unit: POLLUTANT_META[pollutant]?.unit || 'µg/m³',
      }))

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-8">
      {/* Top Stitch Sensor Mesh & Target Boundary Card */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container label-sm tracking-wide uppercase">
              Source-Aware Telemetry Mesh
            </span>
            <span className="text-outline">•</span>
            <span className="label-sm text-on-surface-variant flex items-center gap-1">
              <ShieldCheck size={15} className="text-tertiary" aria-hidden="true" />
              {prov.label}
            </span>
          </div>
          <span className="label-sm text-on-surface-variant">
            Observed: <strong className="text-on-surface">{formatObservedTime(aqi?.observed_at || aqi?.updated)}</strong>
          </span>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-surface-container flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-6">
          <div className="flex flex-col gap-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <Share2 size={18} className="text-primary" aria-hidden="true" />
              <span className="label-sm text-primary uppercase font-bold tracking-wider">
                Resolved Target Location
              </span>
            </div>
            <h1 className="headline-lg text-on-surface font-bold tracking-tight">
              {aqi?.city || city}{' '}
              {aqi?.location?.state && (
                <span className="font-normal text-on-surface-variant">({aqi.location.state})</span>
              )}
            </h1>
            <p className="text-sm text-on-surface-variant">
              Standard: <strong className="text-on-surface">{formatStandardLabel(aqi?.standard)}</strong> • Source: {aqi?.source}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-5 p-4 bg-surface-container-low rounded-xl">
            <div className="flex flex-col">
              <span className="label-sm text-on-surface-variant">Geographic Anchor</span>
              <span className="headline-sm text-on-surface font-semibold tabular-nums">
                {Number(activeLat).toFixed(4)}° N, {Number(activeLon).toFixed(4)}° E
              </span>
              <span className="label-sm text-tertiary font-medium">
                Wind: {weather?.wind_speed ?? '--'} km/h {compassDirection(weather?.wind_deg)}
              </span>
            </div>
            <div className="w-px h-10 bg-surface-container-highest hidden sm:block" />
            <div className="flex flex-col">
              <span className="label-sm text-on-surface-variant">Telemetry Mode</span>
              <span className="headline-sm text-primary font-bold">{prov.shortLabel}</span>
              <span className="label-sm text-on-surface-variant">{stations?.stations?.length || 0} nearby stations</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Map + Station Confidence Matrix (Stitch 7 / 5 split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-surface-container flex flex-col gap-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="headline-sm text-on-surface font-bold">Spatial Area &amp; Sensor Map</h2>
              <p className="text-xs text-on-surface-variant">
                Live OpenStreetMap view centered on {aqi?.city || city}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-surface-container-low label-sm text-primary font-semibold">
              {Number(activeLat).toFixed(2)}, {Number(activeLon).toFixed(2)}
            </span>
          </div>

          <div className="relative w-full h-80 sm:h-96 rounded-xl overflow-hidden bg-surface-container-high border border-surface-container">
            <iframe
              title={`Map of ${aqi?.city || city}`}
              src={osmUrl}
              className="w-full h-full border-0"
              loading="lazy"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-surface-container flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="label-sm text-primary uppercase font-bold tracking-wider">
                Multi-Tier Hierarchy
              </span>
              <h2 className="headline-sm text-on-surface font-bold">Source Precedence Matrix</h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container label-sm text-on-surface font-medium">
              Honest Ordering
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <div className="p-4 rounded-xl bg-surface-container-low">
              <div className="flex items-center justify-between">
                <span className="label-sm font-bold text-primary uppercase">Rank 1 • CPCB Official</span>
                <span className="label-sm text-outline">
                  {sourcesInfo?.sources?.find(s => s.name === 'CPCB')?.enabled ? 'Live' : 'Not Configured'}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                Authorized CPCB continuous station concentrations using NAQI sub-index methodology.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-surface-container-low">
              <div className="flex items-center justify-between">
                <span className="label-sm font-bold text-secondary uppercase">Rank 2 • WAQI Supplementary</span>
                <span className="label-sm text-outline">
                  {sourcesInfo?.sources?.find(s => s.name === 'WAQI')?.enabled ? 'Live' : 'Not Configured'}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                Nearest WAQI monitoring station index, retained as provider-reported rather than CPCB NAQI.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-secondary-container/30 border border-secondary/20">
              <div className="flex items-center justify-between">
                <span className="label-sm font-bold text-tertiary uppercase">Rank 3 • Open-Meteo Model</span>
                <span className="label-sm text-tertiary font-bold">Active</span>
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                Atmospheric air-quality model estimate (US EPA AQI scale) used when official ground feeds are unavailable.
              </p>
            </div>
          </div>

          {stations?.stations?.length > 0 && (
            <div className="pt-2 border-t border-surface-container">
              <span className="label-sm text-outline uppercase font-bold block mb-2">
                Detected Nearby Stations ({stations.stations.length})
              </span>
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                {stations.stations.slice(0, 8).map(st => (
                  <div
                    key={`${st.source}-${st.id}`}
                    className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-surface-container-low"
                  >
                    <span className="font-semibold text-on-surface truncate">{st.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {st.aqi != null && (
                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold tabular-nums">
                          {st.aqi} AQI
                        </span>
                      )}
                      <span className="text-on-surface-variant">
                        {st.distance_km ?? '--'} km
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Pollutant Completeness & Outage Protocol (Stitch 7 / 5 split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-surface-container flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="label-sm text-primary font-bold uppercase tracking-wider">Quality Assurance</span>
              <h2 className="headline-sm text-on-surface font-bold">Reported Pollutants for {aqi?.city || city}</h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container label-sm font-semibold">
              {aqi?.data_quality || 'ESTIMATED'}
            </span>
          </div>

          {pollutantDetails.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {pollutantDetails.map(item => {
                const key = item.pollutant.toLowerCase()
                const meta = POLLUTANT_META[key] || { label: item.pollutant.toUpperCase(), barMax: 200, unit: item.unit || 'µg/m³' }
                const pct = Math.max(8, Math.min(100, (Number(item.concentration) / meta.barMax) * 100))
                return (
                  <div key={key} className="p-3 bg-surface-container-low rounded-xl flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="label-sm font-bold text-on-surface">{meta.label}</span>
                      <span className="label-sm text-primary font-bold tabular-nums">
                        {Number(item.concentration).toFixed(1).replace(/\.0$/, '')}
                      </span>
                    </div>
                    <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
                      <motion.div
                        className="bg-primary h-full rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.75, ease: FIGMA_EASE }}
                      />
                    </div>
                    <span className="label-sm text-on-surface-variant">
                      {(item.unit || meta.unit).replace('ug/m3', 'µg/m³')}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : Object.keys(aqi?.sub_indices || {}).length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(aqi.sub_indices).map(([key, val]) => {
                const meta = POLLUTANT_META[key.toLowerCase()] || { label: key.toUpperCase() }
                const pct = Math.max(8, Math.min(100, (Number(val) / 500) * 100))
                return (
                  <div key={key} className="p-3 bg-surface-container-low rounded-xl flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="label-sm font-bold text-on-surface">{meta.label}</span>
                      <span className="label-sm text-primary font-bold tabular-nums">{val}</span>
                    </div>
                    <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
                      <motion.div
                        className="bg-primary h-full rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.75, ease: FIGMA_EASE }}
                      />
                    </div>
                    <span className="label-sm text-on-surface-variant">
                      {aqi?.source || 'WAQI'} sub-index
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-surface-container-low text-sm text-on-surface-variant flex items-center gap-2.5">
              <Radio size={17} className="text-outline shrink-0" aria-hidden="true" />
              <span>Individual pollutant concentrations were not provided by {aqi?.source}.</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-surface-container flex flex-col gap-4">
          <div className="flex items-center gap-2 text-primary">
            <Clock size={20} aria-hidden="true" />
            <h2 className="headline-sm text-on-surface font-bold">Freshness &amp; Failover Protocol</h2>
          </div>
          <div className="flex flex-col gap-3 text-xs text-on-surface-variant">
            <div className="p-3 rounded-xl bg-surface-container-low">
              <strong className="text-on-surface block">0 – 90 min: Fresh Window</strong>
              Station observations within 90 minutes pass validation when required pollutants are present.
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low">
              <strong className="text-on-surface block">90+ min: Stale Warning</strong>
              Older observations are tagged <code className="font-semibold">STALE</code> and flagged clearly in the UI.
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low">
              <strong className="text-on-surface block">Unconfigured / Offline: Explicit Fallback</strong>
              Falls back to Open-Meteo model estimates without ever labeling them as official CPCB readings.
            </div>
          </div>
        </div>
      </section>

      {/* India Regional Explorer */}
      <section className="flex flex-col gap-5 pt-2 border-t border-surface-container">
        <div className="flex flex-col gap-1">
          <span className="label-md text-primary uppercase tracking-wider font-semibold inline-flex items-center gap-1.5">
            <Compass size={15} aria-hidden="true" /> India State &amp; District Explorer
          </span>
          <h2 className="headline-md text-on-surface font-bold">
            Compare Indian states or jump to any city dashboard.
          </h2>
        </div>

        <div className="relative max-w-2xl z-20">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-surface-container-lowest border border-surface-container-high shadow-xs">
            <Search size={18} className="text-primary shrink-0" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search any Indian city or district"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search any Indian city or district (e.g. Jaipur, Varanasi, Kochi)…"
              className="w-full bg-transparent text-sm text-on-surface placeholder:text-outline focus:outline-none"
            />
            {searching && <Loader2 size={16} className="animate-spin text-outline shrink-0" aria-hidden="true" />}
          </div>

          {query.trim().length >= 2 && !searching && results.length === 0 && (
            <p className="mt-2 text-xs text-on-surface-variant">
              No Indian localities matched “{query}”. Try another city name.
            </p>
          )}

          <AnimatePresence>
            {results.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.985 }}
                transition={{ duration: 0.18, ease: FIGMA_EASE }}
                className="absolute top-full left-0 right-0 mt-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high shadow-xl overflow-hidden z-20"
                role="listbox"
                aria-label="Matching cities"
              >
                {results.map(place => (
                  <button
                    type="button"
                    role="option"
                    key={`${place.name}-${place.latitude}-${place.longitude}`}
                    onClick={() => chooseCity(place.name)}
                    className="w-full px-4 py-3 text-left hover:bg-surface-container-low flex items-center justify-between gap-3 border-b border-surface-container-low last:border-b-0 cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-sm text-on-surface">
                      <MapPin size={15} className="text-primary" aria-hidden="true" />
                      {place.name}
                    </span>
                    <span className="text-xs text-outline">
                      {[place.state, place.country].filter(Boolean).join(', ')}
                    </span>
                    <ChevronRight size={16} className="text-outline" aria-hidden="true" />
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {statesError && (
          <div
            className="flex items-center gap-2.5 p-4 rounded-xl bg-error-container/70 text-on-error-container text-sm"
            role="alert"
          >
            <AlertTriangle size={17} aria-hidden="true" />
            <span>Could not load state readings: {statesError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="headline-sm font-bold text-on-surface">State Capital Overview</h3>
              <span className="label-sm text-outline">Click a state to view regional cities</span>
            </div>

            {statesLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                  <div key={n} className="h-24 rounded-xl bg-surface-container-low animate-pulse" />
                ))}
              </div>
            ) : states.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {states.map(item => {
                  const active = selected === item.state
                  const tone = getToneStyle(item.category?.tone)
                  return (
                    <motion.button
                      type="button"
                      key={item.state}
                      aria-pressed={active}
                      onClick={() => setSelected(item.state)}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      transition={SMART_SPRING}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-secondary-container/35 border-primary shadow-xs'
                          : 'bg-surface-container-low/70 border-surface-container hover:bg-surface-container'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="label-md font-bold text-on-surface truncate">{item.state}</span>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${tone.dot}`} />
                      </div>
                      <div className="headline-md font-extrabold text-on-surface tabular-nums mt-1.5">
                        {item.aqi}
                      </div>
                      <span className="label-sm text-on-surface-variant block truncate">
                        {item.capital} • {item.station_summary?.station_count > 1 ? `${item.station_summary.station_count} stations` : item.category?.label}
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-on-surface-variant">State readings are currently unavailable.</p>
            )}
          </div>

          <div className="lg:col-span-4 flex flex-col gap-5">
            <RankCard title="Highest AQI Today" rows={highest} loading={statesLoading} onSelect={chooseCity} />
            <RankCard title="Cleanest Today" rows={cleanest} loading={statesLoading} onSelect={chooseCity} />
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="lg:max-w-xs">
            <span className="label-sm text-primary uppercase tracking-wider font-bold">Regional Drill Down</span>
            <h3 className="headline-md font-bold text-on-surface mt-1">{selected} Cities</h3>
            <p className="text-sm text-on-surface-variant mt-1">
              Select a city to open its full live dashboard and routine planner.
            </p>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {citiesLoading ? (
              [1, 2, 3, 4].map(n => (
                <div key={n} className="h-24 rounded-xl bg-surface-container-low animate-pulse" />
              ))
            ) : cities.length > 0 ? (
              cities.map(item => {
                const tone = getToneStyle(item.category?.tone)
                return (
                  <button
                    type="button"
                    key={item.city}
                    onClick={() => chooseCity(item.city)}
                    className="p-4 rounded-xl bg-surface-container-low hover:bg-secondary-container/40 border border-surface-container text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="label-md font-bold text-on-surface">{item.city}</span>
                      <span className={`w-2 h-2 rounded-full ${tone.dot}`} />
                    </div>
                    <div className="headline-md font-extrabold text-on-surface tabular-nums mt-1.5">
                      {item.aqi}
                    </div>
                    <span className="label-sm text-on-surface-variant block">
                      {item.category?.label} • {formatStandardLabel(item.standard)}
                    </span>
                  </button>
                )
              })
            ) : (
              <p className="text-sm text-on-surface-variant col-span-full">
                No city readings available for {selected} right now.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Backend Provider Adapters */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...(sourcesInfo?.sources || []), ...(sourcesInfo?.integrations || [])].map(item => (
          <div
            key={item.name}
            className="p-4 bg-surface-container-lowest rounded-2xl shadow-xs border border-surface-container flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              {item.enabled ? (
                <CheckCircle2 size={17} className="text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Unplug size={17} className="text-outline shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <b className="text-sm text-on-surface block">{item.name}</b>
                <span className="text-xs text-on-surface-variant leading-snug block">{item.note}</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full label-sm shrink-0 ${
                item.enabled
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container-highest text-outline'
              }`}
            >
              {item.enabled ? (item.type === 'model_estimate' ? 'Model' : 'Active') : 'Unconfigured'}
            </span>
          </div>
        ))}
      </section>
    </div>
  )
}

function RankCard({ title, rows, loading, onSelect }) {
  return (
    <div className="p-5 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
      <h3 className="label-md uppercase tracking-wider text-on-surface-variant font-bold">{title}</h3>
      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map(n => (
            <div key={n} className="h-8 rounded-lg bg-surface-container-low animate-pulse" />
          ))}
        </div>
      ) : rows.length > 0 ? (
        <div className="flex flex-col divide-y divide-surface-container-low">
          {rows.map((row, idx) => {
            const tone = getToneStyle(row.category?.tone)
            return (
              <button
                type="button"
                key={row.state}
                onClick={() => onSelect(row.capital || row.state)}
                className="py-2.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low px-2 rounded-lg transition-colors cursor-pointer"
              >
                <span className="label-sm text-outline w-6">0{idx + 1}</span>
                <span className="label-md text-on-surface font-semibold flex-1">{row.state}</span>
                <span className={`px-2 py-0.5 rounded-full label-sm font-bold tabular-nums ${tone.chip}`}>
                  {row.aqi}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-sm text-on-surface-variant">Unavailable</p>
      )}
    </div>
  )
}
