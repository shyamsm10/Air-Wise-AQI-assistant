import { motion, useReducedMotion } from 'framer-motion'
import { Bot, CloudSun, Database, Globe, Radio, Server, ShieldCheck } from 'lucide-react'
import { FIGMA_EASE } from './MotionPrimitives'

/**
 * Interactive animated architecture telemetry diagram showing live data flowing
 * from external providers -> FastAPI precedence & AI backend -> React UI.
 */
export function LiveArchitectureFlow({ aqi, weather, sourcesInfo, city }) {
  const reduceMotion = useReducedMotion()
  const activeAqiSource = aqi?.source || 'Open-Meteo'
  const activeWeatherSource = weather?.source || 'Open-Meteo'
  const groqLive = Boolean(sourcesInfo?.integrations?.find(i => i.name === 'Groq LLM')?.enabled)
  const cpcbLive = Boolean(sourcesInfo?.sources?.find(s => s.name === 'CPCB')?.enabled)
  const waqiLive = Boolean(sourcesInfo?.sources?.find(s => s.name === 'WAQI')?.enabled)
  const stationCount = aqi?.station_summary?.station_count

  return (
    <div className="rounded-2xl bg-[#041411] text-[#f4fffc] p-5 sm:p-6 border border-[#008378]/35 shadow-sm overflow-hidden relative">
      {/* Ambient Emerald Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 w-72 h-72 rounded-full bg-radial from-[#4edea3]/18 via-[#00685f]/10 to-transparent blur-2xl"
      />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6ffbbe]">
            <span className="w-2 h-2 rounded-full bg-[#4edea3] animate-pulse" />
            Live Pipeline Architecture • {city}
          </span>
          <h3 className="text-lg font-bold text-white mt-0.5">
            How Your Request Flows Through AirWise Right Now
          </h3>
        </div>
        <span className="px-3 py-1 rounded-full bg-white/8 border border-white/15 text-[11px] font-semibold text-[#89f5e7]">
          Active AQI: {activeAqiSource}
          {stationCount > 1 ? ` (${stationCount} stations)` : ''}
        </span>
      </div>

      {/* 3-Stage Animated Architectural Pipeline */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-11 gap-3 items-stretch">
        {/* Stage 1: React Client */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, ease: FIGMA_EASE }}
          className="lg:col-span-3 rounded-xl bg-[#08211c] border border-[#246f61] p-4 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center gap-2 text-[#6ffbbe]">
            <Globe size={16} aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wider">1. Browser / UI</span>
          </div>
          <p className="text-xs text-[#c7e6df] leading-relaxed">
            React UI &amp; <strong className="text-white">airwise.ai</strong> send location or prompt via{' '}
            <code className="text-[#6ffbbe]">/api/*</code> with zero exposed API keys.
          </p>
          <span className="text-[11px] text-[#8fd3cc] font-medium">
            Requesting: {city}
          </span>
        </motion.div>

        {/* Animated Flow Connector 1 -> 2 */}
        <div className="hidden lg:flex lg:col-span-1 items-center justify-center relative" aria-hidden="true">
          <div className="w-full h-0.5 bg-[#195347] relative overflow-hidden rounded-full">
            {!reduceMotion && (
              <motion.div
                animate={{ x: ['-100%', '220%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                className="w-1/2 h-full bg-gradient-to-r from-transparent via-[#6ffbbe] to-transparent"
              />
            )}
          </div>
        </div>

        {/* Stage 2: FastAPI Precedence & Guardrails */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.08, ease: FIGMA_EASE }}
          className="lg:col-span-3 rounded-xl bg-[#092721] border border-[#4edea3]/55 p-4 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[#6ffbbe] text-xs font-bold uppercase tracking-wider">
              <Server size={16} aria-hidden="true" />
              2. FastAPI Engine
            </span>
            <Database size={14} className="text-[#89f5e7]" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1.5 text-[11px]">
            <div
              className={`px-2.5 py-1 rounded-lg flex items-center justify-between ${
                activeAqiSource === 'CPCB'
                  ? 'bg-[#008378]/45 border border-[#6ffbbe] text-white font-semibold'
                  : 'bg-white/5 text-[#88b3aa]'
              }`}
            >
              <span>1. CPCB Official</span>
              <span>{cpcbLive ? 'Live' : 'Off'}</span>
            </div>
            <div
              className={`px-2.5 py-1 rounded-lg flex items-center justify-between ${
                activeAqiSource === 'WAQI'
                  ? 'bg-[#008378]/45 border border-[#6ffbbe] text-white font-semibold'
                  : 'bg-white/5 text-[#88b3aa]'
              }`}
            >
              <span>2. WAQI Bounds Avg</span>
              <span>{waqiLive ? 'Active' : 'Off'}</span>
            </div>
            <div
              className={`px-2.5 py-1 rounded-lg flex items-center justify-between ${
                activeAqiSource === 'Open-Meteo'
                  ? 'bg-[#008378]/45 border border-[#6ffbbe] text-white font-semibold'
                  : 'bg-white/5 text-[#88b3aa]'
              }`}
            >
              <span>3. Open-Meteo Fallback</span>
              <span>Ready</span>
            </div>
          </div>
        </motion.div>

        {/* Animated Flow Connector 2 -> 3 */}
        <div className="hidden lg:flex lg:col-span-1 items-center justify-center relative" aria-hidden="true">
          <div className="w-full h-0.5 bg-[#195347] relative overflow-hidden rounded-full">
            {!reduceMotion && (
              <motion.div
                animate={{ x: ['-100%', '220%'] }}
                transition={{ duration: 1.5, delay: 0.45, repeat: Infinity, ease: 'linear' }}
                className="w-1/2 h-full bg-gradient-to-r from-transparent via-[#4edea3] to-transparent"
              />
            )}
          </div>
        </div>

        {/* Stage 3: Live Providers + Grounded AI */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.16, ease: FIGMA_EASE }}
          className="lg:col-span-3 rounded-xl bg-[#08211c] border border-[#246f61] p-4 flex flex-col justify-between gap-2"
        >
          <span className="flex items-center gap-2 text-[#6ffbbe] text-xs font-bold uppercase tracking-wider">
            <Radio size={15} aria-hidden="true" />
            3. Live Providers
          </span>
          <div className="flex flex-col gap-1.5 text-[11px]">
            <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-white/6">
              <span className="flex items-center gap-1.5 text-[#dbeee9]">
                <ShieldCheck size={13} className="text-[#4edea3]" /> AQI Source
              </span>
              <span className="font-bold text-[#6ffbbe]">{activeAqiSource}</span>
            </div>
            <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-white/6">
              <span className="flex items-center gap-1.5 text-[#dbeee9]">
                <CloudSun size={13} className="text-[#89f5e7]" /> Weather
              </span>
              <span className="font-bold text-[#89f5e7]">{activeWeatherSource}</span>
            </div>
            <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-white/6">
              <span className="flex items-center gap-1.5 text-[#dbeee9]">
                <Bot size={13} className="text-[#6ffbbe]" /> AI Copilot
              </span>
              <span className="font-bold text-[#6ffbbe]">
                {groqLive ? 'Groq LLM' : 'Fallback'}
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
