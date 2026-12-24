'use client'
import {usePathname} from 'next/navigation'
import {storeLocale,storeLink,storeText} from '@/i18n/store'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { footerNavLinks } from '@/lib/navigation'
import { HeaderActions } from './HeaderActions'
import { CookieBanner } from '@/components/ui/CookieBanner'
import { LanguageSwitcher } from './LanguageSwitcher'
import { HeaderNav } from './HeaderNav'

interface LayoutShellProps {
  children: ReactNode
}

export function LayoutShell({ children }: LayoutShellProps) {
  const locale=storeLocale(usePathname())
  const t=storeText(locale)
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <CookieBanner />
      <header className="sticky top-0 z-50 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl 3xl:max-w-8xl items-center justify-between px-3 py-2 sm:px-6 sm:py-3 lg:px-8">
          <Link
            href={storeLink("/",locale)}
            className="text-[clamp(14px,4.2vw,20px)] font-semibold font-sans uppercase tracking-[0.14em] text-neutral-900 sm:text-2xl sm:tracking-[0.22em] whitespace-nowrap"
            aria-label="Ir al inicio - La Tortugueta"
            title="La Tortugueta - Inicio"
          >
            La Tortugueta
          </Link>
          <div className="flex flex-1 items-center justify-end gap-1 pl-1 sm:gap-4 sm:pl-4">
            <LanguageSwitcher />
            <HeaderActions />
            <HeaderNav />
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl 3xl:max-w-8xl flex-col gap-6 px-4 py-12 text-sm text-neutral-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 max-w-xl">
            <p className="leading-relaxed">
              {locale==='ca'?'Catàleg viu de calces artesanals de La Tortugueta. Fem cada parell a mida per encàrrec.':locale==='en'?'La Tortugueta’s collection of handcrafted socks. Each pair is made to measure.':'Catálogo vivo de calcetería artesanal de La Tortugueta. Hacemos cada par a medida por encargo.'}
            </p>
            <address className="flex flex-col gap-1 text-xs text-neutral-500 not-italic">
              <p>C/ San Nicolás 12, 03801 Alcoy (Alicante)</p>
              <p>WhatsApp: +34 653 452 249</p>
            </address>
          </div>
          <div className="flex flex-wrap gap-4 text-xs uppercase tracking-[0.3em]">
            <Link href="/admin" className="sm:hidden">{t("Gestión")}</Link>
            {footerNavLinks.map(link =>
              link.external ? (
                <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" title={link.label}>
                  {t(link.label)}
                </a>
              ) : (
                <Link key={link.label} href={storeLink(link.href,locale)} title={t(link.label)}>
                  {t(link.label)}
                </Link>
              )
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
