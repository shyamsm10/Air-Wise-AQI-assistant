export const ROUTES = {
  '/': 'Home',
  '/dashboard': 'Live Status',
  '/routines': 'Routines & Advisory',
  '/explore': 'Sensor Mesh',
  '/chat': 'airwise.ai',
  '/impact': 'Daily Choices',
}

export const HOTSPOT_CITIES = [
  'Delhi',
  'Gurugram',
  'Noida',
  'Mumbai',
  'Bengaluru',
  'Kolkata',
  'Patna',
  'Pune',
]

export const HOUSEHOLD_PROFILES = [
  { id: 'family', label: 'Family & kids', hint: 'School runs and outdoor play' },
  { id: 'sensitive', label: 'Asthma / sensitive', hint: 'Lower-irritation pacing' },
  { id: 'older_adults', label: 'Older adults', hint: 'Gentle indoor & midday timing' },
  { id: 'commuter', label: 'Daily commuter', hint: 'Roadside and transit guidance' },
  { id: 'remote', label: 'Home-based', hint: 'Indoor air & ventilation focus' },
]

export const COMMUTE_MODES = [
  { id: 'mixed', label: 'Mixed / errands' },
  { id: 'transit_walk', label: 'Metro, bus & walk' },
  { id: 'two_wheeler', label: 'Two-wheeler / cycle' },
  { id: 'car', label: 'Car / school drop-off' },
]

export const TONE_STYLES = {
  good: {
    chip: 'bg-emerald-100 text-emerald-950',
    dot: 'bg-emerald-600',
    ring: '#00855b',
    badgeLabel: 'Good (0–50)',
  },
  moderate: {
    chip: 'bg-amber-100 text-amber-950',
    dot: 'bg-amber-600',
    ring: '#d97706',
    badgeLabel: 'Moderate (51–100)',
  },
  unhealthy: {
    chip: 'bg-orange-100 text-orange-950',
    dot: 'bg-orange-600',
    ring: '#ea580c',
    badgeLabel: 'Elevated (101–200)',
  },
  'very-unhealthy': {
    chip: 'bg-red-100 text-red-950',
    dot: 'bg-red-600',
    ring: '#dc2626',
    badgeLabel: 'Poor (201–300)',
  },
  hazardous: {
    chip: 'bg-rose-100 text-rose-950',
    dot: 'bg-rose-800',
    ring: '#9f1239',
    badgeLabel: 'Severe (301–500)',
  },
}

export const POLLUTANT_META = {
  pm2_5: { label: 'PM2.5', subtitle: 'Respirable fine particles', unit: 'µg/m³', barMax: 150 },
  pm10: { label: 'PM10', subtitle: 'Coarse dust & road silt', unit: 'µg/m³', barMax: 300 },
  no2: { label: 'NO₂', subtitle: 'Vehicular combustion trace', unit: 'µg/m³', barMax: 120 },
  so2: { label: 'SO₂', subtitle: 'Sulfur dioxide', unit: 'µg/m³', barMax: 120 },
  o3: { label: 'O₃', subtitle: 'Ground-level ozone', unit: 'µg/m³', barMax: 180 },
  co: { label: 'CO', subtitle: 'Carbon monoxide', unit: 'µg/m³', barMax: 2000 },
}

export function getToneStyle(tone) {
  return TONE_STYLES[tone] || TONE_STYLES.moderate
}

export function formatStandardLabel(standard) {
  if (standard === 'INDIA_CPCB') return 'CPCB National AQI'
  if (standard === 'WAQI_SOURCE_REPORTED') return 'WAQI Reported Index'
  if (standard === 'US_EPA_AQI_2024') return 'US EPA AQI (2024)'
  if (standard === 'US_EPA_AQI_MODEL') return 'US EPA AQI (Model)'
  return 'Air Quality Index'
}

export function provenanceInfo(aqi) {
  if (!aqi) {
    return {
      label: 'Connecting',
      shortLabel: 'Syncing',
      kind: 'fallback',
      detail: 'Checking available air-quality sources',
    }
  }
  const quality = aqi.data_quality
  const source = aqi.source || 'Unknown'
  if (aqi.standard === 'INDIA_CPCB' && quality === 'VALID') {
    return {
      label: 'Official Regulatory Station • High Confidence',
      shortLabel: 'CPCB Live',
      kind: 'official',
      detail: aqi.station?.name ? `Station: ${aqi.station.name}` : 'Authorized CPCB observation',
    }
  }
  if (source.includes('OpenAQ')) {
    const stale = quality === 'STALE'
    return {
      label: stale ? 'OpenAQ Station • Stale' : 'OpenAQ Station • Local',
      shortLabel: stale ? 'OpenAQ Stale' : 'OpenAQ Live',
      kind: stale ? 'stale' : 'supplementary',
      detail: aqi.station?.name
        ? `${aqi.station.name}${aqi.station.distance_km != null ? ` (${aqi.station.distance_km} km away)` : ''}`
        : 'Nearest OpenAQ monitor',
    }
  }
  if (source.includes('WAQI') || aqi.standard === 'WAQI_SOURCE_REPORTED') {
    const stale = quality === 'STALE'
    return {
      label: stale ? 'Supplementary Station • Stale' : 'Supplementary Station',
      shortLabel: stale ? 'WAQI Stale' : 'WAQI Station',
      kind: stale ? 'stale' : 'supplementary',
      detail: aqi.station?.name
        ? `${aqi.station.name}${aqi.station.distance_km != null ? ` (${aqi.station.distance_km} km away)` : ''}`
        : 'Nearest WAQI station',
    }
  }
  if (quality === 'ESTIMATED' || aqi.standard === 'US_EPA_AQI_MODEL') {
    return {
      label: 'Atmospheric Model Estimate',
      shortLabel: 'Model Est.',
      kind: 'estimated',
      detail: `${source} atmospheric model (not a ground CPCB station)`,
    }
  }
  if (quality === 'UNAVAILABLE') {
    return {
      label: 'Telemetry Unavailable',
      shortLabel: 'Offline',
      kind: 'fallback',
      detail: 'Live source temporarily unavailable',
    }
  }
  return {
    label: quality || 'Fallback Reading',
    shortLabel: 'Fallback',
    kind: 'fallback',
    detail: source,
  }
}

export function formatObservedTime(isoString) {
  if (!isoString) return 'Timestamp unavailable'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return String(isoString)
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeAge(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000)
  if (diffMinutes < 0) return 'Current model hour'
  if (diffMinutes < 2) return 'Just updated'
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  const hours = Math.round(diffMinutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

export function isStaleData(aqi) {
  if (!aqi) return false
  if (aqi.data_quality === 'STALE' || aqi.cache?.is_stale) return true
  const ts = aqi.observed_at || aqi.updated
  if (!ts) return false
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return false
  return Date.now() - date.getTime() > 90 * 60 * 1000
}

export function compassDirection(deg = 0) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return dirs[Math.round((Number(deg) || 0) / 45) % 8]
}
