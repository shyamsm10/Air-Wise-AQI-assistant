# ClearSky live AQI dashboard — design QA

## Comparison target

- Source visual truth: `C:/Users/Shyam/AppData/Local/Temp/codex-clipboard-e47fe491-1ecd-4855-bfec-6701e0856c3f.png`
- Intended state: desktop live-location AQI dashboard after the browser supplies device coordinates.
- Captured implementation state: the live-location welcome gate at `http://localhost:8000/#about`.
- Viewport: 663 × 667 CSS pixels, device scale factor not exposed by the in-app browser.

## Evidence

- The visible implementation is the location-gated state. It has a centred card, a clear live-location CTA, and no browser console warnings or errors.
- A same-state comparison to the supplied dashboard reference is blocked: browser location permission is denied in the available test tab, so city, AQI, weather, and the live map cannot be rendered.
- Focused-region comparison is not applicable until the live dashboard is rendered.

## Required fidelity surfaces

- **Fonts and typography:** the gate uses the dashboard's Manrope/DM Sans hierarchy, with a high-contrast title and restrained support copy.
- **Spacing and layout rhythm:** the gate is centred, has an uncluttered one-column flow, and remains within the viewport.
- **Colors and tokens:** a light neutral canvas, emerald primary action, and restrained green location accent are visible.
- **Image quality and asset fidelity:** the final dashboard uses a real OpenStreetMap embed for both the live map panel and map backdrop. The live coordinate map cannot be evaluated without permission.
- **Copy and content:** the gate makes the privacy boundary explicit: live AQI is only available for the shared live location.

## Findings

- [P1] Live dashboard comparison is blocked by denied geolocation.
  - Location: browser permission state.
  - Evidence: the visible message is “Allow location access to show AQI for where you are.”
  - Impact: real city AQI, weather, nearby markers, and the map-centric dashboard cannot be visually verified in this environment.
  - Fix: allow location access for `http://localhost:8000`, reload, then capture the populated dashboard at the same viewport.

## Comparison history

1. Initial capture: location gate rendered cleanly; no console errors. Dashboard comparison blocked by denied geolocation.

## Final result

blocked
