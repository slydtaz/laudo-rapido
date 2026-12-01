# Home Dashboard Clarity Spec

## Goal
Make the technician home screen immediately answer three questions: what is the next action, whether the device is connected, and what work is waiting locally. Remove repeated navigation shortcuts and never present unavailable local statistics as real zeroes.

## User and context
The primary user is a field technician who may be offline, uses this screen to begin or resume work, and may have a small mobile viewport. The home screen is an operational entry point, not an analytics report.

## Requirements
1. Keep "Registrar nova visita" as the single dominant action.
2. Show connectivity as a factual state. "Connected" must not imply automatic upload is active, because the UI only knows navigator connectivity and the upload preference can be disabled.
3. Show two equally structured summary cards: visits waiting to upload and reports delivered on this device.
4. The two counts come from IndexedDB filtered by the current tenant. Label the summary as local/device-specific so it is not mistaken for server-wide analytics.
5. While the session or IndexedDB summary is loading, show stable-height skeleton cards and an accessible loading status. Never render placeholder zeroes as if they were measured values.
6. If session or IndexedDB loading fails, show a concise error and a retry action. Do not silently convert failures into zero counts.
7. Remove the three "quick access" cards that duplicate the app's persistent navigation: history, settings, and plans.
8. Keep five-language support (pt-BR, en, es, fr, de), accessible labels, and keyboard focus styles.
9. Keep the animated gradient localized to the hero. The animation must be subtle, use transform/opacity rather than animated background geometry, and remain disabled by both prefers-reduced-motion and the existing reduced-motion preference.
10. Do not add backend endpoints, change IndexedDB behavior, change authentication, or introduce new dependencies.

## Success criteria
- The primary action is the strongest interactive element on the page.
- The two metric cards share the same internal structure and visual weight.
- Loading, success (including actual zero counts), and error/retry states are visually and semantically distinct.
- There are no duplicate navigation cards below the summary.
- The page remains usable at narrow mobile widths, in light/dark themes, and in all five locales.
