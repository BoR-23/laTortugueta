import { reference, workshop } from '../ledger'
import { salesAccess } from '@/lib/salesAccess'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabaseClient'

export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    if (!(await salesAccess())) return NextResponse.json({ error: 'Acceso restringido' }, { status: 403 })
    const { id } = await params
    if (id.startsWith('agenda-')) {
        return NextResponse.json({ error: 'Gestiona este pedido desde la agenda.' }, { status: 409 })
    }
    const {
        order_id,
        date,
        client: client_name, // Renamed to avoid conflict with supabase client
        product_name,
        size,
        details,
        delivery_date,
        status,
        is_wholesale,
        product_price
    } = await request.json()

    const client = createSupabaseServerClient()

    if (order_id) {
        try {
            const book = await workshop(client)
            if (book.orders.some(o => o.reference && reference(o.reference) === reference(String(order_id)))) {
                return NextResponse.json({ error: 'Número reservado en la agenda.' }, { status: 409 })
            }
        } catch {
            return NextResponse.json({ error: 'No se pudo comprobar el número.' }, { status: 503 })
        }
    }
    const { error } = await client
        .from('sales')
        .update({
            order_id,
            date,
            client: client_name,
            product_name,
            size,
            details,
            delivery_date,
            status,
            is_wholesale,
            product_price
        })
        .eq('id', id)

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Sale updated successfully' })
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    if (!(await salesAccess())) return NextResponse.json({ error: 'Acceso restringido' }, { status: 403 })
    const { id } = await params
    if (id.startsWith('agenda-')) {
        return NextResponse.json({ error: 'Gestiona este pedido desde la agenda.' }, { status: 409 })
    }
    const client = createSupabaseServerClient()

    const { error } = await client
        .from('sales')
        .delete()
        .eq('id', id)

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Sale deleted successfully' })
}
