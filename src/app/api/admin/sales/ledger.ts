import { combineSales } from '@/app/admin/agenda/flow'
import type { Book } from '@/app/admin/agenda/plan'
import type { createSupabaseServerClient } from '@/lib/supabaseClient'

type Database = ReturnType<typeof createSupabaseServerClient>
type Sale = {
    id: string
    order_id: string | null
    product_name: string | null
    product_price: number | null
    date: string | null
    status: string | null
    client: string | null
    delivery_date: string | null
    product_image?: string | null
    products?: { price: number | null; media_assets: { url: string; position: number }[] }
}

// Keep the numeric reference convention used by combineSales (".0123", "0123 M").
export function reference(value: string | null) {
    const digits = value?.match(/\d+/)?.[0]
    return digits ? String(Number(digits)) : value?.trim().toUpperCase()
}

export async function workshop(client: Database): Promise<Book> {
    const { data, error } = await client.from('workshop_book').select('body').eq('id', 1).single()
    if (error || !Array.isArray(data?.body?.orders)) throw Error('Agenda no disponible')
    return data.body
}

// Supabase caps a single response. Read all pages, with a stable order even
// when many pairs have the same order date.
async function history(client: Database, images: boolean) {
    const rows: Sale[] = []
    const fields = images
        ? '*, products(price,media_assets(url,position))'
        : 'id,order_id,date,client,product_name,status,delivery_date,product_price'
    const size = 500
    while (true) {
        const { data, error } = await client
            .from('sales')
            .select(fields)
            .order('id')
            .range(rows.length, rows.length + size - 1)
            .overrideTypes<Sale[], { merge: false }>()
        if (error || !data) throw Error('Historial no disponible')
        rows.push(...data)
        if (data.length < size) return rows
    }
}

export async function ledger(client: Database, images = false) {
    const [existing, book] = await Promise.all([history(client, images), workshop(client)])
    return combineSales(existing, book)
}

export function formattedSale(sale: Sale) {
    const { products, ...row } = sale
    const cover = products?.media_assets?.slice().sort((a, b) => a.position - b.position)[0]
    return {
        ...row,
        product_image: cover?.url ?? row.product_image ?? null,
        product_price: row.product_price ?? products?.price ?? null,
    }
}

export function statistics(rows: Sale[]) {
    const products = new Map<string, number>()
    const orders = new Set<string>()
    const months = new Map<string, number>()
    for (const sale of rows) {
        const model = sale.product_name || 'Desconocido'
        products.set(model, (products.get(model) ?? 0) + 1)
        const key = reference(sale.order_id) ?? 'id:' + sale.id
        if (orders.has(key)) continue
        orders.add(key)
        if (sale.date) {
            const month = sale.date.slice(0, 7)
            months.set(month, (months.get(month) ?? 0) + 1)
        }
    }
    const upcomingDeliveries = rows
        .filter((row) => row.delivery_date && row.status !== 'delivered')
        .sort((a, b) => dateKey(a).localeCompare(dateKey(b)))
        .slice(0, 10)
        .map((row) => ({
            id: row.id,
            client: row.client,
            product: row.product_name,
            date: row.delivery_date,
        }))
    return {
        totalOrders: orders.size,
        topProducts: [...products]
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5),
        salesByMonth: [...months]
            .map(([date, count]) => ({ date, count }))
            .sort((a, b) => a.date.localeCompare(b.date)),
        upcomingDeliveries,
    }
}

// Older imports also allow written delivery notes. Keep those after dated entries.
function dateKey(row: Sale) {
    const value = row.delivery_date || ''
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value
    const parts = value.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/)
    if (!parts) return 'z' + value
    const [, day, month, year] = parts
    return [year || row.date?.slice(0, 4) || '9999', month.padStart(2, '0'), day.padStart(2, '0')].join('-')
}
