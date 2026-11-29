import { motion } from 'framer-motion'
import { GENTLE_SPRING } from './MotionPrimitives'

export function AqiSpectrumBar({ value = 0, showPointer = true }) {
  const numeric = Math.max(0, Math.min(500, Number(value) || 0))
  const percent = Math.max(2, Math.min(98, (numeric / 500) * 100))

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex justify-between label-sm text-on-surface-variant">
        <span>0 (Good)</span>
        <span>100 (Mod.)</span>
        <span>200 (Elev.)</span>
        <span>300 (Poor)</span>
        <span>400+ (Sev.)</span>
      </div>
      <div
        className="relative w-full h-3.5 rounded-full bg-surface-container-high overflow-hidden flex gap-0.5 p-0.5"
        role="img"
        aria-label={`AQI scale indicator at ${numeric} out of 500`}
      >
        <div className="h-full bg-emerald-500 w-[10%] rounded-l-full" title="Good (0-50)" />
        <div className="h-full bg-lime-500 w-[10%]" title="Satisfactory / Moderate (51-100)" />
        <div className="h-full bg-amber-400 w-[20%]" title="Moderate / Elevated (101-200)" />
        <div className="h-full bg-orange-500 w-[20%]" title="Poor (201-300)" />
        <div className="h-full bg-red-600 w-[20%]" title="Very Poor (301-400)" />
        <div className="h-full bg-rose-900 w-[20%] rounded-r-full" title="Severe (401-500)" />
      </div>
      {showPointer && (
        <div className="relative w-full h-5">
          <motion.div
            animate={{ left: `${percent}%` }}
            transition={GENTLE_SPRING}
            className="absolute -top-0.5 flex flex-col items-center -translate-x-1/2"
          >
            <span className="w-0 h-0 border-l-[5px] border-r-[5px] border-b-[6px] border-l-transparent border-r-transparent border-b-on-surface" />
            <span className="label-sm font-bold text-on-surface bg-surface-container px-1.5 rounded tabular-nums">
              {numeric} Now
            </span>
          </motion.div>
        </div>
      )}
    </div>
  )
}
