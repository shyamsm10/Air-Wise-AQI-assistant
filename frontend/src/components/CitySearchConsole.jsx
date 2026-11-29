import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Loader2, LocateFixed, Search, ShieldCheck } from 'lucide-react'
import { FIGMA_EASE } from './MotionPrimitives'
import { api } from '../lib/api'
import { HOTSPOT_CITIES, formatObservedTime, formatRelativeAge } from '../lib/airwise'

export function CitySearchConsole({
  initialCity,
  onChooseCity,
  locateMe,
  locating,
  locationMessage,
  aqi,
  showHotspots = true,
}) {
  const [value, setValue] = useState(initialCity || '')
  const [suggestions, setSuggestions] = useState([])
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    setValue(initialCity || '')
  }, [initialCity])

  useEffect(() => {
    const trimmed = value.trim()
    if (trimmed.length < 2 || trimmed.toLowerCase() === (initialCity || '').trim().toLowerCase()) {
      setSuggestions([])
      return undefined
    }
    const timer = setTimeout(() => {
      setSearching(true)
      api
        .search(trimmed)
        .then(res => {
          setSuggestions(res.results || [])
          setOpen(true)
        })
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false))
    }, 260)
    return () => clearTimeout(timer)
  }, [value, initialCity])

  useEffect(() => {
    const onOutside = event => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onOutside)
    return () => document.removeEventListener('pointerdown', onOutside)
  }, [])

  const submit = event => {
    event.preventDefault()
    if (!value.trim()) return
    setOpen(false)
    onChooseCity(value.trim())
  }

  const pick = item => {
    setValue(item.name)
    setOpen(false)
    onChooseCity(item.name)
  }

  const age = formatRelativeAge(aqi?.observed_at || aqi?.updated)

  return (
    <div
      ref={wrapRef}
      className="relative max-w-3xl mx-auto bg-surface-container-lowest rounded-2xl shadow-xl shadow-surface-dim/40 p-3 sm:p-4 border border-surface-container"
    >
      <form
        onSubmit={submit}
        role="search"
        aria-label="Search city or district air quality"
        className="flex flex-col sm:flex-row items-stretch gap-2.5"
      >
        <div className="relative flex-1 flex items-center">
          <Search size={19} className="absolute left-4 text-outline pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            role="combobox"
            aria-expanded={open && suggestions.length > 0}
            aria-autocomplete="list"
            aria-label="Enter district or city"
            value={value}
            onChange={e => setValue(e.target.value)}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onKeyDown={e => {
              if (e.key === 'Escape') setOpen(false)
            }}
            placeholder="Enter city or district (e.g. Delhi, Gurugram, Pune, Patna)…"
            className="w-full pl-11 pr-10 py-3.5 bg-surface-container-low rounded-xl text-on-surface text-base placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/40 transition-all"
            autoComplete="off"
          />
          {searching && (
            <Loader2 size={16} className="animate-spin absolute right-3 text-outline" aria-hidden="true" />
          )}
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-xl label-md font-semibold transition-all cursor-pointer whitespace-nowrap"
        >
          <span>Check Air</span>
        </button>

        <motion.button
          type="button"
          onClick={locateMe}
          disabled={locating}
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.97 }}
          className="group inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-primary hover:bg-secondary text-on-primary rounded-xl label-md transition-colors shadow-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          {locating ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed size={18} aria-hidden="true" />
          )}
          <span>{locating ? 'Locating…' : 'Use My Location'}</span>
        </motion.button>
      </form>

      <AnimatePresence>
        {open && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: FIGMA_EASE }}
            className="absolute left-3 right-3 sm:left-4 sm:right-4 top-[76px] z-40 bg-surface-container-lowest rounded-xl border border-surface-container-high shadow-xl overflow-hidden"
            role="listbox"
            aria-label="Matching Indian cities"
          >
            {suggestions.map(item => (
              <button
                type="button"
                role="option"
                aria-selected="false"
                key={`${item.name}-${item.latitude}-${item.longitude}`}
                onClick={() => pick(item)}
                className="w-full px-4 py-3 text-left hover:bg-surface-container-low flex items-center justify-between gap-3 border-b border-surface-container-low last:border-b-0 cursor-pointer transition-colors"
              >
                <div>
                  <span className="font-semibold text-on-surface text-sm">{item.name}</span>
                  <span className="text-xs text-outline ml-2">
                    {[item.state, item.country].filter(Boolean).join(', ')}
                  </span>
                </div>
                <ChevronRight size={16} className="text-outline" aria-hidden="true" />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 px-1 border-t border-surface-container-low">
        <div className="flex items-center gap-2 text-on-surface-variant">
          <ShieldCheck size={16} className="text-tertiary shrink-0" aria-hidden="true" />
          <span className="label-sm font-semibold" role="status">
            {locationMessage || 'Location stays in your browser; GPS is checked only when you request it.'}
          </span>
        </div>
        <span className="label-sm text-outline">
          {aqi?.observed_at || aqi?.updated
            ? `Observed ${formatObservedTime(aqi.observed_at || aqi.updated)}${age ? ` (${age})` : ''} • ${aqi.source}`
            : 'Checking latest observation'}
        </span>
      </div>

      {showHotspots && (
        <div className="mt-3 pt-2.5 flex flex-wrap items-center gap-2 px-1">
          <span className="label-sm text-outline uppercase tracking-wider mr-1">Common Cities:</span>
          {HOTSPOT_CITIES.map(name => {
            const active = (initialCity || '').toLowerCase() === name.toLowerCase()
            return (
              <button
                type="button"
                key={name}
                onClick={() => onChooseCity(name)}
                className={`px-3 py-1 rounded-full label-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant hover:bg-secondary-container hover:text-on-secondary-container'
                }`}
              >
                {name}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
