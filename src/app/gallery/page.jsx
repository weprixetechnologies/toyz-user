import GalleryMasonry from '../../components/GalleryMasonry';

export const revalidate = 300; // ISR: regenerate every 5 min (+ on-demand tag revalidation)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://backend.provokeplaytech.com/api/v1';

async function fetchGalleryData() {
  try {
    const res = await fetch(`${API_URL}/gallery`, {
      next: { revalidate: 300, tags: ['gallery'] },
    });
    if (!res.ok) return { images: [], categories: [] };
    const json = await res.json();
    const images = Array.isArray(json?.data?.images) ? json.data.images : [];
    const categories = Array.isArray(json?.data?.categories) ? json.data.categories : [];
    return { images, categories };
  } catch (err) {
    console.error('Failed to fetch gallery:', err);
    return { images: [], categories: [] };
  }
}

export async function generateMetadata() {
  const { images } = await fetchGalleryData();
  const leadImage = images[0]?.image_url || undefined;

  return {
    title: 'Gallery — Provoke Playtech Toys, RC Cars & Showcase',
    description:
      'Explore our masonry photo gallery featuring Provoke Playtech RC cars, toys, action figures, and play highlights.',
    openGraph: {
      title: 'Gallery — Provoke Playtech',
      description:
        'Explore our high-resolution AVIF photo gallery showcasing Provoke Playtech products and moments.',
      type: 'website',
      ...(leadImage ? { images: [{ url: leadImage, alt: images[0]?.alt_text || 'Provoke Gallery' }] } : {}),
    },
    twitter: {
      card: leadImage ? 'summary_large_image' : 'summary',
      title: 'Gallery — Provoke Playtech',
      description: 'Explore our masonry photo gallery of RC cars, toys, and highlights.',
      ...(leadImage ? { images: [leadImage] } : {}),
    },
  };
}

export default async function GalleryPage() {
  const { images, categories } = await fetchGalleryData();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name: 'Provoke Playtech Gallery',
    description: 'Masonry photo gallery of Provoke Playtech products, RC cars, and toys.',
    associatedMedia: images.map((img) => ({
      '@type': 'ImageObject',
      contentUrl: img.image_url,
      name: img.title || img.alt_text || 'Provoke Playtech Gallery Image',
      ...(img.description || img.caption
        ? { description: img.description || img.caption }
        : {}),
      ...(img.caption ? { caption: img.caption } : {}),
      ...(img.width ? { width: Number(img.width) } : {}),
      ...(img.height ? { height: Number(img.height) } : {}),
      ...(img.tags ? { keywords: img.tags } : {}),
      encodingFormat: img.mime_type || 'image/avif',
    })),
  };

  return (
    <div className="bg-[#FAFAFA] min-h-screen">
      {/* Structured data for Google Images & Rich Results */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="bg-white border-b border-gray-100 py-8 sm:py-10 px-4 text-center">
        <h1 className="text-3xl sm:text-4xl font-black text-[#17202A] font-serif">
          Gallery
        </h1>
        <p className="text-sm text-[#5F6872] mt-2 max-w-2xl mx-auto">
          Browse our collection of product showcases, action shots, and play highlights.
        </p>
      </header>

      <GalleryMasonry images={images} categories={categories} />
    </div>
  );
}
