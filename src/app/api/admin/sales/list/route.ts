import { salesAccess } from '@/lib/salesAccess'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabaseClient'
import { formattedSale, ledger, reference } from '../ledger'

export const dynamic = 'force-dynamic'

export async function GET() {
    if (!(await salesAccess())) return NextResponse.json({ error: 'Acceso restringido' }, { status: 403 })
    try {
        const rows = await ledger(createSupabaseServerClient(), true)
        const number = (id: string | null) => Number(reference(id)) || 0
        rows.sort((a, b) => number(b.order_id) - number(a.order_id))
        return NextResponse.json(rows.map(formattedSale), { headers: { 'Cache-Control': 'private, no-store' } })
    } catch {
        return NextResponse.json({ error: 'No se pudieron consultar las ventas y la agenda.' }, { status: 503 })
    }
}
