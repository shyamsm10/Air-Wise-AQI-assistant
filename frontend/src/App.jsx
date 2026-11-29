import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { AgentWidget } from './components/AgentWidget'
import { Footer } from './components/Footer'
import { FIGMA_EASE } from './components/MotionPrimitives'
import { Navbar } from './components/Navbar'
import { api } from './lib/api'
import { ROUTES } from './lib/airwise'
import { ChatPage } from './pages/ChatPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExplorerPage } from './pages/ExplorerPage'
import { ImpactPage } from './pages/ImpactPage'
import { LandingPage } from './pages/LandingPage'
import { RoutinesPage } from './pages/RoutinesPage'

const INITIAL_AQI = {
  city: 'Delhi',
  location: { city: 'Delhi', latitude: 28.6139, longitude: 77.209, state: 'Delhi', country: 'India' },
  aqi: 0,
  category: {
    label: 'Checking',
    tone: 'moderate',
    advice: 'Fetching the latest available air-quality reading…',
  },
  source: 'Connecting…',
  source_type: 'model_estimate',
  standard: 'US_EPA_AQI_MODEL',
  data_quality: 'ESTIMATED',
  pollutants: {},
  pollutant_details: [],
  updated: null,
}

const INITIAL_WEATHER = {
  temperature: '--',
  feels_like: '--',
  humidity: '--',
  wind_speed: 0,
  wind_deg: 0,
  condition: 'Clear',
  source: 'Open-Meteo',
}

function normalizePath(pathname) {
  return Object.prototype.hasOwnProperty.call(ROUTES, pathname) ? pathname : '/'
}

function useRoute() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname))

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const go = next => {
    const target = normalizePath(next)
    if (target !== window.location.pathname) {
      window.history.pushState({}, '', target)
    }
    setPath(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return [path, go]
}

function useAirData(city, coordinates) {
  const [state, setState] = useState({
    aqi: INITIAL_AQI,
    weather: INITIAL_WEATHER,
    loading: true,
    error: '',
  })

  const refresh = async (force = false) => {
    setState(old => ({ ...old, loading: true, error: '' }))
    try {
      if (coordinates) {
        const current = await api.current(coordinates.latitude, coordinates.longitude, force)
        setState({ aqi: current.aqi, weather: current.weather, loading: false, error: '' })
        return
      }
      const [aqi, weather] = await Promise.all([api.aqi(city, force), api.weather(city, force)])
      setState({ aqi, weather, loading: false, error: '' })
    } catch (error) {
      setState(old => ({ ...old, loading: false, error: error.message }))
    }
  }

  useEffect(() => {
    refresh(false)
  }, [city, coordinates])

  return { ...state, refresh }
}

export default function App() {
  const [path, go] = useRoute()
  const [city, setCity] = useState(() => localStorage.getItem('airwise-city') || 'Delhi')
  const [household, setHousehold] = useState(() => localStorage.getItem('airwise-household') || 'family')
  const [coordinates, setCoordinates] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const data = useAirData(city, coordinates)

  useEffect(() => {
    localStorage.setItem('airwise-household', household)
  }, [household])

  const chooseCity = value => {
    const next = (value || '').trim()
    if (!next) return
    localStorage.setItem('airwise-city', next)
    setCoordinates(null)
    setLocationMessage(`Showing air-quality guidance for ${next}.`)
    setCity(next)
    if (path !== '/dashboard' && path !== '/routines') {
      go('/dashboard')
    }
  }

  const locateMe = () => {
    if (!navigator.geolocation) {
      setLocationMessage('This browser does not support device location. Search for your city instead.')
      return
    }
    setLocating(true)
    setLocationMessage('Requesting browser permission for your current location…')
    navigator.geolocation.getCurrentPosition(
      async ({ coords: position }) => {
        try {
          const current = await api.current(position.latitude, position.longitude, true)
          const place = current.location?.city || current.aqi?.city
          if (!place) throw new Error('Could not match your coordinates to a locality.')
          localStorage.setItem('airwise-city', place)
          setCity(place)
          setCoordinates({ latitude: position.latitude, longitude: position.longitude })
          setLocationMessage(`Using your current location (${place}).`)
          if (path === '/') go('/dashboard')
        } catch (error) {
          setLocationMessage(`${error.message} Showing saved city data for ${city}.`)
        } finally {
          setLocating(false)
        }
      },
      error => {
        const message =
          error.code === 1
            ? 'Location permission was declined. Allow access in browser settings or search any city above.'
            : error.code === 2
              ? 'Your device could not determine its location right now.'
              : 'Location lookup timed out.'
        setLocationMessage(`${message} Showing ${city}.`)
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-surface text-on-surface">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        <Navbar
          path={path}
          go={go}
          city={data.aqi?.city?.split(',')[0] || city}
          aqi={data.aqi}
          usingDeviceLocation={Boolean(coordinates)}
          chooseCity={chooseCity}
          household={household}
          setHousehold={setHousehold}
        />

        <main id="main-content" className="w-full pt-20 flex-1 bg-surface">
          <AnimatePresence mode="wait">
            <motion.div
              key={path}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: FIGMA_EASE }}
            >
              {path === '/' && (
                <LandingPage
                  city={city}
                  data={data}
                  chooseCity={chooseCity}
                  go={go}
                  locateMe={locateMe}
                  locating={locating}
                  locationMessage={locationMessage}
                />
              )}
              {path === '/dashboard' && (
                <DashboardPage
                  city={city}
                  coordinates={coordinates}
                  usingDeviceLocation={Boolean(coordinates)}
                  data={data}
                  chooseCity={chooseCity}
                  locateMe={locateMe}
                  locating={locating}
                  locationMessage={locationMessage}
                  household={household}
                  setHousehold={setHousehold}
                />
              )}
              {path === '/routines' && (
                <RoutinesPage
                  city={city}
                  coordinates={coordinates}
                  data={data}
                  household={household}
                  setHousehold={setHousehold}
                />
              )}
              {path === '/explore' && (
                <ExplorerPage
                  city={city}
                  coordinates={coordinates}
                  data={data}
                  chooseCity={chooseCity}
                />
              )}
              {path === '/chat' && (
                <ChatPage
                  city={city}
                  coordinates={coordinates}
                  data={data}
                  household={household}
                  setHousehold={setHousehold}
                />
              )}
              {path === '/impact' && (
                <ImpactPage
                  city={city}
                  coordinates={coordinates}
                  data={data}
                  household={household}
                  setHousehold={setHousehold}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer />

        <AgentWidget
          city={city}
          coordinates={coordinates}
          household={household}
          onOpenFullChat={() => go('/chat')}
        />
      </div>
    </MotionConfig>
  )
}
