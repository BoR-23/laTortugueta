import type { Locale } from './dictionaries'

export const storeLocale = (path: string): Locale =>
  /^\/ca(?:\/|$)/.test(path) ? 'ca' : /^\/en(?:\/|$)/.test(path) ? 'en' : 'es'

export function storeLink(path: string, locale: Locale) {
  if (locale === 'es') return path
  if (path === '/' || path.startsWith('/#')) return '/' + locale + path.slice(1)
  return /^\/(blog|colores|quienes-somos)(\/|$)/.test(path) ? '/' + locale + path : path
}

const labels: Record<string, [string,string]> = {
 'Política de privacidad':['Política de privacitat','Privacy policy'], 'Aviso legal':['Avís legal','Legal notice'], 'Cookies':['Galetes','Cookies'],
 'Calcetines Artesanales':['Calces artesanals','Handcrafted socks'],
 'Hechos a medida en Alcoi desde 1989':['Fetes a mida a Alcoi des de 1989','Made to measure in Alcoi since 1989'],
 'Ver Colección':['Vore la col·lecció','View collection'],
 'Diseños Únicos':['Dissenys únics','Unique designs'],
 'Tradición y modernidad en cada puntada':['Tradició i modernitat en cada puntada','Tradition and modernity in every stitch'],
 'Nuestras Novedades':['Novetats','New designs'],
 'Calidad Premium':['Qualitat excepcional','Exceptional quality'],
 'Algodón 100% natural y sostenible':['Cotó 100% natural i sostenible','100% natural, sustainable cotton'],
 'Conócenos':['Coneix-nos','Our story'],
 'Anterior':['Anterior','Previous'], 'Siguiente':['Següent','Next'],
 'Quiénes somos':['Qui som','About us'], 'Contacto':['Contacte','Contact'], 'Catálogo':['Catàleg','Catalogue'],
 'Gestión':['Gestió','Admin'], 'Archivo completo':['Arxiu complet','Full collection'], 'Calcetines':['Calces','Socks'],
 'Buscar modelo':['Buscar model','Search designs'], 'Borrar búsqueda':['Esborra la cerca','Clear search'],
 'Menú':['Menú','Menu'],'Filtros':['Filtres','Filters'],'Ocultar filtros':['Amaga els filtres','Hide filters'],
 'Cerrar':['Tanca','Close'],'Ordenar':['Ordena','Sort'],'Vista':['Vista','View'],'Orden manual':['Ordre manual','Default order'],
 'Nombre':['Nom','Name'],'Precio':['Preu','Price'],'Popularidad':['Popularitat','Popularity'],
 'Orden ascendente':['Ordre ascendent','Ascending order'],'Orden descendente':['Ordre descendent','Descending order'],
 'Ver':['Vore','View'],'resultado':['resultat','result'],'resultados':['resultats','results'],
 'Filtros activos':['Filtres actius','Active filters'],'Buscando':['Buscant','Searching'],
 'Eliminar de favoritos':['Lleva dels preferits','Remove from favourites'],'Guardar en favoritos':['Guarda en preferits','Save to favourites'],
 'visitas':['visites','views'],'Sin imagen':['Sense imatge','No image'],'+ envío':['+ enviament','+ shipping'],
 'Filtrar':['Filtra','Filter'],'Limpiar filtros':['Neteja els filtres','Reset filters'],'Copiar enlace':['Copia l’enllaç','Copy link'],
 'Enlace copiado':['Enllaç copiat','Link copied'],'Error al copiar':['Error en copiar','Copy failed'],
 'Solo disponibles':['Només disponibles','Available only'],'Favoritos':['Preferits','Favourites'],
 'Categorías personalizadas':['Categories','Categories'],'Rango de precio (€)':['Interval de preus (€)','Price range (€)'],
 'Disponibilidad':['Disponibilitat','Availability'],'Solo con galería':['Només amb galeria','With gallery'],
 'Solo favoritos guardados':['Només preferits','Favourites only'],'Tallas activas':['Talles disponibles','Available sizes'],
 'Número de colores':['Nombre de colors','Number of colours'],'Paleta (códigos)':['Paleta (codis)','Palette (codes)'],
 'Colecciones':['Col·leccions','Collections'],'Atributos / patrones':['Atributs i patrons','Attributes and patterns'],
 'Rayas':['Ratlles','Stripes'],'Bordados':['Brodades','Embroidered'],'Lisas':['Llises','Plain'],
 'de Dos Colores':['De dos colors','Two colours'],'Colores':['Colors','Colours'],'sin Calados':['Sense calats','Without openwork'],
 'de Tres Colores':['De tres colors','Three colours'],'Dibujo Vertical':['Dibuix vertical','Vertical design'],
 'de Hombre':['D’home','Men’s'],'Bordados Grandes':['Brodats grans','Large embroidery'],
 'Bordados a Mano':['Brodats a mà','Hand embroidered'],'Bordados Pequeños':['Brodats menuts','Small embroidery'],
 'de Garbanzos':['De cigrons','Cigrons'],'de Cuatro Colores':['De quatre colors','Four colours'],
 'No encontramos ese modelo. Prueba otro nombre o limpia los filtros.':['No trobem eixe model. Prova un altre nom o neteja els filtres.','No matching designs. Try another name or reset the filters.']
}
export const storeText = (locale: Locale) => (label:string) =>
 locale==='es'?label:labels[label]?.[locale==='ca'?0:1]??label
