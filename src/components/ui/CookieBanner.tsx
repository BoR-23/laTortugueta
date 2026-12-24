'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {storeLocale} from '@/i18n/store'

const STORAGE_KEY = 'lt_cookie_consent'

export function CookieBanner() {
  const locale=storeLocale(usePathname())
  const copy={
    es:['Usamos cookies necesarias y opcionales de análisis.', 'Política de cookies','Aceptar cookies'],
    ca:['Utilitzem galetes necessàries i opcionals d’anàlisi.', 'Política de galetes','Accepta les galetes'],
    en:['We use essential and optional analytics cookies.', 'Cookie policy','Accept cookies']
  }[locale]
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      setVisible(true)
    }
  }, [])

  const handleAccept = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, 'accepted')
    }
    setVisible(false)
  }

  if (!visible) {
    return null
  }

  return (
    <div data-cookie-banner="" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-b bg-stone-50 px-4 py-2 text-sm text-neutral-700">
      <p>{copy[0]} <Link href="/cookies" className="font-medium underline underline-offset-2">{copy[1]}</Link></p>
      <button type="button" onClick={handleAccept} className="min-h-11 rounded-full border border-stone-500 px-5 font-semibold">{copy[2]}</button>
    </div>
  )
}
