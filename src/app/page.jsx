import Image from "next/image";
import Link from 'next/link';
import { ArrowRight, Truck, ShieldCheck, RefreshCw } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import ProductCarousel from '../components/ProductCarousel';
import HeroCarousel from '../components/HeroCarousel';
import ReviewsCarousel from '../components/ReviewsCarousel';
import InfiniteProductsSection from '../components/InfiniteProductsSection';

export const revalidate = 60; // ISR revalidate every 60 seconds

const MOBILE_COLS_CLASS = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};
const TABLET_COLS_CLASS = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-4',
  5: 'sm:grid-cols-5',
};
const DESKTOP_COLS_CLASS = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6',
  7: 'lg:grid-cols-7',
  8: 'lg:grid-cols-8',
};

const DEFAULT_CAT_SECTION = {
  enabled: true,
  title: 'Shop by Category',
  subtitle: '',
  selection_mode: 'auto',
  category_ids: [],
  max_items: 12,
  per_row_desktop: 6,
  per_row_tablet: 4,
  per_row_mobile: 2,
  image_shape: 'rounded',
  card_style: 'card',
  show_names: true,
  show_view_all: true,
  view_all_label: 'View All Categories',
  view_all_url: '/categories',
};

async function fetchJsonSafe(url, opts = {}) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url, { ...opts, signal: controller.signal });
      if (!res.ok) return null;
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function fetchHomepageData() {
  try {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://backend.provokeplaytech.com/api/v1';

    const [catRes, bannerRes, sectionRes, prodRes, reviewsRes, catSectionRes] = await Promise.all([
      fetchJsonSafe(`${API_URL}/categories`, { next: { revalidate: 60, tags: ['categories'] } }),
      fetchJsonSafe(`${API_URL}/banners`, { next: { revalidate: 60, tags: ['banners'] } }),
      fetchJsonSafe(`${API_URL}/homepage/sections`, { next: { revalidate: 60, tags: ['homepage', 'products'] } }),
      fetchJsonSafe(`${API_URL}/products?page=1&limit=12&sort=created_at_desc`, { next: { revalidate: 60, tags: ['products'] } }),
      fetchJsonSafe(`${API_URL}/homepage-reviews`, { next: { revalidate: 60, tags: ['homepage-reviews'] } }),
      fetchJsonSafe(`${API_URL}/settings/homepage-categories`, { next: { revalidate: 60, tags: ['homepage-categories'] } })
    ]);

    let categories = catRes?.data?.categories || catRes?.data || [];
    if (categories.length === 0) {
      categories = [
        { id: 1, name: 'RC Cars', slug: 'rc-cars', icon: '🏎️' },
        { id: 2, name: 'Action Figures', slug: 'action-figures', icon: '🦸‍♂️' },
        { id: 3, name: 'Building Blocks', slug: 'building-blocks', icon: '🧱' },
        { id: 4, name: 'Dolls & Playsets', slug: 'dolls', icon: '🧸' },
        { id: 5, name: 'Educational Toys', slug: 'educational', icon: '📚' },
        { id: 6, name: 'Outdoor Play', slug: 'outdoor', icon: '⚽' },
        { id: 7, name: 'Puzzle & Games', slug: 'puzzles', icon: '🧩' },
        { id: 8, name: 'Art & Craft', slug: 'art', icon: '🎨' },
      ];
    }

    const banners = bannerRes?.data?.banners || [];
    const heroBanners = banners.filter(b => b.type === 'hero');
    const sections = sectionRes?.data || [];
    const initialProducts = Array.isArray(prodRes?.data?.products) ? prodRes.data.products : [];
    const initialPagination = prodRes?.data?.pagination || null;
    const reviewsSection = reviewsRes?.data?.section || null;
    const homepageReviews = Array.isArray(reviewsRes?.data?.reviews) ? reviewsRes.data.reviews : [];
    const catSection = {
      ...DEFAULT_CAT_SECTION,
      ...(catSectionRes?.data && typeof catSectionRes.data === 'object' ? catSectionRes.data : {}),
    };

    return { categories, heroBanners, sections, initialProducts, initialPagination, reviewsSection, homepageReviews, catSection };
  } catch (error) {
    console.error("Failed to fetch homepage data:", error);
    return { categories: [], heroBanners: [], sections: [], initialProducts: [], initialPagination: null, reviewsSection: null, homepageReviews: [], catSection: DEFAULT_CAT_SECTION };
  }
}

export default async function HomePage() {
  const { categories, heroBanners, sections, initialProducts, initialPagination, reviewsSection, homepageReviews, catSection } = await fetchHomepageData();

  let displayedCategories = categories;
  if (catSection.selection_mode === 'custom' && Array.isArray(catSection.category_ids) && catSection.category_ids.length > 0) {
    const catMap = new Map(categories.map((c) => [Number(c.id), c]));
    displayedCategories = catSection.category_ids.map((id) => catMap.get(Number(id))).filter(Boolean);
  }
  const catMax = Number(catSection.max_items);
  if (Number.isFinite(catMax) && catMax > 0) {
    displayedCategories = displayedCategories.slice(0, catMax);
  }

  const catGridClass = `grid gap-4 md:gap-6 ${
    MOBILE_COLS_CLASS[catSection.per_row_mobile] || 'grid-cols-2'
  } ${TABLET_COLS_CLASS[catSection.per_row_tablet] || 'sm:grid-cols-3 md:grid-cols-4'} ${
    DESKTOP_COLS_CLASS[catSection.per_row_desktop] || 'lg:grid-cols-6'
  }`;
  const catShapeClass =
    catSection.image_shape === 'circle'
      ? 'rounded-full'
      : catSection.image_shape === 'square'
      ? 'rounded-none'
      : 'rounded-2xl';
  const catCardSurface =
    catSection.card_style === 'minimal'
      ? 'bg-gray-50'
      : 'bg-gray-50 border border-gray-100 shadow-sm group-hover:shadow-md group-hover:border-red-200';

  return (
    <div className="bg-[#FAFAFA] min-h-screen pb-20">
      <h1 className="sr-only">Provoke Playtech — Premium Toys, RC Cars &amp; Educational Games</h1>

      {/* Hero Carousel */}
      <HeroCarousel banners={heroBanners} />




      {/* Dynamic Shop by Category Section */}
      {catSection.enabled && displayedCategories.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 mt-12 border-t border-gray-100">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-black text-[#17202A] font-serif">
              {catSection.title || 'Shop by Category'}
            </h2>
            {catSection.subtitle && (
              <p className="text-sm text-gray-500 font-medium mt-1.5">{catSection.subtitle}</p>
            )}
          </div>

          <div className={catGridClass}>
            {displayedCategories.map((cat, i) => (
              <Link key={cat.id || i} href={`/categories/${cat.slug}`} className="flex flex-col items-center group">
                <div className={`w-full aspect-square overflow-hidden flex items-center justify-center transition-all group-hover:-translate-y-1 relative ${catShapeClass} ${catCardSurface}`}>
                  {cat.image ? (
                    <Image
                      width={240}
                      height={240}
                      src={cat.image}
                      alt={cat.name || ''}
                      loading="lazy"
                      sizes="(max-width: 640px) 45vw, (max-width: 768px) 30vw, (max-width: 1024px) 25vw, 190px"
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  ) : (
                    <span className="text-4xl">{cat.icon || '🧸'}</span>
                  )}
                </div>
                {catSection.show_names !== false && (
                  <span className="text-sm font-bold text-[#17202A] mt-3 text-center leading-tight group-hover:text-[#F51F2D]">
                    {cat.name}
                  </span>
                )}
              </Link>
            ))}
          </div>

          {catSection.show_view_all !== false && (
            <div className="flex justify-center mt-8">
              <Link
                href={catSection.view_all_url || '/categories'}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-gray-200 bg-white hover:bg-[#17202A] hover:text-white hover:border-[#17202A] text-xs font-bold tracking-wide text-[#17202A] transition-all shadow-sm"
              >
                <span>{catSection.view_all_label || 'View All Categories'}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      )}
      {/* DYNAMIC MASTER SECTIONS */}
      {sections.map(section => {

        if (section.type === 'custom_block') {
          return (
            <section key={section.id} className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="flex flex-col md:flex-row gap-6 w-full">
                {(section.config_data || []).map((col, idx) => {
                  const rawLink = col.link_url || '';
                  const hasLink = rawLink.trim().length > 0;
                  let linkHref = hasLink ? rawLink.trim() : '#';
                  if (linkHref.includes('localhost')) {
                    try {
                      const parsed = new URL(linkHref);
                      linkHref = parsed.pathname || '/products';
                    } catch (_) {
                      linkHref = '/products';
                    }
                  }
                  const isExternal = linkHref.startsWith('http://') || linkHref.startsWith('https://');
                  const pct = Number(col.width_percentage) || Math.round(100 / (section.config_data.length || 1));
                  const colWidthDesktop = Math.round(1440 * (pct / 100));
                  const blockSizes = `(max-width: 768px) 100vw, (max-width: 1024px) ${pct}vw, ${colWidthDesktop}px`;
                  const ar = Number(col.aspect_ratio) || 2;
                  const imgWidth = Math.min(Math.max(colWidthDesktop * 2, 600), 1200);
                  const imgHeight = Math.round(imgWidth / ar);

                  return (
                    <div key={idx}
                      style={section.layout_style === 'auto' ? { '--col-flex': col.aspect_ratio || 1 } : { '--col-width': `${col.width_percentage}%` }}
                      className={`w-full ${section.layout_style === 'auto' ? 'block-col-auto' : 'block-col flex-grow-0 flex-shrink-0'}`}>
                      {hasLink ? (
                        isExternal ? (
                          <a href={linkHref} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
                            {col.image_url && (
                              <Image
                                width={imgWidth}
                                height={imgHeight}
                                src={col.image_url}
                                sizes={blockSizes}
                                loading="lazy"
                                style={{ aspectRatio: `${ar}` }}
                                className="w-full h-auto object-cover rounded-[20px] shadow-sm hover:shadow-md transition"
                                alt={col.title || `Promotional block ${idx + 1}`}
                              />
                            )}
                          </a>
                        ) : (
                          <Link href={linkHref} prefetch={false} className="block w-full h-full">
                            {col.image_url && (
                              <Image
                                width={imgWidth}
                                height={imgHeight}
                                src={col.image_url}
                                sizes={blockSizes}
                                loading="lazy"
                                style={{ aspectRatio: `${ar}` }}
                                className="w-full h-auto object-cover rounded-[20px] shadow-sm hover:shadow-md transition"
                                alt={col.title || `Promotional block ${idx + 1}`}
                              />
                            )}
                          </Link>
                        )
                      ) : (
                        <div className="w-full h-full">
                          {col.image_url && (
                            <Image
                              width={imgWidth}
                              height={imgHeight}
                              src={col.image_url}
                              sizes={blockSizes}
                              loading="lazy"
                              style={{ aspectRatio: `${ar}` }}
                              className="w-full h-auto object-cover rounded-[20px] shadow-sm"
                              alt={col.title || `Promotional block ${idx + 1}`}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }

        if (section.type === 'product_section') {
          return (
            <section key={section.id} className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="flex flex-col items-center justify-center text-center mb-10 gap-2 border-b border-gray-100 pb-6">
                <h2 className="text-3xl lg:text-4xl font-bold text-[#17202A] font-serif">{section.title}</h2>
                {section.subtitle && <p className="text-sm md:text-base text-gray-500 font-medium tracking-wide uppercase">{section.subtitle}</p>}
              </div>

              {section.layout_style === 'scrollable' ? (
                <ProductCarousel products={section.products || []} />
              ) : (
                <div className={`grid grid-cols-2 gap-4 md:gap-6 ${section.layout_style === 'grid-2' ? 'lg:grid-cols-2' :
                  section.layout_style === 'grid-3' ? 'lg:grid-cols-3' :
                    section.layout_style === 'grid-4' ? 'lg:grid-cols-4' :
                      section.layout_style === 'grid-5' ? 'lg:grid-cols-5' :
                        section.layout_style === 'grid-6' ? 'lg:grid-cols-6' :
                          'lg:grid-cols-4'
                  }`}>
                  {(section.products || []).map(p => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                  {(!section.products || section.products.length === 0) && (
                    <div className="text-gray-400 text-sm py-4 col-span-full">No products assigned yet.</div>
                  )}
                </div>
              )}
            </section>
          );
        }

        return null;
      })}

      {/* Homepage Reviews / Testimonials (Fanned Dark Carousel) */}
      <ReviewsCarousel section={reviewsSection} reviews={homepageReviews} />

      {/* Infinite Scroll Products Section */}
      <InfiniteProductsSection
        initialProducts={initialProducts}
        initialPagination={initialPagination}
      />

    </div>
  );
}

// Force recompilation