import { salesAccess } from '@/lib/salesAccess'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabaseClient'
import { ledger, statistics } from '../ledger'

export const dynamic = 'force-dynamic'

export async function GET() {
    if (!(await salesAccess())) return NextResponse.json({ error: 'Acceso restringido' }, { status: 403 })
    try {
        const rows = await ledger(createSupabaseServerClient())
        return NextResponse.json(statistics(rows), { headers: { 'Cache-Control': 'private, no-store' } })
    } catch {
        return NextResponse.json({ error: 'No se pudieron consultar las ventas y la agenda.' }, { status: 503 })
    }
}
