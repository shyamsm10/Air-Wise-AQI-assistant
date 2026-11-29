import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CheckCircle2,
  HeartPulse,
  Home,
  Info,
  Leaf,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Wind,
} from 'lucide-react'
import { FIGMA_EASE, SMART_SPRING } from '../components/MotionPrimitives'
import { api } from '../lib/api'
import { HOUSEHOLD_PROFILES } from '../lib/airwise'

const CHOICE_SECTIONS = [
  {
    badge: 'A',
    title: 'Low-Emission Daily Routines',
    subtitle: 'Practical mobility & timing adaptations during surface inversion layers.',
    tag: 'Mobility & Timing',
    items: [
      {
        category: 'Commute Adaptation',
        title: 'Take metro or public transport instead of a solo vehicle trip',
        routine: 'Shift one regular road commute to metro, bus, or carpool during peak traffic hours.',
        reason: 'Reduces time inside curbside tailpipe plumes and avoids cold-start vehicle emissions.',
      },
      {
        category: 'Thermal Window Timing',
        title: 'Combine errands into one midday trip',
        routine: 'Batch grocery, pharmacy, and local errands into a single trip during afternoon mixing hours.',
        reason: 'Solar warming often disperses surface haze better midday while cutting extra cold engine starts.',
      },
    ],
  },
  {
    badge: 'B',
    title: 'Indoor Air Quality Improvements',
    subtitle: 'Preventing particulate buildup inside your home during winter smog.',
    tag: 'Sanctuary Maintenance',
    items: [
      {
        category: 'Culinary Aerosol Control',
        title: 'Use pot lids, lower frying heat, and run kitchen exhaust while cooking',
        routine: 'Switch on the kitchen exhaust fan and cover pans before high-heat frying or tempering.',
        reason: 'Captures fine cooking droplets at the source so they do not spread into bedrooms.',
      },
      {
        category: 'Clean-Air Space',
        title: 'Set up one clean-air room with windows sealed during smog spikes',
        routine: 'Keep drafts closed in the main bedroom or living room and damp-mop dust instead of dry sweeping.',
        reason: 'Creates a steadier recovery space for sleep and prevents settled dust from resuspending.',
      },
    ],
  },
  {
    badge: 'C',
    title: 'Sustainable Community Alternatives',
    subtitle: 'Collective habits that protect neighbours and reduce local emissions.',
    tag: 'Civic Protection',
    items: [
      {
        category: 'Open-Smoke Prevention',
        title: 'Compost dry leaves and avoid open waste or solid-fuel burning',
        routine: 'Choose composting or municipal collection for garden waste rather than burning piles.',
        reason: 'Prevents dense localized smoke plumes at breathing height across neighbouring homes.',
      },
      {
        category: 'Route Selection',
        title: 'Walk on quieter side streets set back from arterial traffic',
        routine: 'Choose residential or park-edge lanes instead of congested main roads for short walks.',
        reason: 'Fresh vehicle exhaust drops rapidly a short distance away from busy traffic lanes.',
      },
    ],
  },
]

export function ImpactPage({ city, coordinates, data, household, setHousehold }) {
  const { aqi } = data
  const [selectedAction, setSelectedAction] = useState(CHOICE_SECTIONS[0].items[0].title)
  const [customAction, setCustomAction] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const customInputRef = useRef(null)

  const analyze = async actionText => {
    const target = (actionText || '').trim()
    if (!target) return
    setLoading(true)
    setError('')
    try {
      const response = await api.impact({
        city,
        action: target,
        latitude: coordinates?.latitude,
        longitude: coordinates?.longitude,
        household,
      })
      setResult(response)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    analyze(selectedAction)
  }, [city, household])

  const content = result?.content

  return (
    <div className="flex flex-col w-full">
      {/* Top Header Section */}
      <section className="relative w-full overflow-hidden px-4 sm:px-6 lg:px-10 py-8">
        <div className="max-w-7xl mx-auto flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-surface-container-high/80 text-on-surface-variant">
              <span className="w-2 h-2 rounded-full bg-secondary" />
              <span className="label-md font-semibold text-primary">{aqi?.city || city}</span>
              <span className="text-outline-variant">•</span>
              <span className="label-md text-on-surface">
                Ambient AQI {aqi?.aqi ?? '--'} ({aqi?.category?.label || 'Checking'})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="impact-household-select" className="label-sm text-outline">
                Household:
              </label>
              <select
                id="impact-household-select"
                value={household}
                onChange={e => setHousehold(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-surface-container-lowest border border-surface-container-high text-xs font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {HOUSEHOLD_PROFILES.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 flex flex-col gap-2">
              <span className="label-md uppercase tracking-widest text-primary font-semibold">
                Household Pragmatism &amp; Micro-Exposure Care
              </span>
              <h1 className="display-lg text-primary tracking-tight font-bold">
                Daily Choices &amp; Clean-Air Impact
              </h1>
              <p className="text-base sm:text-lg text-on-surface-variant max-w-3xl leading-relaxed">
                Practical routines, indoor air improvements, and lower-emission alternatives for severe smog periods. Honest guidance without exaggerated claims or fabricated numbers.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={() => customInputRef.current?.focus()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary text-on-primary label-md font-semibold hover:bg-primary-container transition-all shadow-sm active:scale-[0.98] cursor-pointer"
              >
                <PlusCircle size={18} aria-hidden="true" />
                <span>Log a Clean Choice Today</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Top 3-Column Impact Summary Cards (Stitch layout with honest qualitative/backend-grounded statements) */}
      <section className="w-full px-4 sm:px-6 lg:px-10 pb-8">
        <div className="max-w-7xl mx-auto flex flex-col gap-5">
          <div className="rounded-2xl bg-surface-container-lowest p-6 sm:p-7 shadow-sm border border-surface-container flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-container pb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-primary label-sm uppercase tracking-wider font-bold">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>
                    {result?.mode === 'groq' ? 'Groq + Local Context Analysis' : 'Evidence-Based Impact Analysis'}
                  </span>
                </div>
                <h2 className="headline-md text-on-surface font-bold mt-1">
                  {content?.headline || 'Analyzing your selected choice…'}
                </h2>
              </div>

              <form
                onSubmit={e => {
                  e.preventDefault()
                  if (!customAction.trim()) return
                  setSelectedAction(customAction.trim())
                  analyze(customAction.trim())
                }}
                className="flex items-center gap-2 w-full md:w-auto"
              >
                <input
                  ref={customInputRef}
                  type="text"
                  aria-label="Test a custom daily routine change"
                  value={customAction}
                  onChange={e => setCustomAction(e.target.value)}
                  placeholder="Enter a routine change (e.g. Carpool to school)…"
                  className="flex-1 md:w-72 px-3.5 py-2.5 rounded-xl bg-surface-container-low text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  type="submit"
                  disabled={loading || !customAction.trim()}
                  className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary label-md font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {loading ? 'Analyzing…' : 'Analyze'}
                </button>
              </form>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-error-container/60 text-on-error-container text-sm" role="alert">
                {error}
              </div>
            )}

            {loading && !content ? (
              <div className="flex items-center gap-2 text-sm text-outline py-6">
                <Loader2 size={18} className="animate-spin text-primary" aria-hidden="true" />
                <span>Evaluating exposure and environmental effects for {city}…</span>
              </div>
            ) : content ? (
              <>
                {/* 3 Stitch Summary Cards */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedAction || customAction || content.exposure_effect?.slice(0, 24) || 'summary'}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: FIGMA_EASE }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-5"
                  >
                    <motion.div
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className="rounded-2xl bg-surface-container-low/70 p-6 border border-surface-container flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="label-sm text-secondary uppercase font-bold tracking-wider">
                            Micro-Exposure Shield
                          </span>
                          <h3 className="headline-sm text-on-surface font-semibold mt-0.5">
                            Exposure &amp; Health Routine
                          </h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center">
                          <Wind size={20} aria-hidden="true" />
                        </div>
                      </div>
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        {content.exposure_effect || content.health}
                      </p>
                      <div className="pt-3 border-t border-surface-container text-xs text-primary font-semibold flex items-center gap-1.5">
                        <HeartPulse size={14} aria-hidden="true" />
                        <span>{content.health_routine_effect}</span>
                      </div>
                    </motion.div>

                    <motion.div
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className="rounded-2xl bg-surface-container-low/70 p-6 border border-surface-container flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="label-sm text-secondary uppercase font-bold tracking-wider">
                            Clean Micro-Climate
                          </span>
                          <h3 className="headline-sm text-on-surface font-semibold mt-0.5">
                            Household Air Impact
                          </h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center">
                          <Home size={20} aria-hidden="true" />
                        </div>
                      </div>
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        {content.household_air_effect}
                      </p>
                      <div className="pt-3 border-t border-surface-container text-xs text-tertiary font-semibold flex items-center gap-1.5">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>{content.household_label}</span>
                      </div>
                    </motion.div>

                    <motion.div
                      whileHover={{ y: -2 }}
                      transition={SMART_SPRING}
                      className="rounded-2xl bg-surface-container-low/70 p-6 border border-surface-container flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="label-sm text-secondary uppercase font-bold tracking-wider">
                            Mobility &amp; Emissions
                          </span>
                          <h3 className="headline-sm text-on-surface font-semibold mt-0.5">
                            Environmental Effect
                          </h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center">
                          <TrainFront size={20} aria-hidden="true" />
                        </div>
                      </div>
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        {content.environmental_effect || content.environment}
                      </p>
                      <div className="pt-3 border-t border-surface-container text-xs text-primary font-semibold flex items-center gap-1.5">
                        <Leaf size={14} aria-hidden="true" />
                        <span>{content.next_step}</span>
                      </div>
                    </motion.div>
                  </motion.div>
                </AnimatePresence>

                {/* Methodology & Uncertainty Pill */}
                <div className="rounded-xl bg-surface-container-low p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3">
                    <Info size={20} className="text-secondary shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      <strong className="text-on-surface font-semibold">Honest Scientific Scope:</strong>{' '}
                      {content.uncertainty_note}
                    </p>
                  </div>
                  <span className="shrink-0 label-sm px-3 py-1 rounded-full bg-surface-container-highest text-on-surface-variant font-semibold">
                    {content.data_basis ? 'Backend Grounded' : 'Evidence-Based'}
                  </span>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </section>

      {/* Categorized Choice Sections A / B / C */}
      <section className="w-full px-4 sm:px-6 lg:px-10 py-4">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          {CHOICE_SECTIONS.map(section => (
            <div key={section.badge} className="flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gradient-to-r from-primary/10 via-transparent to-transparent p-3.5 rounded-xl">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-primary text-on-primary font-bold flex items-center justify-center label-md">
                    {section.badge}
                  </span>
                  <div>
                    <h2 className="headline-md text-primary font-bold">{section.title}</h2>
                    <p className="text-sm text-on-surface-variant">{section.subtitle}</p>
                  </div>
                </div>
                <span className="label-sm text-secondary font-semibold uppercase tracking-wider">
                  {section.tag}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {section.items.map(item => {
                  const isSelected = selectedAction === item.title
                  return (
                    <motion.article
                      key={item.title}
                      whileHover={{ y: -3 }}
                      transition={SMART_SPRING}
                      className={`rounded-2xl bg-surface-container-lowest p-6 shadow-xs border flex flex-col justify-between gap-5 transition-colors ${
                        isSelected ? 'border-primary ring-2 ring-primary/15' : 'border-surface-container'
                      }`}
                    >
                      <div className="flex flex-col gap-4">
                        <div>
                          <span className="inline-flex items-center gap-1.5 label-sm text-primary font-bold uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                            {item.category}
                          </span>
                          <h3 className="headline-sm text-on-surface font-bold mt-1">{item.title}</h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl bg-surface-container-low p-3.5 flex flex-col gap-1">
                            <span className="label-sm text-outline font-bold uppercase">Action Routine</span>
                            <p className="text-sm text-on-surface font-medium leading-snug">{item.routine}</p>
                          </div>
                          <div className="rounded-xl bg-surface-container-low p-3.5 flex flex-col gap-1">
                            <span className="label-sm text-outline font-bold uppercase">Scientific Reason</span>
                            <p className="text-sm text-on-surface-variant leading-snug">{item.reason}</p>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between gap-3 border-t border-surface-container-low">
                        <span className="inline-flex items-center gap-1.5 label-sm text-on-surface-variant">
                          <ShieldCheck size={14} className="text-primary" aria-hidden="true" />
                          Grounded in {city} conditions
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => {
                            setCustomAction('')
                            setSelectedAction(item.title)
                            analyze(item.title)
                          }}
                          className={`px-4 py-2 rounded-xl label-md font-semibold transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container hover:bg-primary hover:text-on-primary text-on-surface'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Adopt Choice'}
                        </motion.button>
                      </div>
                    </motion.article>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
