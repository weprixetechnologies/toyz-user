'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, ChevronLeft, ChevronRight, ExternalLink, Maximize2 } from 'lucide-react';

export default function GalleryMasonry({ images = [], categories = [] }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(null);
  const dialogRef = useRef(null);

  const visibleImages = useMemo(() => {
    if (activeCategory === 'all') return images;
    return images.filter(
      (img) => (img.category || '').toLowerCase() === activeCategory.toLowerCase()
    );
  }, [images, activeCategory]);

  const selectedImage =
    selectedIndex !== null && visibleImages[selectedIndex]
      ? visibleImages[selectedIndex]
      : null;

  const openLightbox = (index) => {
    setSelectedIndex(index);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeLightbox = () => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    setSelectedIndex(null);
  };

  const showPrev = () => {
    if (visibleImages.length === 0) return;
    setSelectedIndex((prev) =>
      prev === null ? 0 : (prev - 1 + visibleImages.length) % visibleImages.length
    );
  };

  const showNext = () => {
    if (visibleImages.length === 0) return;
    setSelectedIndex((prev) =>
      prev === null ? 0 : (prev + 1) % visibleImages.length
    );
  };

  // Safari fallback for <dialog closedby="any"> light-dismiss + Arrow key navigation
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => setSelectedIndex(null);
    dialog.addEventListener('close', handleClose);

    const handleBackdropClick = (event) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };
    dialog.addEventListener('click', handleBackdropClick);

    const handleKeyDown = (event) => {
      if (!dialog.open) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          prev === null || visibleImages.length === 0
            ? null
            : (prev - 1 + visibleImages.length) % visibleImages.length
        );
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          prev === null || visibleImages.length === 0
            ? null
            : (prev + 1) % visibleImages.length
        );
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [visibleImages.length]);

  if (images.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <p className="text-lg font-bold text-[#17202A]">Gallery coming soon</p>
        <p className="text-sm text-[#5F6872] mt-1">
          Check back soon for our latest product photography and showcase moments.
        </p>
        <Link
          href="/products"
          className="inline-flex items-center mt-6 px-6 py-2.5 rounded-xl bg-[#F51F2D] hover:bg-[#D41825] text-white text-sm font-bold transition-colors"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Minimal Category Filter Bar (only when categories exist) */}
      {categories.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-center gap-2 px-4 py-4 bg-white border-b border-gray-100"
          role="group"
          aria-label="Filter gallery by category"
        >
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setSelectedIndex(null);
            }}
            aria-pressed={activeCategory === 'all'}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              activeCategory === 'all'
                ? 'bg-[#17202A] text-white'
                : 'bg-gray-100 text-[#5F6872] hover:bg-gray-200 hover:text-[#17202A]'
            }`}
          >
            All ({images.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setActiveCategory(cat);
                setSelectedIndex(null);
              }}
              aria-pressed={activeCategory === cat}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                activeCategory === cat
                  ? 'bg-[#17202A] text-white'
                  : 'bg-gray-100 text-[#5F6872] hover:bg-gray-200 hover:text-[#17202A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Flush Edge-to-Edge CSS Masonry Grid (zero gap, no fixed row heights) */}
      <div className="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-0 w-full leading-none">
        {visibleImages.map((img, idx) => {
          const hasDims = img.width && img.height;
          const imgWidth = Number(img.width) || 800;
          const imgHeight = Number(img.height) || 800;
          const label = img.title || img.alt_text || 'Gallery image';

          return (
            <figure
              key={img.id}
              className="break-inside-avoid m-0 p-0 relative group overflow-hidden bg-gray-100 block"
            >
              <button
                type="button"
                onClick={() => openLightbox(idx)}
                aria-label={`Open ${label}`}
                className="block w-full p-0 m-0 border-0 bg-transparent text-left cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#F51F2D]"
              >
                <Image
                  src={img.image_url}
                  alt={img.alt_text || img.title || 'Provoke Playtech gallery image'}
                  width={imgWidth}
                  height={imgHeight}
                  priority={idx < 4}
                  loading={idx < 6 ? 'eager' : 'lazy'}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
                  style={hasDims ? { aspectRatio: `${imgWidth} / ${imgHeight}` } : undefined}
                  className="w-full h-auto block transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </button>

              {/* Subtle Hover / Focus Caption Overlay (no extra layout space) */}
              <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-3 pt-10 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 leading-normal">
                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    {img.title && (
                      <p className="text-xs sm:text-sm font-bold text-white truncate">
                        {img.title}
                      </p>
                    )}
                    {(img.caption || img.category) && (
                      <p className="text-[11px] text-white/80 line-clamp-1">
                        {img.caption || img.category}
                      </p>
                    )}
                  </div>
                  <Maximize2
                    size={14}
                    className="text-white/90 shrink-0 mb-0.5"
                    aria-hidden="true"
                  />
                </div>
              </figcaption>
            </figure>
          );
        })}
      </div>

      {/* Accessible Native <dialog> Lightbox with Light-Dismiss */}
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-label={selectedImage?.title || selectedImage?.alt_text || 'Gallery image viewer'}
        className="gallery-lightbox m-auto p-0 bg-transparent max-w-[95vw] max-h-[92vh] w-fit overflow-visible focus:outline-none"
      >
        {selectedImage && (
          <div className="relative bg-[#0f172a] rounded-2xl overflow-hidden shadow-2xl border border-white/10 max-w-5xl max-h-[90vh] flex flex-col">
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close image viewer"
              className="absolute top-3 right-3 z-20 p-2 rounded-full bg-black/70 hover:bg-black text-white transition-colors"
            >
              <X size={20} aria-hidden="true" />
            </button>

            {visibleImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/60 hover:bg-black text-white transition-colors"
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={showNext}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/60 hover:bg-black text-white transition-colors"
                >
                  <ChevronRight size={22} aria-hidden="true" />
                </button>
              </>
            )}

            <div className="flex items-center justify-center bg-black overflow-hidden max-h-[72vh]">
              <img
                src={selectedImage.image_url}
                alt={selectedImage.alt_text || selectedImage.title || 'Gallery image'}
                className="max-h-[72vh] max-w-[92vw] w-auto h-auto object-contain block"
              />
            </div>

            {(selectedImage.title ||
              selectedImage.caption ||
              selectedImage.description ||
              selectedImage.category ||
              selectedImage.tags ||
              selectedImage.link_url) && (
              <div className="p-4 sm:p-5 bg-[#0f172a] text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedImage.title && (
                      <h2 className="text-base font-bold text-white">{selectedImage.title}</h2>
                    )}
                    {selectedImage.category && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                        {selectedImage.category}
                      </span>
                    )}
                    <span className="text-[11px] text-white/50">
                      {selectedIndex + 1} / {visibleImages.length}
                    </span>
                  </div>
                  {(selectedImage.caption || selectedImage.description) && (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {selectedImage.caption || selectedImage.description}
                    </p>
                  )}
                  {selectedImage.tags && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedImage.tags
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))}
                    </div>
                  )}
                </div>

                {selectedImage.link_url && (
                  <Link
                    href={selectedImage.link_url}
                    onClick={closeLightbox}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#F51F2D] hover:bg-[#D41825] text-white text-xs font-bold shrink-0 transition-colors"
                  >
                    <span>View Related</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
