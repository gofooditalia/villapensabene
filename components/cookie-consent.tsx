"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import { META_PIXEL_ID, loadMetaPixel, trackMetaEvent } from "@/lib/meta-pixel"

// Banner cookie secondo le linee guida del Garante (10 giugno 2021): il Pixel
// di Meta parte solo dopo "Accetta"; "Rifiuta" e la X valgono come rifiuto;
// la scelta resta valida 6 mesi e si cambia da "Preferenze cookie".
const STORAGE_KEY = "vp-cookie-consent"
const VALIDITY_MS = 180 * 24 * 60 * 60 * 1000
const OPEN_EVENT = "vp:preferenze-cookie"

type Choice = "granted" | "denied"

function readChoice(): Choice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as { value?: string; at?: number }
    if (saved.value !== "granted" && saved.value !== "denied") return null
    if (!saved.at || Date.now() - saved.at > VALIDITY_MS) return null
    return saved.value
  } catch {
    return null
  }
}

function saveChoice(value: Choice) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ value, at: Date.now() }))
  } catch {
    // Navigazione privata o memoria piena: il banner ricomparirà alla prossima visita.
  }
}

// Cancella i cookie del Pixel quando il visitatore revoca il consenso.
function clearMetaCookies() {
  const root = window.location.hostname.replace(/^www\./, "")
  for (const name of ["_fbp", "_fbc"]) {
    document.cookie = `${name}=; Max-Age=0; path=/`
    document.cookie = `${name}=; Max-Age=0; path=/; domain=.${root}`
  }
}

export function CookieConsent() {
  const pathname = usePathname()
  const [choice, setChoice] = useState<Choice | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!META_PIXEL_ID) return
    const saved = readChoice()
    setChoice(saved)
    setOpen(saved === null)
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  // Una visita per ogni pagina vista, solo con il consenso.
  useEffect(() => {
    if (choice !== "granted") return
    loadMetaPixel()
    trackMetaEvent("PageView")
  }, [choice, pathname])

  // Clic su telefono o WhatsApp in qualunque punto del sito → evento Contact.
  useEffect(() => {
    if (choice !== "granted") return
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]")
      const href = link?.getAttribute("href") ?? ""
      if (href.startsWith("tel:")) trackMetaEvent("Contact", { content_name: "Telefono" })
      else if (href.includes("wa.me/")) trackMetaEvent("Contact", { content_name: "WhatsApp" })
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [choice])

  const decide = (value: Choice) => {
    saveChoice(value)
    setOpen(false)
    if (value === "denied" && choice === "granted") {
      // Il Pixel è già caricato in pagina: si toglie solo ricaricando.
      clearMetaCookies()
      window.location.reload()
      return
    }
    setChoice(value)
  }

  if (!META_PIXEL_ID || !open) return null

  // Accetta e Rifiuta hanno lo stesso aspetto: il Garante non vuole che uno
  // dei due spinga più dell'altro.
  const buttonClass =
    "rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-title"
      className="fixed bottom-4 inset-x-4 md:inset-x-auto md:left-6 md:max-w-md z-[70] rounded-2xl border border-border bg-card text-card-foreground shadow-2xl p-5 animate-in fade-in slide-in-from-bottom-4 duration-500"
    >
      <button
        type="button"
        onClick={() => decide("denied")}
        aria-label="Chiudi e rifiuta i cookie"
        className="absolute top-3 right-3 p-1 rounded-full hover:bg-black/5 transition-colors"
      >
        <X size={18} />
      </button>
      <p id="cookie-title" className="font-serif text-lg font-bold mb-2 pr-8">
        I cookie li scegli tu
      </p>
      <p className="text-sm leading-relaxed text-foreground/80">
        Se accetti, usiamo il Pixel di Meta: un cookie di profilazione che ci aiuta a misurare le nostre
        pubblicità su Facebook e Instagram e a mostrarti le nostre offerte. Se rifiuti, il sito funziona lo
        stesso. Puoi cambiare idea quando vuoi da «Preferenze cookie».{" "}
        <a href="/privacy#cookie" className="text-accent underline underline-offset-2">
          Leggi l&apos;informativa
        </a>
        .
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => decide("denied")} className={buttonClass}>
          Rifiuta
        </button>
        <button type="button" onClick={() => decide("granted")} className={buttonClass}>
          Accetta
        </button>
      </div>
    </div>
  )
}

// Riapre il banner per cambiare la scelta (footer e pagina privacy).
export function CookiePreferencesButton({ className }: { className?: string }) {
  if (!META_PIXEL_ID) return null
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))} className={className}>
      Preferenze cookie
    </button>
  )
}
