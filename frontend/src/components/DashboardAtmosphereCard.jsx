import { motion } from 'framer-motion'
import { Droplets, Sun, Thermometer, Wind } from 'lucide-react'
import { FIGMA_EASE } from './MotionPrimitives'
import { compassDirection } from '../lib/airwise'

const DISPERSION_PARTICLES = [
  { cx: 55, cy: 28, r: 2, op: 0.45, dx: 12, dur: 5.5 },
  { cx: 135, cy: 24, r: 2, op: 0.55, dx: -10, dur: 6.5 },
  { cx: 215, cy: 30, r: 2.2, op: 0.5, dx: 14, dur: 7 },
  { cx: 290, cy: 24, r: 2, op: 0.6, dx: -12, dur: 6 },
]

/**
 * Displays surface meteorology, animated boundary-layer dispersion visualizer,
 * and the predicted lowest-AQI relief window banner.
 */
export function DashboardAtmosphereCard({ weather, cleanestWindow }) {
  const windSpeed = Number(weather?.wind_speed ?? 0)

  return (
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
            {DISPERSION_PARTICLES.map((pt, i) => (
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
  )
}
