const base = '/api'

async function request(path, options) {
  const response = await fetch(`${base}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const guidance =
      response.status === 404
        ? 'AirWise FastAPI backend is not running or the requested location was not found.'
        : 'Live service is temporarily unavailable. Please retry in a moment.'
    throw new Error(payload.detail || guidance)
  }
  return payload
}

export const api = {
  aqi: (city, refresh = false) =>
    request(`/aqi?city=${encodeURIComponent(city)}&refresh=${refresh}`),
  weather: (city, refresh = false) =>
    request(`/weather?city=${encodeURIComponent(city)}&refresh=${refresh}`),
  location: (latitude, longitude) =>
    request(`/location?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`),
  current: (latitude, longitude, refresh = false) =>
    request(`/current?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&refresh=${refresh}`),
  forecast: (latitude, longitude) =>
    request(`/v2/aqi/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`),
  nearbyStations: (latitude, longitude) =>
    request(`/v2/aqi/nearby-stations?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`),
  sources: () => request('/v2/aqi/sources'),
  diagnostics: (latitude, longitude) =>
    request(`/v2/aqi/diagnostics?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`),
  states: () => request('/aqi/states'),
  cities: state => request(`/aqi/cities?state=${encodeURIComponent(state)}`),
  search: query => request(`/aqi/search?q=${encodeURIComponent(query)}`),
  chat: body => request('/chat', { method: 'POST', body: JSON.stringify(body) }),
  routine: body => request('/routine', { method: 'POST', body: JSON.stringify(body) }),
  impact: body => request('/impact', { method: 'POST', body: JSON.stringify(body) }),
  agent: body => request('/agent', { method: 'POST', body: JSON.stringify(body) }),
}
