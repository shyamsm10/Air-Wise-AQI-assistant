import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  Bot,
  CalendarClock,
  Compass,
  HeartHandshake,
  Home,
  Leaf,
  Loader2,
  MapPin,
  Menu,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  Wind,
  X,
} from 'lucide-react'
import { api } from '../lib/api'
import { HOUSEHOLD_PROFILES, ROUTES, provenanceInfo } from '../lib/airwise'
import { FIGMA_EASE, SMART_SPRING } from './MotionPrimitives'

const MOBILE_ICONS = {
  '/': Home,
  '/dashboard': Activity,
  '/routines': CalendarClock,
  '/explore': Compass,
  '/chat': Bot,
  '/impact': Leaf,
}

export function Navbar({
  path,
  go,
  city,
  aqi,
  usingDeviceLocation,
  chooseCity,
  household,
  setHousehold,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [careModalOpen, setCareModalOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)

  const prov = provenanceInfo(aqi)

  useEffect(() => {
    const trimmed = quickQuery.trim()
    if (trimmed.length < 2) {
      setSuggestions([])
      return undefined
    }
    const timer = setTimeout(() => {
      setSearching(true)
      api
        .search(trimmed)
        .then(res => setSuggestions(res.results || []))
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false))
    }, 260)
    return () => clearTimeout(timer)
  }, [quickQuery])

  const submitQuickSearch = event => {
    event.preventDefault()
    const trimmed = quickQuery.trim()
    if (!trimmed) return
    setSuggestions([])
    setQuickQuery('')
    chooseCity(trimmed)
  }

  return (
    <>
      <header className="fixed top-0 left-0 w-full z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                go('/')
                setMobileMenuOpen(false)
              }}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
              aria-label="AirWise Home"
            >
              <div className="w-9 h-9 rounded-xl bg-primary-container flex items-center justify-center text-on-primary-container shadow-xs">
                <Wind size={19} aria-hidden="true" />
              </div>
              <div className="flex flex-col text-left">
                <span className="headline-sm text-primary tracking-tight font-bold leading-none">AirWise</span>
                <span className="label-sm text-on-surface-variant font-medium hidden sm:block">
                  Respiratory Care
                </span>
              </div>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => go('/dashboard')}
              title={prov.detail}
              className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container transition-colors max-w-[235px] cursor-pointer"
            >
              <MapPin size={14} className="text-primary shrink-0" aria-hidden="true" />
              <span className="label-sm text-on-surface font-semibold truncate">{city}</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold shrink-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    prov.kind === 'official'
                      ? 'bg-tertiary'
                      : prov.kind === 'supplementary'
                        ? 'bg-primary'
                        : 'bg-amber-600'
                  }`}
                />
                {usingDeviceLocation ? 'GPS' : prov.shortLabel}
              </span>
            </motion.button>
          </div>

          <div className="hidden md:flex items-center flex-1 max-w-[210px] relative">
            <form onSubmit={submitQuickSearch} className="w-full relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Search Indian district"
                value={quickQuery}
                onChange={e => setQuickQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') setSuggestions([])
                }}
                placeholder="Search district…"
                className="w-full pl-8 pr-7 py-1.5 bg-surface-container-low text-on-surface rounded-xl text-sm placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/40 transition-all"
              />
              {searching && (
                <Loader2
                  size={13}
                  className="animate-spin absolute right-2.5 top-1/2 -translate-y-1/2 text-outline"
                  aria-hidden="true"
                />
              )}
            </form>

            <AnimatePresence>
              {suggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: FIGMA_EASE }}
                  className="absolute top-full left-0 right-0 mt-1.5 bg-surface-container-lowest rounded-xl border border-surface-container-high shadow-lg overflow-hidden z-50"
                  role="listbox"
                  aria-label="Quick district search results"
                >
                  {suggestions.slice(0, 6).map(item => (
                    <button
                      type="button"
                      role="option"
                      key={`${item.name}-${item.latitude}-${item.longitude}`}
                      onClick={() => {
                        setSuggestions([])
                        setQuickQuery('')
                        chooseCity(item.name)
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-surface-container-low flex items-center justify-between gap-2 border-b border-surface-container-low last:border-b-0 text-sm cursor-pointer"
                    >
                      <span className="font-semibold text-on-surface">{item.name}</span>
                      <span className="text-xs text-outline truncate">{item.state}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <nav
            className="hidden lg:flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-surface-container-low"
            aria-label="Primary navigation"
          >
            {Object.entries(ROUTES).map(([href, label]) => {
              const active = path === href
              return (
                <button
                  type="button"
                  key={href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => go(href)}
                  className={`relative px-2.5 py-1.5 rounded-full label-sm transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-on-primary-container font-semibold' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SMART_SPRING}
                      className="absolute inset-0 rounded-full bg-primary-container shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.93 }}
              onClick={() => setCareModalOpen(true)}
              title="High-Smog Care Protocol"
              aria-label="Open high-smog care protocol"
              className="w-9 h-9 rounded-full bg-error-container/60 hover:bg-error-container text-error flex items-center justify-center transition-colors cursor-pointer"
            >
              <HeartHandshake size={18} aria-hidden="true" />
            </motion.button>

            <div className="relative">
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => setProfileOpen(v => !v)}
                aria-expanded={profileOpen}
                aria-label="Select household profile"
                title="Household profile in scope"
                className="w-9 h-9 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors flex items-center justify-center cursor-pointer"
              >
                <User size={17} aria-hidden="true" />
              </motion.button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={SMART_SPRING}
                    className="absolute right-0 mt-2 w-64 bg-surface-container-lowest rounded-2xl shadow-xl border border-surface-container-high p-2 z-50 origin-top-right"
                  >
                    <div className="px-3 py-2 border-b border-surface-container-low">
                      <span className="label-sm uppercase text-outline">Household Profile</span>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Tailors routines, AirAI replies, and choice impact.
                      </p>
                    </div>
                    <div className="mt-1 flex flex-col gap-1">
                      {HOUSEHOLD_PROFILES.map(profile => (
                        <button
                          type="button"
                          key={profile.id}
                          onClick={() => {
                            setHousehold(profile.id)
                            setProfileOpen(false)
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                            household === profile.id
                              ? 'bg-secondary-container/60 text-on-secondary-container'
                              : 'hover:bg-surface-container-low text-on-surface'
                          }`}
                        >
                          <div className="label-md font-semibold flex items-center justify-between">
                            <span>{profile.label}</span>
                            {household === profile.id && <ShieldCheck size={14} aria-hidden="true" />}
                          </div>
                          <span className="text-xs text-on-surface-variant">{profile.hint}</span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(v => !v)}
              className="lg:hidden p-2 rounded-xl text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: FIGMA_EASE }}
              className="lg:hidden overflow-hidden bg-surface-container-lowest border-t border-surface-container px-4 py-3 shadow-lg"
            >
              <div className="flex flex-col gap-1">
                {Object.entries(ROUTES).map(([href, label]) => (
                  <button
                    type="button"
                    key={href}
                    onClick={() => {
                      go(href)
                      setMobileMenuOpen(false)
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl label-md transition-colors ${
                      path === href
                        ? 'bg-primary-container text-on-primary-container font-semibold'
                        : 'text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-lg border-t border-surface-container-high px-1 py-1.5 flex items-center justify-around"
      >
        {Object.entries(ROUTES).map(([href]) => {
          const Icon = MOBILE_ICONS[href] || Home
          const active = path === href
          const shortLabel =
            href === '/dashboard'
              ? 'Status'
              : href === '/routines'
                ? 'Routines'
                : href === '/explore'
                  ? 'Mesh'
                  : href === '/chat'
                    ? 'AirAI'
                    : href === '/impact'
                      ? 'Choices'
                      : 'Home'
          return (
            <button
              type="button"
              key={href}
              onClick={() => go(href)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10.5px] font-semibold transition-colors ${
                active ? 'text-primary' : 'text-outline hover:text-on-surface'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  transition={SMART_SPRING}
                  className="absolute inset-0 rounded-xl bg-primary/10"
                  aria-hidden="true"
                />
              )}
              <Icon size={17} className="relative z-10" aria-hidden="true" />
              <span className="relative z-10">{shortLabel}</span>
            </button>
          )
        })}
      </nav>

      {/* High-Smog Care Protocol Modal */}
      <AnimatePresence>
        {careModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="High-smog family care checklist"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={SMART_SPRING}
              className="bg-surface-container-lowest max-w-lg w-full rounded-2xl shadow-2xl p-6 flex flex-col gap-4 border border-surface-container-high"
            >
              <div className="flex items-center justify-between border-b border-surface-container pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-error-container text-error flex items-center justify-center">
                    <ShieldAlert size={19} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="headline-sm font-bold text-on-surface">High-Smog Care Checklist</h3>
                    <p className="label-sm text-on-surface-variant">Calm steps for severe pollution days</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCareModalOpen(false)}
                  aria-label="Close care checklist"
                  className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <ul className="flex flex-col gap-2.5 text-sm text-on-surface-variant leading-relaxed">
                <li className="p-3 rounded-xl bg-surface-container-low">
                  <strong className="text-on-surface block">1. Protect one indoor clean-air room</strong>
                  Keep exterior doors and windows closed during smog spikes; avoid incense, candles, and high-heat frying without exhaust.
                </li>
                <li className="p-3 rounded-xl bg-surface-container-low">
                  <strong className="text-on-surface block">2. Shift vigorous exercise indoors</strong>
                  Pause outdoor running or sports for children, elders, and anyone with respiratory sensitivity when AQI is elevated.
                </li>
                <li className="p-3 rounded-xl bg-surface-container-low">
                  <strong className="text-on-surface block">3. Seek medical help for acute symptoms</strong>
                  If anyone experiences persistent wheezing, chest tightness, or shortness of breath, follow their physician plan or seek clinical care immediately.
                </li>
              </ul>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCareModalOpen(false)
                    go('/chat')
                  }}
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary label-md cursor-pointer"
                >
                  Ask AirAI
                </button>
                <button
                  type="button"
                  onClick={() => setCareModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container text-on-surface label-md cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
