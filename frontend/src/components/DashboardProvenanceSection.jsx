import { CheckCircle2, Radio, Unplug } from 'lucide-react'
import { LiveArchitectureFlow } from './LiveArchitectureFlow'

/**
 * Renders live architecture pipeline animation, nearby WAQI/CPCB monitoring
 * stations with individual AQI badges, and backend adapter configuration status.
 */
export function DashboardProvenanceSection({ aqi, weather, stations, sourcesInfo, displayCity }) {
  const adapters = [...(sourcesInfo?.sources || []), ...(sourcesInfo?.integrations || [])]

  return (
    <section className="flex flex-col gap-5" aria-label="Stations and provider provenance">
      <div className="flex flex-col gap-1">
        <span className="label-md text-secondary font-bold uppercase tracking-wider">
          Multi-Source Provenance &amp; Verification
        </span>
        <h2 className="headline-lg text-on-surface tracking-tight">How Your District AQI is Computed</h2>
        <p className="text-sm text-on-surface-variant max-w-2xl">
          AirWise checks authorized CPCB stations first, supplementary WAQI stations second, and clearly labels Open-Meteo model estimates when ground stations are unavailable.
        </p>
      </div>

      <LiveArchitectureFlow aqi={aqi} weather={weather} sourcesInfo={sourcesInfo} city={displayCity} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-2xl bg-surface-container-lowest border border-surface-container flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="headline-sm text-on-surface font-bold">Nearby Monitoring Stations</h3>
            <span className="px-2.5 py-1 rounded-full bg-surface-container label-sm text-on-surface-variant">
              {stations?.stations?.length || 0} found
            </span>
          </div>

          {stations?.stations?.length > 0 ? (
            <ul className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
              {stations.stations.slice(0, 10).map(st => (
                <li
                  key={`${st.source}-${st.id}`}
                  className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <b className="text-sm text-on-surface block truncate">{st.name}</b>
                    <span className="label-sm text-on-surface-variant">
                      {st.source} • {st.distance_km != null ? `${st.distance_km} km away` : 'Coordinates logged'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {st.aqi != null && (
                      <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary label-sm font-bold tabular-nums">
                        {st.aqi} AQI
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-1 rounded-full label-sm font-bold ${
                        st.available
                          ? 'bg-tertiary-fixed/40 text-tertiary'
                          : 'bg-surface-container-highest text-outline'
                      }`}
                    >
                      {st.available ? 'Active' : 'Offline'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 rounded-xl bg-surface-container-low flex items-start gap-3 text-sm text-on-surface-variant">
              <Radio size={18} className="text-outline shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                No authorized CPCB or WAQI station keys are returning nearby stations for {displayCity}. AirWise honestly displays Open-Meteo model estimates instead.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 rounded-2xl bg-surface-container-lowest border border-surface-container flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="headline-sm text-on-surface font-bold">Backend Provider Adapters</h3>
            <span className="label-sm text-outline">API keys stay on the FastAPI backend</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {adapters.map(item => (
              <div
                key={item.name}
                className="p-3.5 rounded-xl bg-surface-container-low flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  {item.enabled ? (
                    <CheckCircle2 size={17} className="text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Unplug size={17} className="text-outline shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div>
                    <b className="text-sm text-on-surface block">{item.name}</b>
                    <span className="label-sm text-on-surface-variant leading-snug block">{item.note}</span>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full label-sm shrink-0 ${
                    item.enabled
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-surface-container-highest text-outline'
                  }`}
                >
                  {item.enabled ? (item.type === 'model_estimate' ? 'Model' : 'Live') : 'Unconfigured'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
