import { beforeEach, expect, it, vi } from 'vitest'
import { GET as list } from './list/route'
import { GET as stats } from './stats/route'
import { PUT, DELETE } from './[id]/route'
import { POST as upload } from './import/route'
import { salesAccess } from '@/lib/salesAccess'
import { createSupabaseServerClient } from '@/lib/supabaseClient'

vi.mock('@/lib/salesAccess', () => ({ salesAccess: vi.fn() }))
vi.mock('@/lib/supabaseClient', () => ({ createSupabaseServerClient: vi.fn() }))

const insert = vi.fn()
const pair = { model: 'Flor', arrival: '2027-01-03', price: 18 }
const order = {
    id: 'B',
    reference: '1235 M',
    client: 'Prueba',
    created: '2026-12-01',
    pairs: [pair, pair],
    phone: 'privado',
    address: 'privado',
}
const existing = {
    id: 'a',
    order_id: '.1234',
    product_name: 'Flor',
    product_price: 0,
    products: { price: 99 },
    date: '2026-12-01',
    delivery_date: '2027-01-04',
}
const book = { orders: [order, { ...order, id: 'A', reference: '1234' }], closed: [] }
const readBook = vi.fn()
beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(salesAccess).mockResolvedValue(true)
    readBook.mockResolvedValue({ data: { body: book } })
    const db = {
        from(table: string) {
            return {
                insert,
                select() {
                    if (table === 'products') return { data: [] }
                    if (table === 'workshop_book') return { eq: () => ({ single: readBook }) }
                    return {
                        order: () => ({ range: () => ({ overrideTypes: () => ({ data: [existing] }) }) }),
                    }
                },
            }
        },
    }
    vi.mocked(createSupabaseServerClient).mockReturnValue(
        db as unknown as ReturnType<typeof createSupabaseServerClient>,
    )
})

it('respeta el precio histórico y muestra solo los pares nuevos sin exponer la ficha privada', async () => {
    const rows = await (await list()).json()
    expect(rows).toHaveLength(3)
    expect(rows.map((r: { product_price: number }) => r.product_price)).toEqual([18, 18, 0])
    expect(rows[0].agenda).toBe(true)
    expect(JSON.stringify(rows)).not.toContain('privado')
    expect(await (await stats()).json()).toMatchObject({
        totalOrders: 2,
        salesByMonth: [{ date: '2026-12', count: 2 }],
        topProducts: [{ name: 'Flor', count: 3 }],
    })
})
it('deniega las consultas sin sesión antes de leer la agenda', async () => {
    vi.mocked(salesAccess).mockResolvedValue(false)
    expect((await list()).status).toBe(403)
    expect((await stats()).status).toBe(403)
    expect(createSupabaseServerClient).not.toHaveBeenCalled()
})
it('impide editar y eliminar filas de agenda incluso con una petición directa', async () => {
    for (const action of [PUT, DELETE]) {
        expect(
            (await action(new Request('http://localhost'), { params: Promise.resolve({ id: 'agenda-B-1' }) }))
                .status,
        ).toBe(409)
    }
    expect(createSupabaseServerClient).not.toHaveBeenCalled()
})
const csv = (id: string) =>
    new Request('http://localhost', {
        method: 'POST',
        body: JSON.stringify({ csv: id + ',01/01,Prueba,Flor,,\n,01/01,Prueba,Flor,,' }),
    })
it.each(['.1235', '1234 M'])('rechaza importaciones duplicadas de %s', async (id) => {
    expect((await upload(csv(id))).status).toBe(409)
    expect(insert).not.toHaveBeenCalled()
})
it('conserva los pares repetidos dentro de un pedido nuevo', async () => {
    insert.mockResolvedValue({ error: null })
    expect((await upload(csv('1236'))).ok).toBe(true)
    expect(insert.mock.calls[0][0]).toHaveLength(2)
})
it('detiene la importación si no puede comprobar las referencias de agenda', async () => {
    readBook.mockResolvedValue({ error: true })
    expect((await upload(csv('1236'))).status).toBe(503)
    expect(insert).not.toHaveBeenCalled()
})
