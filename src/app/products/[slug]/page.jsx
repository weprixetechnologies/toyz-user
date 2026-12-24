import { cache } from 'react';
import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';

export const revalidate = 60;

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://backend.provokeplaytech.com/api/v1';

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 0, json: null };
  } finally {
    clearTimeout(timer);
  }
}

const getProductData = cache(async (slug) => {
  return fetchJsonWithTimeout(`${API_URL}/products/${encodeURIComponent(slug)}`, {
    next: { revalidate: 60, tags: ['products', `product-${slug}`] },
  });
});

async function getSecondaryData() {
  const [settingsRes, offersRes] = await Promise.all([
    fetchJsonWithTimeout(`${API_URL}/settings`, {
      next: { revalidate: 120, tags: ['settings'] },
    }),
    fetchJsonWithTimeout(`${API_URL}/offers`, {
      next: { revalidate: 120, tags: ['offers'] },
    }),
  ]);

  const settingsObj = settingsRes.ok ? (settingsRes.json?.data?.settings || settingsRes.json?.data || {}) : {};
  const dispatchNote = settingsObj.dispatch_note || 'Shipped within 2-3 business days';

  const allOffers = offersRes.ok && Array.isArray(offersRes.json?.data?.offers) ? offersRes.json.data.offers : [];
  const offers = allOffers.filter((o) => o.is_active);

  return { dispatchNote, offers };
}

export async function generateMetadata({ params }) {
  const slug = params?.slug;
  if (!slug) return { title: 'Product | Provoke Playtech' };

  const res = await getProductData(slug);
  const product = res.ok ? (res.json?.data?.product || res.json?.data) : null;
  if (!product) {
    return { title: 'Product | Provoke Playtech' };
  }

  const images = res.json?.data?.images || [];
  const ogImage = product.og_image || product.primary_image || images[0]?.url || undefined;

  return {
    title: product.meta_title || `${product.name} | Provoke Playtech`,
    description: product.meta_desc || product.short_desc || `Buy ${product.name} online at Provoke Playtech.`,
    openGraph: ogImage
      ? {
          title: product.meta_title || product.name,
          description: product.meta_desc || product.short_desc || undefined,
          images: [{ url: ogImage }],
        }
      : undefined,
  };
}

export default async function ProductDetailPage({ params }) {
  const slug = params?.slug;

  const [productRes, secondary] = await Promise.all([
    getProductData(slug),
    getSecondaryData(),
  ]);

  if (productRes.status === 404) {
    notFound();
  }

  const serverFetchFailed = !productRes.ok || !productRes.json?.success || !productRes.json?.data;

  let initialProduct = null;
  let initialVariants = [];

  if (!serverFetchFailed) {
    const raw = productRes.json.data;
    const prod = { ...(raw.product || raw) };
    prod.images = Array.isArray(raw.images) ? raw.images : (Array.isArray(prod.images) ? prod.images : []);
    if (!prod.images.length && prod.primary_image) {
      prod.images = [{ url: prod.primary_image }];
    }
    initialProduct = prod;
    initialVariants = Array.isArray(raw.variants) ? raw.variants : [];
  }

  return (
    <ProductDetailClient
      key={slug}
      slug={slug}
      initialProduct={initialProduct}
      initialVariants={initialVariants}
      initialDispatchNote={secondary.dispatchNote}
      initialOffers={secondary.offers}
      serverFetchFailed={serverFetchFailed}
    />
  );
}
