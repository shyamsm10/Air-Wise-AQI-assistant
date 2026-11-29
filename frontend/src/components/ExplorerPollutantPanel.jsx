import { motion } from 'framer-motion'
import { Clock, Radio } from 'lucide-react'
import { FIGMA_EASE } from './MotionPrimitives'
import { POLLUTANT_META } from '../lib/airwise'

/**
 * Displays reported pollutant concentrations or WAQI provider sub-indices
 * alongside AirWise's freshness and failover documentation.
 */
export function ExplorerPollutantPanel({ aqi, city, pollutantDetails }) {
  const subIndices = Object.entries(aqi?.sub_indices || {})

  return (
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
              const meta = POLLUTANT_META[key] || {
                label: item.pollutant.toUpperCase(),
                barMax: 200,
                unit: item.unit || 'µg/m³',
              }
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
        ) : subIndices.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {subIndices.map(([key, val]) => {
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
  )
}
