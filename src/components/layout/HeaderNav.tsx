'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { primaryNavLinks } from '@/lib/navigation'
import {storeLocale,storeLink,storeText} from '@/i18n/store'

export function HeaderNav() {
    const pathname = usePathname()
    const locale = storeLocale(pathname)
    const t = storeText(locale)
    return (
        <nav
            className="hidden flex-wrap items-center gap-4 text-[10px] font-semibold uppercase tracking-[0.25em] text-neutral-600 xl:flex"
            aria-label="Navegación secundaria"
        >
            {primaryNavLinks.map(link => {
                const label=t(link.label)
                const href=storeLink(link.href,locale)
                return link.external ? (
                    <a
                        key={link.label}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition hover:text-neutral-900"
                        title={label}
                    >
                        {label}
                    </a>
                ) : (
                    <Link
                        key={link.label}
                        href={href}
                        className="transition hover:text-neutral-900"
                        title={label}
                    >
                        {label}
                    </Link>
                )
            })}
        </nav>
    )
}
