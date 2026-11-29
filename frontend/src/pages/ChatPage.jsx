import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowUp,
  Info,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Wind,
} from 'lucide-react'
import { AirWiseOrb } from '../components/AirWiseOrb'
import { AqiSpectrumBar } from '../components/AqiSpectrumBar'
import { SMART_SPRING } from '../components/MotionPrimitives'
import { api } from '../lib/api'
import {
  HOUSEHOLD_PROFILES,
  formatObservedTime,
  formatStandardLabel,
  getToneStyle,
  provenanceInfo,
} from '../lib/airwise'

const CHEESE_EASE = [0.3, 0.7, 0.2, 1]

export function ChatPage({ city, coordinates, data, household, setHousehold }) {
  const { aqi, weather } = data
  const reduceMotion = useReducedMotion()

  // Stages match Cheese AI hero-to-panel choreography:
  // 's0' idle hero orb + bottom glass bar -> 's2' checking pill + 3 dots -> 's3' verified unblur -> 's4' unfolded glass panel
  const [stage, setStage] = useState('s0')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const panelScrollRef = useRef(null)

  const prov = provenanceInfo(aqi)
  const tone = getToneStyle(aqi?.category?.tone)
  const activeProfile = HOUSEHOLD_PROFILES.find(p => p.id === household) || HOUSEHOLD_PROFILES[0]
  const profileInitial = activeProfile.label.charAt(0).toUpperCase()

  const orbState =
    stage === 's2' || sending
      ? 'search'
      : stage === 's3' || stage === 's4'
        ? 'answer'
        : draft.trim()
          ? 'listening'
          : 'idle'

  useEffect(() => {
    if (stage === 's4' && panelScrollRef.current) {
      panelScrollRef.current.scrollTo({
        top: panelScrollRef.current.scrollHeight,
        behavior: 'smooth',
      })
    }
  }, [messages, sending, stage])

  const suggestedQueries = [
    {
      title: `Is it okay for children to play outdoors in ${city} this afternoon?`,
      sub: 'Outdoor sports & school timing',
    },
    {
      title: `How can we ventilate indoors safely during smog in ${city}?`,
      sub: 'Window timing vs. particle infiltration',
    },
    {
      title: `What indoor air improvements help most during cooking in ${city}?`,
      sub: 'Kitchen aerosols & clean-air room',
    },
    {
      title: `Should we wear a well-fitted N95 mask for a 15-minute walk in ${city}?`,
      sub: 'Short-duration commute protection',
    },
  ]

  const sendMessage = async text => {
    const prompt = text.trim()
    if (!prompt || sending) return

    const wasHero = stage === 's0'
    setMessages(old => [...old, { role: 'user', text: prompt }])
    setDraft('')
    setSending(true)
    if (wasHero) {
      setStage(reduceMotion ? 's4' : 's2')
    }

    const startedAt = performance.now()
    try {
      const response = await api.chat({
        city,
        message: prompt,
        latitude: coordinates?.latitude,
        longitude: coordinates?.longitude,
        household,
      })

      const output =
        typeof response.content === 'string'
          ? response.content
          : response.content?.answer || 'I cannot verify that from the available data.'

      if (wasHero && !reduceMotion) {
        const minCheckWait = Math.max(0, 650 - (performance.now() - startedAt))
        if (minCheckWait > 0) await new Promise(r => setTimeout(r, minCheckWait))
        setStage('s3')
        await new Promise(r => setTimeout(r, 420))
      }

      setMessages(old => [
        ...old,
        {
          role: 'assistant',
          text: output,
          aqiSnapshot: response.aqi,
          weatherSnapshot: response.weather,
          mode: response.mode,
          meta: `${response.aqi.aqi} AQI · ${response.aqi.category.label} · ${response.aqi.source} · ${
            response.mode === 'groq' ? 'Groq AI' : 'Evidence-Based Guidance'
          }`,
        },
      ])
      setStage('s4')
    } catch (error) {
      setMessages(old => [
        ...old,
        {
          role: 'assistant',
          text: `Unable to reach airwise.ai right now: ${error.message}`,
        },
      ])
      setStage('s4')
    } finally {
      setSending(false)
    }
  }

  const resetToHeroOrb = () => {
    if (sending) return
    setMessages([])
    setDraft('')
    setStage('s0')
  }

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 py-8">
      {/* Top Session Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-surface-container">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container label-md">
            <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
            <span>
              airwise<span className="font-extrabold text-primary">.ai</span>
            </span>
          </span>
          <span className="text-outline-variant">/</span>
          <span className="label-md text-on-surface-variant">
            {aqi?.city || city} • {activeProfile.label}
          </span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {stage !== 's0' && (
            <button
              type="button"
              onClick={resetToHeroOrb}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Return to Orb
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 label-sm text-on-surface-variant">
            <ShieldCheck size={15} className="text-primary" aria-hidden="true" />
            Educational guidance only • Not medical diagnosis
          </span>
        </div>
      </div>

      {/* 2-Column Asymmetric Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT SIDEBAR: Grounding & Household Anchors */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          {/* Active Sensor Grounding Pod */}
          <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-xs border border-surface-container flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="label-sm uppercase tracking-wider text-outline font-semibold">
                  Active Sensor Grounding
                </p>
                <h2 className="headline-sm text-primary font-bold mt-0.5">{aqi?.city || city}</h2>
                <p className="text-xs text-on-surface-variant">{formatStandardLabel(aqi?.standard)}</p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-primary">
                <Radio size={18} aria-hidden="true" />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-surface-container-low flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-4xl font-extrabold text-on-surface tabular-nums">
                    {aqi?.aqi ?? '--'}
                  </span>
                  <span className="label-md text-outline ml-1.5">AQI</span>
                </div>
                <span className={`px-2.5 py-1 rounded-full label-sm font-bold ${tone.chip}`}>
                  {aqi?.category?.label || 'Checking'}
                </span>
              </div>

              <AqiSpectrumBar value={aqi?.aqi} showPointer={false} />

              <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-on-surface-variant">
                <div>
                  <span className="text-outline font-semibold block">Fine PM2.5</span>
                  <span className="font-semibold text-on-surface">
                    {aqi?.pollutants?.pm2_5 != null ? `${Math.round(aqi.pollutants.pm2_5)} µg/m³` : 'Not supplied'}
                  </span>
                </div>
                <div>
                  <span className="text-outline font-semibold block">Weather / Wind</span>
                  <span className="font-semibold text-on-surface">
                    {weather?.temperature ?? '--'}°C • {weather?.wind_speed ?? '--'} km/h
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between label-sm text-outline">
              <span>{prov.shortLabel} ({aqi?.source})</span>
              <span>{formatObservedTime(aqi?.observed_at || aqi?.updated)}</span>
            </div>
          </div>

          {/* Household Micro-Sanctuary Profile Card */}
          <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-xs border border-surface-container flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="label-sm uppercase tracking-wider text-outline font-semibold">
                Household Profile In Scope
              </span>
              <Users size={17} className="text-secondary" aria-hidden="true" />
            </div>

            <div className="flex items-center gap-3 pb-3 border-b border-surface-container">
              <div className="w-11 h-11 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed font-bold headline-sm">
                {profileInitial}
              </div>
              <div>
                <h3 className="headline-sm text-on-surface font-semibold text-base">{activeProfile.label}</h3>
                <p className="text-xs text-on-surface-variant">{activeProfile.hint}</p>
              </div>
            </div>

            <label htmlFor="chat-household-select" className="sr-only">
              Select household profile
            </label>
            <select
              id="chat-household-select"
              value={household}
              onChange={e => setHousehold(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {HOUSEHOLD_PROFILES.map(p => (
                <option key={p.id} value={p.id}>
                  {p.label} — {p.hint}
                </option>
              ))}
            </select>
          </div>

          {/* Suggested Domestic Inquiries */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="label-sm uppercase tracking-wider text-outline font-semibold">
                Suggested Domestic Inquiries
              </span>
              <span className="label-sm text-primary font-semibold">{city}</span>
            </div>
            {suggestedQueries.map(item => (
              <motion.button
                type="button"
                key={item.title}
                disabled={sending}
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => sendMessage(item.title)}
                className="text-left p-3.5 rounded-xl bg-surface-container-lowest hover:bg-surface-container transition-colors shadow-xs border border-surface-container group cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-start gap-2.5">
                  <Sparkles size={16} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm text-on-surface font-medium group-hover:text-primary transition-colors">
                      {item.title}
                    </p>
                    <span className="label-sm text-outline">{item.sub}</span>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Compliance Note */}
          <div className="p-4 rounded-xl bg-surface-container-low text-on-surface-variant flex items-start gap-2.5 border border-surface-container">
            <Info size={17} className="text-outline shrink-0 mt-0.5" aria-hidden="true" />
            <p className="label-sm leading-relaxed">
              <strong className="text-on-surface">Data Protocol:</strong> airwise.ai synthesizes validated backend AQI and weather readings without inventing measurements or diagnosing medical conditions.
            </p>
          </div>
        </aside>

        {/* RIGHT: Cheese-AI Inspired Deep Atmospheric Emerald Stage (s0 -> s2 -> s3 -> s4) */}
        <section className="lg:col-span-8">
          <div className="relative rounded-[28px] bg-[#030d0b] text-[#f4fffc] border border-[#008378]/30 overflow-hidden min-h-[640px] flex flex-col justify-between p-5 sm:p-8 shadow-[0_24px_64px_rgba(0,32,29,0.28)]">
            {/* Ambient Obsidian-Emerald Horizon Glow (mirrors Cheese AI div.bg) */}
            <motion.div
              aria-hidden="true"
              animate={reduceMotion ? undefined : { x: [-16, 16, -16], y: [-10, 8, -10] }}
              transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[520px] h-[340px] rounded-full bg-radial from-[#008378]/25 via-[#00685f]/10 to-transparent blur-[60px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -bottom-24 h-72 bg-radial from-[#008378]/45 via-[#00685f]/28 to-transparent blur-[32px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 left-1/2 -translate-x-1/2 w-[85%] h-36 rounded-full bg-gradient-to-r from-[#00685f]/30 via-[#4edea3]/22 to-[#008378]/30 blur-[26px]"
            />

            {/* WebGL Luminous Ribbon Orb Centerpiece (softens behind glass on s4 like Cheese AI!) */}
            <motion.div
              animate={{
                opacity: stage === 's4' ? 0.55 : 1,
                scale: stage === 's4' ? 0.86 : 1,
                y: stage === 's4' ? 18 : 0,
              }}
              transition={{ duration: 0.7, ease: CHEESE_EASE }}
              className={`pointer-events-none mx-auto flex flex-col items-center justify-center z-0 ${
                stage === 's4' ? 'absolute top-20 left-1/2 -translate-x-1/2 blur-[2.5px]' : 'relative pt-2 sm:pt-4 pointer-events-auto'
              }`}
            >
              <AirWiseOrb size={stage === 's4' ? 190 : 210} state={orbState} interactive={stage === 's0'} />
            </motion.div>

            {/* Hero Say-Big Copy (s0 -> blur out s2 -> s3 verified unblur) */}
            {stage !== 's4' && (
              <div className="relative z-10 text-center max-w-xl mx-auto my-4 min-h-[96px] flex flex-col items-center justify-center">
                <AnimatePresence mode="wait">
                  {stage === 's0' && (
                    <motion.div
                      key="say-1"
                      initial={{ opacity: 0, filter: 'blur(8px)', y: 6 }}
                      animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                      exit={{ opacity: 0, filter: 'blur(8px)', y: -4 }}
                      transition={{ duration: 0.45, ease: CHEESE_EASE }}
                      className="flex flex-col items-center gap-2"
                    >
                      <span className="text-[13px] font-medium text-[#89f5e7]/85 tracking-wide">
                        Hello, I am airwise.ai
                      </span>
                      <h1 className="text-2xl sm:text-[32px] font-medium text-white tracking-[-0.03em] leading-[1.24]">
                        Can your family breathe easy
                        <br />
                        in <span className="text-[#6ffbbe]">{city}</span> right now?
                      </h1>
                    </motion.div>
                  )}

                  {stage === 's3' && (
                    <motion.div
                      key="say-2"
                      initial={{ opacity: 0, filter: 'blur(8px)', y: 6 }}
                      animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                      exit={{ opacity: 0, filter: 'blur(8px)' }}
                      transition={{ duration: 0.45, ease: CHEESE_EASE }}
                      className="flex flex-col items-center gap-2"
                    >
                      <span className="text-[13px] font-semibold text-[#6ffbbe] tracking-wide">
                        Verified telemetry ready
                      </span>
                      <h2 className="text-2xl sm:text-[30px] font-medium text-white tracking-[-0.03em] leading-[1.24]">
                        Opening grounded guidance
                        <br />
                        for {city}
                      </h2>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Morph Container: s0 Floating Bar -> s2 Checking Pill -> s4 Unfolded Frosted Glass Panel */}
            <div className="relative z-10 w-full flex flex-col items-center mt-auto">
              {stage === 's2' || stage === 's3' ? (
                /* Compact Checking Pill (matches Cheese AI 168x48 pill with 3 dots + status) */
                <motion.div
                  layoutId="airwise-morph-surface"
                  transition={{ duration: 0.6, ease: CHEESE_EASE }}
                  className="mx-auto my-6 h-12 px-6 rounded-full bg-[#091c18]/80 backdrop-blur-xl border border-[#6ffbbe]/30 shadow-[inset_1.5px_1.5px_0_rgba(255,255,255,0.22),0_12px_32px_rgba(0,0,0,0.45)] flex items-center justify-center gap-3"
                >
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe] animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe] animate-bounce" style={{ animationDelay: '140ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe] animate-bounce" style={{ animationDelay: '280ms' }} />
                  </span>
                  <span className="text-xs font-semibold text-[#f4fffc] tracking-wide">
                    {stage === 's2' ? 'Checking AQI' : 'Verified'}
                  </span>
                </motion.div>
              ) : stage === 's4' ? (
                /* UNFOLDED LIQUID-GLASS THREAD PANEL (matches steps/76/media_0.png) */
                <motion.div
                  layoutId="airwise-morph-surface"
                  transition={{ duration: 0.65, ease: CHEESE_EASE }}
                  className="relative w-full rounded-[24px] bg-[#061613]/76 backdrop-blur-2xl border border-white/15 shadow-[inset_1px_1px_0_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.48)] flex flex-col overflow-hidden"
                >
                  {/* Top Grip Pill (morph__grip) + Step Dot Strip (snav accent) */}
                  <div className="pt-3 pb-2 px-5 flex items-center justify-between border-b border-white/8">
                    <span className="text-[11px] font-semibold text-[#6ffbbe]">
                      airwise.ai • {city}
                    </span>
                    <div className="w-10 h-1 rounded-full bg-white/25" aria-hidden="true" />
                    <span className="text-[11px] text-[#9ec8be] tabular-nums">
                      {aqi?.aqi ?? '--'} AQI
                    </span>
                  </div>

                  {/* Conversation & Bento Cards Scroll Area */}
                  <div
                    ref={panelScrollRef}
                    className="flex flex-col gap-5 p-5 sm:p-6 max-h-[410px] overflow-y-auto"
                    role="log"
                    aria-live="polite"
                    aria-label="airwise.ai conversation"
                  >
                    {messages.map((msg, idx) =>
                      msg.role === 'user' ? (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={SMART_SPRING}
                          className="self-end max-w-[82%] px-4 py-2.5 rounded-2xl rounded-br-sm bg-white/10 border border-white/12 text-sm text-white shadow-sm"
                        >
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        </motion.div>
                      ) : (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={SMART_SPRING}
                          className="flex flex-col gap-3 w-full"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#008378] to-[#00685f] border border-[#6ffbbe]/40 flex items-center justify-center shrink-0 shadow-md">
                              <Wind size={16} className="text-[#f4fffc]" aria-hidden="true" />
                            </div>
                            <div className="flex-1 flex flex-col gap-3">
                              <p className="text-sm sm:text-[15px] text-[#f4fffc] leading-relaxed whitespace-pre-wrap">
                                {msg.text}
                              </p>

                              {/* Grounded Telemetry Bento Snapshot (mirrors Cheese AI Bento Card) */}
                              {msg.aqiSnapshot && (
                                <div className="rounded-2xl bg-[#030d0b]/60 border border-white/10 p-4 flex flex-col gap-3">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-xs font-semibold text-[#cbe3dd]">
                                      Grounded Telemetry Record
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6ffbbe]">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#4edea3]" />
                                      {msg.mode === 'groq' ? 'Groq AI + Verified Data' : 'Deterministic Engine'}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="p-3 rounded-xl bg-white/4 border border-white/8">
                                      <span className="block text-[10px] text-[#8fd3cc]/70">District AQI</span>
                                      <span className="text-xl font-extrabold text-white tabular-nums">
                                        {msg.aqiSnapshot.aqi}
                                      </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-white/4 border border-white/8">
                                      <span className="block text-[10px] text-[#8fd3cc]/70">PM2.5</span>
                                      <span className="text-xl font-extrabold text-white tabular-nums">
                                        {msg.aqiSnapshot.pollutants?.pm2_5 != null
                                          ? Math.round(msg.aqiSnapshot.pollutants.pm2_5)
                                          : '--'}
                                      </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-white/4 border border-white/8">
                                      <span className="block text-[10px] text-[#8fd3cc]/70">Wind</span>
                                      <span className="text-xl font-extrabold text-white tabular-nums">
                                        {weather?.wind_speed ?? '--'}
                                        <span className="text-xs font-normal text-[#8fd3cc] ml-0.5">km/h</span>
                                      </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-gradient-to-b from-[#008378]/35 to-[#00685f]/15 border border-[#4edea3]/45">
                                      <span className="block text-[10px] text-[#89f5e7]">Status</span>
                                      <span className="text-sm font-bold text-[#6ffbbe] block mt-1 truncate">
                                        {msg.aqiSnapshot.category?.label}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )
                    )}

                    {sending && (
                      <div className="flex items-center gap-3 pl-1">
                        <div className="w-8 h-8 rounded-full bg-[#008378]/30 border border-[#6ffbbe]/40 flex items-center justify-center">
                          <span className="w-2 h-2 rounded-full bg-[#6ffbbe] animate-ping" />
                        </div>
                        <span className="text-xs text-[#89f5e7]">
                          Synthesizing {city} readings…
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Follow-up Glass Input Bar */}
                  <form
                    onSubmit={e => {
                      e.preventDefault()
                      sendMessage(draft)
                    }}
                    className="p-3.5 border-t border-white/10 bg-[#04100d]/70"
                  >
                    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/7 border border-white/15 focus-within:border-[#4edea3]/70 transition-colors">
                      <input
                        type="text"
                        aria-label="Follow up with airwise.ai"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder={`Ask a follow-up for ${city}…`}
                        className="flex-1 bg-transparent py-1 text-sm text-white placeholder:text-[#98bdb4]/70 focus:outline-none"
                      />
                      <motion.button
                        type="submit"
                        disabled={sending || !draft.trim()}
                        aria-label="Send follow-up"
                        whileTap={{ scale: 0.92 }}
                        className="w-8 h-8 rounded-full bg-[#008378] hover:bg-[#00855b] disabled:bg-white/12 text-white disabled:text-white/40 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <ArrowUp size={15} />
                      </motion.button>
                    </div>
                  </form>
                </motion.div>
              ) : (
                /* s0 WIDE FLOATING LIQUID-GLASS SEARCH BAR + REFERENCE PILL */
                <div className="w-full max-w-[560px] mx-auto flex flex-col items-center gap-3">
                  <motion.form
                    layoutId="airwise-morph-surface"
                    transition={{ duration: 0.6, ease: CHEESE_EASE }}
                    onSubmit={e => {
                      e.preventDefault()
                      sendMessage(draft)
                    }}
                    className="w-full h-14 px-5 pr-2.5 rounded-full bg-[#081c18]/65 backdrop-blur-xl border border-white/22 shadow-[inset_1.5px_1.5px_0_rgba(255,255,255,0.28),0_16px_40px_rgba(0,0,0,0.45)] flex items-center gap-3"
                  >
                    <input
                      type="text"
                      aria-label="Ask airwise.ai about outdoor plans, indoor air, or winter smog"
                      value={draft}
                      onChange={e => setDraft(e.target.value)}
                      placeholder={`How is air quality in ${city} affecting today’s plans?`}
                      className="flex-1 bg-transparent text-sm text-white placeholder:text-[#b2d3cb]/75 focus:outline-none"
                    />
                    <motion.button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      aria-label="Ask airwise.ai"
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.92 }}
                      className="w-9 h-9 rounded-full bg-white/18 hover:bg-[#008378] disabled:bg-white/10 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <ArrowUp size={17} />
                    </motion.button>
                  </motion.form>

                  {/* Cheese-style Context Pill & Hint beneath Search Bar */}
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/6 border border-white/10 text-[11px] text-[#b2d3cb]">
                    <span className="text-[#89f5e7]/75">Live telemetry</span>
                    <span className="text-white/25">|</span>
                    <span className="font-semibold text-white">
                      {city} · {aqi?.aqi ?? '--'} AQI
                    </span>
                    <span className="text-[#6ffbbe]">{aqi?.source}</span>
                  </div>

                  <p className="text-[11px] text-[#8fd3cc]/60 mt-1">
                    Type a question above or pick an inquiry card to unfold the response
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
