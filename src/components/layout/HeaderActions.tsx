'use client'

import {usePathname} from 'next/navigation'
import {storeLocale, storeText} from '@/i18n/store'
import Link from 'next/link'

interface HeaderActionsProps {
  className?: string
}

const BASE_BUTTON_CLASSES = 'transition hover:text-neutral-900'

export function HeaderActions({ className = '' }: HeaderActionsProps) {
  const t = storeText(storeLocale(usePathname()))
  return (
    <div className={`hidden sm:flex items-center justify-end gap-5 text-[11px] font-semibold uppercase tracking-[0.35em] text-neutral-600 ${className}`}>
      <Link href="/admin" className={BASE_BUTTON_CLASSES} title="Panel de gestión">
        {t("Gestión")}
      </Link>
    </div>
  )
}
