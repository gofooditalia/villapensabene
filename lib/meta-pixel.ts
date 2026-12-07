// Pixel di Meta per le campagne Facebook/Instagram di Villa Pensabene.
//
// Dataset "Villa Pensabene – sito" (portafoglio GoFood Italia, collegato
// all'account pubblicitario villapensabene), creato il 07/12/2026.
// L'ID del Pixel non è un segreto: Meta lo fa mettere nel codice di ogni
// pagina. Se lo svuoti, il Pixel e il banner cookie si spengono.
// NEXT_PUBLIC_META_PIXEL_ID serve solo per provare in locale con un ID finto.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1204505905262636"

type MetaEvent = "PageView" | "Lead" | "Contact"

type Fbq = {
  (...args: unknown[]): void
  callMethod?: (...args: unknown[]) => void
  queue: unknown[][]
  push: Fbq
  loaded: boolean
  version: string
}

declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

// Carica il Pixel: è lo snippet ufficiale di Meta riscritto in TypeScript.
// Va chiamata SOLO dopo il consenso del visitatore (components/cookie-consent.tsx).
export function loadMetaPixel() {
  if (!META_PIXEL_ID || typeof window === "undefined" || window.fbq) return

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, args)
    else fbq.queue.push(args)
  } as Fbq
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = "2.0"
  fbq.queue = []
  window.fbq = fbq
  if (!window._fbq) window._fbq = fbq

  const script = document.createElement("script")
  script.async = true
  script.src = "https://connect.facebook.net/en_US/fbevents.js"
  document.head.appendChild(script)

  // Niente eventi automatici (clic sui pulsanti, metadati della pagina):
  // Meta riceve solo gli eventi descritti nell'informativa privacy.
  fbq("set", "autoConfig", false, META_PIXEL_ID)
  fbq("init", META_PIXEL_ID)
}

// Invia un evento al Pixel. Se il visitatore non ha accettato i cookie il
// Pixel non è caricato e la funzione non fa nulla.
export function trackMetaEvent(event: MetaEvent, params?: Record<string, string | number>) {
  if (typeof window === "undefined" || !window.fbq) return
  if (params) window.fbq("track", event, params)
  else window.fbq("track", event)
}
