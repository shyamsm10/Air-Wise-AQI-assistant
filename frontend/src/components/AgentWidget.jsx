import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, ArrowUpRight, RotateCcw, X } from 'lucide-react'
import { AirWiseBuddy } from './AirWiseBuddy'
import { FIGMA_EASE, SMART_SPRING } from './MotionPrimitives'
import { api } from '../lib/api'

/**
 * Circular avatar featuring AirWise Buddy's two expressive white eyes (matches Cheese AI header avatar).
 */
function BuddyEyesAvatar({ blinking = false }) {
  return (
    <div className="w-10 h-10 rounded-full bg-[#04110e] border border-[#6ffbbe]/25 flex items-center justify-center shrink-0 shadow-inner">
      <svg viewBox="0 0 40 40" className="w-7 h-7" aria-hidden="true">
        <ellipse cx="14" cy="20" rx="4.2" ry={blinking ? 1 : 6.4} fill="#ffffff" />
        <ellipse cx="26" cy="20" rx="4.2" ry={blinking ? 1 : 6.4} fill="#ffffff" />
        {!blinking && (
          <>
            <ellipse cx="14.6" cy="20.4" rx="2.1" ry="3.4" fill="#061915" />
            <ellipse cx="26.6" cy="20.4" rx="2.1" ry="3.4" fill="#061915" />
          </>
        )}
      </svg>
    </div>
  )
}

export function AgentWidget({ city, coordinates, household, onOpenFullChat }) {
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [toastDismissed, setToastDismissed] = useState(false)
  const [messages, setMessages] = useState([])
  const [value, setValue] = useState('')
  const [sending, setSending] = useState(false)

  // Proactive greeting toast appears shortly after Buddy lands (inspired by Cheese Buddy toast)
  useEffect(() => {
    if (toastDismissed || open) return undefined
    const timer = setTimeout(() => setShowToast(true), 2200)
    return () => clearTimeout(timer)
  }, [toastDismissed, open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = event => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const sendPrompt = async text => {
    const prompt = text.trim()
    if (!prompt || sending) return
    setValue('')
    setShowToast(false)
    setMessages(old => [...old, { role: 'user', text: prompt }])
    setSending(true)
    try {
      const response = await api.agent({
        city,
        message: prompt,
        latitude: coordinates?.latitude,
        longitude: coordinates?.longitude,
        household,
      })
      const output =
        typeof response.content === 'string'
          ? response.content
          : response.content?.answer || 'I could not verify that from the available data.'
      setMessages(old => [
        ...old,
        {
          role: 'agent',
          text: output,
          aqiSnapshot: response.aqi,
          meta: `${response.aqi.aqi} AQI · ${response.aqi.category.label} · ${response.aqi.source}`,
        },
      ])
    } catch (error) {
      setMessages(old => [...old, { role: 'agent', text: error.message }])
    } finally {
      setSending(false)
    }
  }

  const resetChat = () => {
    if (sending) return
    setMessages([])
  }

  const starterChips = [
    { label: `Safe for walk?`, prompt: `Is it safe for an outdoor walk in ${city} right now?` },
    { label: `Ventilation time`, prompt: `When should we ventilate indoors in ${city} today?` },
    { label: `School & kids`, prompt: `Outdoor play & school commute guidance for kids in ${city}` },
    { label: `HEPA & indoor`, prompt: `Best indoor clean-air steps for ${city} tonight` },
  ]

  return (
    <aside
      className="fixed right-4 bottom-20 lg:right-8 lg:bottom-8 z-50 flex flex-col items-end pointer-events-none"
      aria-label="Quick airwise.ai assistant"
    >
      {/* Opened Cheese-Style Dark Frosted Glass Chat Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="airwise-buddy-panel"
            role="dialog"
            aria-label="airwise.ai assistant"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.94 }}
            transition={{ duration: 0.28, ease: FIGMA_EASE }}
            className="pointer-events-auto w-[min(372px,calc(100vw-2rem))] mb-2 rounded-[24px] bg-[#071815]/94 backdrop-blur-2xl border border-[#6ffbbe]/20 shadow-[0_24px_60px_rgba(0,28,24,0.48)] text-[#f4fffc] overflow-hidden"
          >
            {/* Header matching Cheese AI popover */}
            <header className="flex items-start justify-between gap-2 px-4 pt-4 pb-3 border-b border-white/10">
              <div className="flex items-center gap-3">
                <BuddyEyesAvatar blinking={sending} />
                <div className="flex flex-col leading-snug">
                  <span className="text-sm font-bold tracking-tight text-white">
                    airwise<span className="text-[#4edea3]">.ai</span>
                  </span>
                  <span className="text-[11px] text-[#b4d6ce]">
                    Clear smog &amp; clean-air answers
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6ffbbe] font-medium mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4edea3]" />
                    Live telemetry • {city}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={resetChat}
                    aria-label="Reset conversation"
                    title="Reset conversation"
                    className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#d2ece5] cursor-pointer transition-colors"
                  >
                    <RotateCcw size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenFullChat()
                  }}
                  aria-label="Open full airwise.ai view"
                  title="Expand to full airwise.ai stage"
                  className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#d2ece5] cursor-pointer transition-colors"
                >
                  <ArrowUpRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close airwise.ai assistant"
                  className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#d2ece5] cursor-pointer transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            </header>

            {/* Message Thread */}
            <div className="flex flex-col gap-2.5 px-4 py-3.5 max-h-[265px] min-h-[165px] overflow-y-auto">
              <div className="text-center text-[11px] text-[#8fd3cc]/60 mb-1">Today</div>

              {/* Greeting bubbles */}
              <div className="self-start max-w-[88%] px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#112a25] border border-white/8 text-xs leading-relaxed text-[#eefaf6]">
                Confused by smog spikes in {city}? airwise.ai translates live telemetry into calm daily guidance.
              </div>
              <div className="self-start max-w-[80%] px-3.5 py-2 rounded-2xl rounded-tl-sm bg-[#112a25] border border-white/8 text-xs leading-relaxed text-[#eefaf6]">
                Ask me anything 🌿
              </div>

              {messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={SMART_SPRING}
                  className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'self-end bg-gradient-to-r from-[#008378] to-[#00685f] text-white rounded-br-sm max-w-[85%] shadow-md'
                      : 'self-start bg-[#112a25] border border-white/8 text-[#eefaf6] rounded-bl-sm max-w-[92%]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {msg.meta && (
                    <span className="block mt-1.5 pt-1.5 border-t border-white/10 text-[10px] font-semibold text-[#6ffbbe]">
                      {msg.meta}
                    </span>
                  )}
                </motion.div>
              ))}

              {sending && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="self-start inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#112a25] border border-[#4edea3]/30 text-[#6ffbbe] text-[11px] font-medium"
                >
                  <span className="flex gap-1" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe] animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe] animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe] animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                  <span>Checking {city} live telemetry…</span>
                </motion.div>
              )}
            </div>

            {/* Horizontally scrollable quick prompt chips (first chip highlighted) */}
            <div className="px-3.5 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {starterChips.map((chip, idx) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={sending}
                  onClick={() => sendPrompt(chip.prompt)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    idx === 0
                      ? 'border border-[#4edea3]/75 bg-[#008378]/35 text-white hover:bg-[#008378]/50'
                      : 'border border-white/12 bg-white/6 text-[#cbe3dd] hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Rounded Pill Input Bar */}
            <form
              onSubmit={e => {
                e.preventDefault()
                sendPrompt(value)
              }}
              className="px-3.5 pb-3.5"
            >
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/7 border border-white/12 focus-within:border-[#4edea3]/65 transition-colors">
                <input
                  type="text"
                  aria-label="Ask airwise.ai"
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  placeholder={`Ask airwise.ai about ${city}…`}
                  className="flex-1 bg-transparent py-1.5 text-xs text-white placeholder:text-[#8fd3cc]/65 focus:outline-none"
                />
                <motion.button
                  type="submit"
                  disabled={sending || !value.trim()}
                  aria-label="Send question"
                  whileTap={{ scale: 0.9 }}
                  className="w-7 h-7 rounded-full bg-[#008378] hover:bg-[#00855b] disabled:bg-white/12 text-white disabled:text-white/40 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowUp size={14} />
                </motion.button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Right Anchor Row: Proactive Speech Toast + 3D Jelly Buddy Mascot */}
      <div className="relative flex items-end gap-2.5 pointer-events-auto">
        <AnimatePresence>
          {!open && showToast && !toastDismissed && (
            <motion.div
              initial={{ opacity: 0, x: 14, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 10, scale: 0.92 }}
              transition={{ duration: 0.25, ease: FIGMA_EASE }}
              className="relative mb-3 max-w-[238px] rounded-2xl bg-[#071815]/92 backdrop-blur-xl border border-[#6ffbbe]/20 shadow-[0_14px_34px_rgba(0,32,29,0.34)] px-3.5 py-2.5 text-left"
            >
              <button
                type="button"
                aria-label="Dismiss greeting"
                onClick={e => {
                  e.stopPropagation()
                  setToastDismissed(true)
                  setShowToast(false)
                }}
                className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white/8 hover:bg-white/18 text-[#b4d6ce] flex items-center justify-center cursor-pointer"
              >
                <X size={11} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(true)
                  setShowToast(false)
                }}
                className="text-left pr-4 cursor-pointer block"
              >
                <span className="block text-[10px] font-semibold text-[#6ffbbe] mb-0.5">
                  airwise.ai Buddy · Just now
                </span>
                <span className="block text-xs text-[#f4fffc] leading-snug">
                  Questions on {city} air or outdoor plans? Ask right away 👋
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Interactive 3D Emerald Jelly Mascot Hit Target */}
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          aria-label={open ? 'Close airwise.ai Buddy chat' : 'Open airwise.ai Buddy / Ask a question'}
          aria-expanded={open}
          className="relative w-[84px] h-[84px] flex items-center justify-center rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4edea3]"
        >
          <AirWiseBuddy size={96} open={open} hovered={hovered} />
        </button>
      </div>
    </aside>
  )
}
