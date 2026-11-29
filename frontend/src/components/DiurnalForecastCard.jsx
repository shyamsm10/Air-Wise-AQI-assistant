import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { CalendarClock, Info, Sun, TrendingUp } from 'lucide-react'
import { FIGMA_EASE, SMART_SPRING } from './MotionPrimitives'

export function DiurnalForecastCard({ forecast, loading, error }) {
  const series = useMemo(() => {
    const times = forecast?.hourly?.time || []
    const values = forecast?.hourly?.us_aqi || []
    if (!times.length || !values.length) return []

    const now = Date.now()
    const points = []
    for (let i = 0; i < times.length; i += 1) {
      const value = values[i]
      if (value == null) continue
      const ts = new Date(times[i]).getTime()
      if (!Number.isNaN(ts) && ts >= now - 3600 * 1000) {
        points.push({ time: times[i], value: Math.round(value) })
      }
      if (points.length >= 24) break
    }
    return points
  }, [forecast])

  const stats = useMemo(() => {
    if (series.length < 2) return null
    let minIdx = 0
    let maxIdx = 0
    series.forEach((p, idx) => {
      if (p.value < series[minIdx].value) minIdx = idx
      if (p.value > series[maxIdx].value) maxIdx = idx
    })
    return {
      min: { ...series[minIdx], idx: minIdx },
      max: { ...series[maxIdx], idx: maxIdx },
    }
  }, [series])

  const formatTime = iso => {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleString([], { weekday: 'short', hour: 'numeric' })
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.42, ease: FIGMA_EASE }}
      className="flex flex-col gap-4 p-6 sm:p-8 rounded-2xl bg-surface-container-lowest shadow-md border border-surface-container"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <TrendingUp size={20} className="text-primary" aria-hidden="true" />
            <h2 className="headline-md text-on-surface font-bold">24-Hour Diurnal AQI Trajectory</h2>
          </div>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Open-Meteo hourly US EPA AQI model projection across boundary-layer dispersion shifts
          </p>
        </div>

        {stats && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SMART_SPRING}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container text-on-secondary-container self-start md:self-auto"
          >
            <Sun size={16} aria-hidden="true" />
            <span className="label-md font-bold">
              Optimal Relief Window: {formatTime(stats.min.time)} (~{stats.min.value} AQI)
            </span>
          </motion.div>
        )}
      </div>

      {loading && series.length === 0 ? (
        <div className="h-48 rounded-xl bg-surface-container-low animate-pulse" aria-label="Loading forecast" />
      ) : series.length >= 2 && stats ? (
        <>
          <ForecastSvg series={series} stats={stats} formatTime={formatTime} />
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 label-sm text-on-surface-variant bg-surface-container-low px-4 py-2.5 rounded-xl">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-tertiary" />
              Lowest projected window: <strong className="text-on-surface">{formatTime(stats.min.time)} (~{stats.min.value} AQI)</strong>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-error" />
              Projected peak: <strong className="text-on-surface">{formatTime(stats.max.time)} (~{stats.max.value} AQI)</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-outline">
              <CalendarClock size={14} aria-hidden="true" />
              Open-Meteo Model Forecast
            </span>
          </div>
        </>
      ) : (
        <div className="p-4 rounded-xl bg-surface-container-low flex items-center gap-3 text-sm text-on-surface-variant">
          <Info size={18} className="text-outline shrink-0" aria-hidden="true" />
          <span>
            {error
              ? 'Hourly forecast is temporarily unavailable right now.'
              : 'Hourly forecast appears once location coordinates resolve.'}
          </span>
        </div>
      )}
    </motion.section>
  )
}

function ForecastSvg({ series, stats, formatTime }) {
  const width = 900
  const height = 230
  const padLeft = 44
  const padRight = 20
  const padTop = 34
  const padBottom = 34
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const maxVal = Math.max(...series.map(p => p.value), 100)
  const minVal = Math.max(0, Math.min(...series.map(p => p.value)) - 20)
  const span = Math.max(30, maxVal - minVal)

  const coords = series.map((point, idx) => {
    const x = padLeft + (idx / (series.length - 1)) * plotW
    const y = padTop + plotH - ((point.value - minVal) / span) * plotH
    return { x, y, ...point }
  })

  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${padTop + plotH} L ${coords[0].x.toFixed(1)} ${padTop + plotH} Z`

  const minCoord = coords[stats.min.idx]
  const maxCoord = coords[stats.max.idx]
  const bandX = Math.max(padLeft, (minCoord?.x || padLeft) - 55)
  const bandW = Math.min(115, width - padRight - bandX)
  const tickIndices = [0, Math.floor(coords.length * 0.25), Math.floor(coords.length * 0.5), Math.floor(coords.length * 0.75), coords.length - 1]

  return (
    <div className="relative w-full pt-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-52 sm:h-56 overflow-visible"
        role="img"
        aria-label="24-hour modeled AQI forecast chart"
      >
        <defs>
          <linearGradient id="stitchAqiFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#00685f" stopOpacity="0.25" />
            <stop offset="65%" stopColor="#00685f" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#00685f" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="reliefBandFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#216963" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#216963" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <motion.rect
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          x={bandX}
          y={padTop - 16}
          width={bandW}
          height={plotH + 16}
          rx="8"
          fill="url(#reliefBandFill)"
        />
        <text x={bandX + bandW / 2} y={padTop - 4} textAnchor="middle" className="fill-secondary text-[10px] font-bold uppercase tracking-wider">
          Relief Window
        </text>

        {[0, 0.5, 1].map((ratio, idx) => {
          const y = padTop + plotH * ratio
          const val = Math.round(maxVal - span * ratio)
          return (
            <g key={idx}>
              <line x1={padLeft} x2={width - padRight} y1={y} y2={y} stroke="#e0e3e5" strokeDasharray="3 3" />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" className="fill-outline text-[10px]">
                {val}
              </text>
            </g>
          )
        })}

        <motion.path
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.15 }}
          d={areaPath}
          fill="url(#stitchAqiFill)"
        />
        <motion.path
          key={linePath}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.05, ease: FIGMA_EASE }}
          d={linePath}
          fill="none"
          stroke="#00685f"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {minCoord && (
          <motion.g
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...SMART_SPRING, delay: 0.55 }}
          >
            <circle cx={minCoord.x} cy={minCoord.y} r="5.5" fill="#00855b" stroke="#ffffff" strokeWidth="2" />
            <text
              x={minCoord.x}
              y={Math.min(padTop + plotH - 8, minCoord.y + 18)}
              textAnchor="middle"
              className="fill-tertiary text-[11px] font-bold"
            >
              Low (~{minCoord.value})
            </text>
          </motion.g>
        )}

        {maxCoord && (
          <motion.g
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...SMART_SPRING, delay: 0.65 }}
          >
            <circle cx={maxCoord.x} cy={maxCoord.y} r="5.5" fill="#ba1a1a" stroke="#ffffff" strokeWidth="2" />
            <text
              x={maxCoord.x}
              y={Math.max(14, maxCoord.y - 10)}
              textAnchor="middle"
              className="fill-error text-[11px] font-bold"
            >
              Peak (~{maxCoord.value})
            </text>
          </motion.g>
        )}

        <line x1={padLeft} x2={width - padRight} y1={padTop + plotH} y2={padTop + plotH} stroke="#bcc9c6" />
        {tickIndices.map(i => {
          const pt = coords[i]
          if (!pt) return null
          return (
            <text
              key={i}
              x={pt.x}
              y={height - 10}
              textAnchor={i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle'}
              className="fill-on-surface-variant text-[11px]"
            >
              {formatTime(pt.time)}
            </text>
          )
        })}
      </svg>
    </div>
  )
}
