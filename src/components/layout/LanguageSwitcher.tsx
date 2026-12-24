'use client'

import { usePathname, useRouter } from 'next/navigation'
import React, { useEffect } from 'react'
import {storeLocale} from '@/i18n/store'
import { Locale } from '@/i18n/dictionaries'

export function LanguageSwitcher() {
    const pathname = usePathname()
    const router = useRouter()


    useEffect(() => {
        document.documentElement.lang = storeLocale(pathname)

    }, [pathname])

    const currentLocale = storeLocale(pathname)

    // Normalize path to check if it's a supported route
    const cleanPath = pathname
        .replace(/^\/(en|ca)(?=\/|$)/, '') // Remove locale prefix
        .replace(/\/$/, '') // Remove trailing slash

    const isSupportedRoute =
        cleanPath === '' ||
        cleanPath === '/blog' ||
        cleanPath.startsWith('/blog/') ||
        cleanPath === '/quienes-somos' ||
        cleanPath === '/colores'

    if (!isSupportedRoute) {
        return null
    }

    const handleLanguageChange = (newLocale: Locale) => {
        let newPath = pathname

        // Remove current locale prefix if exists
        if (pathname.startsWith('/en')) newPath = pathname.replace('/en', '')
        else if (pathname.startsWith('/ca')) newPath = pathname.replace('/ca', '')

        // Add new locale prefix if not default (es)
        if (newLocale !== 'es') {
            newPath = `/${newLocale}${newPath}`
        }

        // Ensure root path is handled correctly
        if (newPath === '') newPath = '/'

        router.push(newPath + window.location.search + window.location.hash)
    }

    return (
      <div className="flex items-center text-xs font-semibold">
        {(['es','ca','en'] as const).map(locale => (
          <button key={locale} type="button" lang={locale}
            aria-label={{es:'Español',ca:'Valencià',en:'English'}[locale]}
            aria-pressed={currentLocale===locale}
            className="h-11 w-11 rounded-full text-neutral-600 aria-pressed:bg-neutral-100 aria-pressed:text-neutral-950 aria-pressed:underline underline-offset-4"
            onClick={()=>handleLanguageChange(locale)}>
            {{es:'ES',ca:'VA',en:'EN'}[locale]}
          </button>
        ))}
      </div>
    )
}
