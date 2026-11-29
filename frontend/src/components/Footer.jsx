import { ShieldCheck, Wind } from 'lucide-react'

export function Footer() {
  return (
    <footer className="w-full bg-surface-container-low mt-12 pb-20 lg:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 flex flex-col gap-7">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Wind size={18} aria-hidden="true" />
            </div>
            <span className="headline-sm text-primary font-bold">AirWise</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-on-surface-variant label-md">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={16} className="text-secondary" aria-hidden="true" />
              Source-Aware Telemetry (CPCB · WAQI · Open-Meteo)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-surface-container-lowest/75 p-6 rounded-2xl border border-surface-container">
          <div className="flex flex-col gap-1.5">
            <h4 className="label-md text-on-surface font-semibold uppercase tracking-wider">
              Data Transparency
            </h4>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              AirWise prioritizes authorized CPCB monitoring stations when configured, labels WAQI as supplementary station data, and separates Open-Meteo atmospheric model estimates clearly.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h4 className="label-md text-on-surface font-semibold uppercase tracking-wider">
              Analytical Methodology
            </h4>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              When CPCB station concentrations are available, sub-indices follow CPCB NAQI breakpoints (maximum pollutant sub-index). Stale or estimated readings are never disguised as official live station data.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h4 className="label-md text-on-surface font-semibold uppercase tracking-wider">
              Advisory Notice
            </h4>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              AirWise provides general educational air-quality and low-emission routine guidance and does not replace professional medical care or diagnosis.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-on-surface-variant label-sm">
          <p>AirWise Environmental Health &amp; Family Clean-Air Assistant</p>
          <span>Privacy-first: API tokens stay on the backend; browser location is requested only on click.</span>
        </div>
      </div>
    </footer>
  )
}
