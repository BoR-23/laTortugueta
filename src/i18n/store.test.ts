import { describe, expect, it } from 'vitest'
import { storeLocale, storeLink, storeText } from './store'

describe('Navegación de la tienda', () => {
  it('distingue los prefijos de idioma de los nombres de producto', () => {
    expect(storeLocale('/cabanyal')).toBe('es')
    expect(storeLocale('/ca/colores')).toBe('ca')
    expect(storeLocale('/en')).toBe('en')
  })
  it('respeta los enlaces locales, externos y sin versión traducida', () => {
    expect(storeLink('/#colecciones', 'ca')).toBe('/ca#colecciones')
    expect(storeLink('/quienes-somos', 'ca')).toBe('/ca/quienes-somos')
    expect(storeLink('/admin', 'ca')).toBe('/admin')
    expect(storeLink('https://wa.me/', 'en')).toBe('https://wa.me/')
  })
  it('traduce los controles y conserva nombres propios', () => {
    expect(storeText('ca')('Filtros')).toBe('Filtres')
    expect(storeText('ca')('Cigrons')).toBe('Cigrons')
    expect(storeText('en')('Buscar modelo')).toBe('Search designs')
  })
})
