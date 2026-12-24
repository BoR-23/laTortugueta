import type { Metadata } from 'next'
import { getCatalogProducts } from "@/lib/products"
// import { getAllProducts } from "@/lib/products/mock_repository"
import { TagFilterPanelClient } from "@/components/catalog/TagFilterPanelClient"
import { prepareCatalogProducts } from "@/components/catalog/prepareCatalogProducts"
import { getCategories } from "@/lib/categories"
import { siteMetadata, absoluteUrl, buildCatalogJsonLd } from '@/lib/seo'
import { TestimonialsSection } from '@/components/home/TestimonialsSection'
import { HowToOrderSection } from '@/components/home/HowToOrderSection'
import { StoryHighlightsSection } from '@/components/home/StoryHighlightsSection'
import { TopVisitedSection } from '@/components/home/TopVisitedSection'
import { HeroCarousel } from '@/components/home/HeroCarousel'
import { getSiteSettings } from '@/lib/settings'
import { getHeroSlides } from '@/lib/banners'
import { SeoContentSection } from '@/components/home/SeoContentSection'
import { dictionaries } from '@/i18n/dictionaries'
import { ResolvingMetadata } from 'next'

const mapCategoriesToDTO = (records: Awaited<ReturnType<typeof getCategories>>) =>
    records.map(record => ({
        id: record.id,
        scope: record.scope,
        name: record.name,
        tagKey: record.tagKey,
        parentId: record.parentId,
        order: record.order
    }))

export async function generateMetadata(
    props: {},
    parent: ResolvingMetadata
): Promise<Metadata> {
    const previousImages = (await parent).openGraph?.images || []
    const dictionary = dictionaries['ca']

    return {
        title: 'Catàleg de Calcetins Tradicionals | La Tortugueta Alcoi',
        description: dictionary.about.metaDescription,
        alternates: {
            canonical: absoluteUrl('/ca'),
            languages: {
                'es': absoluteUrl('/'),
                'en': absoluteUrl('/en'),
                'ca': absoluteUrl('/ca'),
            }
        },
        openGraph: {
            title: `Catàleg · ${siteMetadata.name}`,
            description: dictionary.about.metaDescription,
            url: absoluteUrl('/ca'),
            type: 'website',
            images: previousImages,
        },
        twitter: {
            card: 'summary_large_image',
            title: `Catàleg · ${siteMetadata.name}`,
            description: dictionary.about.metaDescription,
            images: previousImages,
        }
    }
}

export const revalidate = 300

export default async function CatalanHome() {
    const [products, allCategories, siteSettings, slides] = await Promise.all([
        getCatalogProducts(),
        getCategories(),
        getSiteSettings(),
        getHeroSlides()
    ])
    const catalogProducts = prepareCatalogProducts(products)
    const headerCategories = allCategories.filter(c => c.scope === 'header')
    const filterCategories = allCategories.filter(c => c.scope === 'filter')

    const visibleProducts = catalogProducts.filter(product => product.price > 0)

    /* 
     Optimization: Compute top visited products on the server to avoid passing 
     the entire catalog to the client component. 
    */
    const topVisitedProducts = [...visibleProducts]
        .filter(product => (product.viewCount ?? 0) > 0)
        .sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0))
        .slice(0, 6)

    const catalogJsonLd = buildCatalogJsonLd(visibleProducts.length)
    const enableTestimonials =
        process.env.NEXT_PUBLIC_ENABLE_TESTIMONIALS !== 'false' && siteSettings.enableTestimonials

    const dictionary = dictionaries['ca']

    return (
        <>
            <script
                type="application/ld+json"
                suppressHydrationWarning
                dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogJsonLd) }}
            />
            <HeroCarousel
                slides={slides}
                mainH1={dictionary.home.hero.mainH1}
            />
            <div id="catalogo" className="scroll-mt-20">
                <TagFilterPanelClient
                    products={visibleProducts}
                    headerCategories={mapCategoriesToDTO(headerCategories)}
                    filterCategories={mapCategoriesToDTO(filterCategories)}
                    settings={siteSettings}
                />
            </div>
            {siteSettings.enableTopVisited ? <TopVisitedSection products={topVisitedProducts} dictionary={dictionary.home.topVisited} /> : null}
            <SeoContentSection locale="ca" />
            <TestimonialsSection show={enableTestimonials} dictionary={dictionary.home.testimonials} />
            {siteSettings.enableStoryHighlights ? <StoryHighlightsSection dictionary={dictionary.home.storyHighlights} /> : null}
            <HowToOrderSection dictionary={dictionary.home.howToOrder} />
        </>
    )
}
