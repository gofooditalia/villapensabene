"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { siteConfig } from "@/data/site.config"
import type { Greeting } from "@/data/site.config"

// Locandina di auguri a tutto schermo all'apertura della home (Immacolata,
// Natale, Capodanno...). Contenuti e date in data/site.config.ts
// (festivities.greetings): compare solo tra `from` e `until` e sparisce da sola
// dopo `until`, anche se la pagina è già aperta. Non serve toccare questo file.
const STORAGE_KEY = "vp-auguri-chiusi"

function giaChiusi(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]") as string[]
  } catch {
    return []
  }
}

function segnaChiuso(id: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...giaChiusi(), id]))
  } catch {
    // Navigazione privata: la locandina ricomparirà alla prossima apertura, pazienza.
  }
}

function auguriDiOggi(now: Date): Greeting | null {
  if (!siteConfig.festivities.active) return null
  const chiusi = giaChiusi()
  return (
    siteConfig.festivities.greetings.find(
      (g) => g.active && now >= new Date(g.from) && now < new Date(g.until) && !chiusi.includes(g.id),
    ) ?? null
  )
}

export function AuguriSchermo() {
  const [auguri, setAuguri] = useState<Greeting | null>(null)

  // Solo dopo il mount: l'ora che conta è quella del visitatore, non quella della build.
  useEffect(() => {
    const now = new Date()
    const g = auguriDiOggi(now)
    setAuguri(g)
    if (!g) return
    // Se la pagina resta aperta oltre `until` (es. la mezzanotte), la locandina si chiude da sola.
    const restano = new Date(g.until).getTime() - now.getTime()
    const timer = restano < 2 ** 31 ? setTimeout(() => setAuguri(null), restano) : undefined
    return () => clearTimeout(timer)
  }, [])

  // Esc chiude; sotto la locandina la pagina non scorre.
  useEffect(() => {
    if (!auguri) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") chiudi()
    }
    document.addEventListener("keydown", onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = overflow
    }
  }, [auguri])

  function chiudi() {
    if (auguri) segnaChiuso(auguri.id)
    setAuguri(null)
  }

  if (!auguri) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Auguri di Villa Pensabene"
      onClick={chiudi}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-black/85 backdrop-blur-md p-3 md:p-8 animate-in fade-in duration-500"
    >
      <button
        onClick={chiudi}
        aria-label="Chiudi gli auguri"
        className="absolute top-3 right-3 md:top-5 md:right-5 z-10 rounded-full bg-white/15 hover:bg-white/30 text-white p-2.5 transition-colors"
      >
        <X size={26} />
      </button>

      {/* Telefono: la versione verticale; dal tablet in su: la quadrata */}
      <picture onClick={(e) => e.stopPropagation()} className="contents">
        <source media="(max-width: 767px)" srcSet={auguri.imageMobile} />
        <img
          src={auguri.imageDesktop}
          alt={auguri.alt}
          className="block max-w-full max-h-[calc(100dvh-7rem)] w-auto h-auto rounded-xl shadow-2xl animate-in zoom-in-95 duration-500"
        />
      </picture>

      <div className="flex flex-wrap justify-center gap-3" onClick={(e) => e.stopPropagation()}>
        <a
          href="#prenota"
          onClick={chiudi}
          className="rounded-full bg-[#8e1220] hover:bg-[#75101b] border border-[#deb054]/70 text-white px-6 py-3 font-bold shadow-xl transition-transform hover:scale-105 active:scale-95"
        >
          Prenota un tavolo
        </a>
        <button
          onClick={chiudi}
          className="rounded-full bg-white/15 hover:bg-white/25 text-white px-6 py-3 font-semibold transition-colors"
        >
          Entra nel sito
        </button>
      </div>
    </div>
  )
}
