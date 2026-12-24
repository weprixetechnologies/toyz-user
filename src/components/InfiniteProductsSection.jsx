'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { RefreshCw, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import ProductCard from './ProductCard';
import { ProductCardSkeleton } from './Skeleton';

const PAGE_LIMIT = 12;
const SKELETON_COUNT = 4;

export default function InfiniteProductsSection({
  initialProducts = [],
  initialPagination = null,
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(Number(initialPagination?.page) || (initialProducts.length > 0 ? 1 : 0));
  const [total, setTotal] = useState(
    initialPagination?.total !== undefined && initialPagination?.total !== null
      ? Number(initialPagination.total)
      : initialProducts.length
  );
  const [hasMore, setHasMore] = useState(() => {
    if (initialPagination?.pages !== undefined && initialPagination?.pages !== null) {
      return (Number(initialPagination.page) || 1) < Number(initialPagination.pages);
    }
    return initialProducts.length === 0 || initialProducts.length >= PAGE_LIMIT;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [supportsIO, setSupportsIO] = useState(true);

  const sentinelRef = useRef(null);
  const isFetchingRef = useRef(false);
  const abortRef = useRef(null);
  const pageRef = useRef(page);
  const hasMoreRef = useRef(hasMore);
  const seenIdsRef = useRef(new Set(initialProducts.map((p) => p.id)));

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  const fetchNextPage = useCallback(async () => {
    if (isFetchingRef.current || !hasMoreRef.current) return;

    isFetchingRef.current = true;
    setLoading(true);
    setError(null);

    const nextPage = pageRef.current + 1;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await api.get(
        '/products',
        {
          page: nextPage,
          limit: PAGE_LIMIT,
          sort: 'created_at_desc',
        },
        { signal: controller.signal }
      );

      if (res?.aborted) return;

      if (!res?.success) {
        setError(res?.message || 'Unable to load more products right now.');
        return;
      }

      const incoming = Array.isArray(res.data?.products)
        ? res.data.products
        : Array.isArray(res.data)
        ? res.data
        : [];
      const pagination = res.data?.pagination || null;

      // Deduplicate in case catalog items shift between paginated requests
      const uniqueIncoming = [];
      for (const item of incoming) {
        if (item && item.id !== undefined && !seenIdsRef.current.has(item.id)) {
          seenIdsRef.current.add(item.id);
          uniqueIncoming.push(item);
        }
      }

      if (uniqueIncoming.length > 0) {
        setProducts((prev) => [...prev, ...uniqueIncoming]);
      }

      setPage(nextPage);
      pageRef.current = nextPage;

      if (pagination) {
        const nextTotal = Number(pagination.total) || 0;
        const nextTotalPages = Number(pagination.pages) || 0;
        setTotal(nextTotal);
        const more = nextPage < nextTotalPages && incoming.length > 0;
        setHasMore(more);
        hasMoreRef.current = more;
      } else {
        const more = incoming.length >= PAGE_LIMIT && uniqueIncoming.length > 0;
        setHasMore(more);
        hasMoreRef.current = more;
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(err?.message || 'Unable to load more products right now.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  // Load initial batch client-side only if SSR seed was empty
  useEffect(() => {
    if (initialProducts.length === 0 && !initialPagination && hasMoreRef.current) {
      fetchNextPage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // IntersectionObserver for smooth auto-pagination before hitting the bottom
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setSupportsIO(false);
      return;
    }

    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || error) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          fetchNextPage();
        }
      },
      {
        root: null,
        rootMargin: '400px 0px',
        threshold: 0,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, error, loading, page, fetchNextPage]);

  // If the catalog truly has no products at all after attempting to fetch, render nothing
  if (products.length === 0 && !loading && !error) {
    return null;
  }

  return (
    <section
      aria-labelledby="infinite-products-heading"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 mt-8 border-t border-gray-100"
    >
      <div className="flex flex-col items-center justify-center text-center mb-10 gap-2 border-b border-gray-100 pb-6">
        <h2
          id="infinite-products-heading"
          className="text-3xl lg:text-4xl font-bold text-[#17202A] font-serif"
        >
          Explore All Products
        </h2>
        <p className="text-sm md:text-base text-gray-500 font-medium tracking-wide uppercase">
          Keep scrolling to discover more
        </p>
        {total > 0 && (
          <p className="text-xs font-semibold text-[#5F6872] mt-1">
            Showing {products.length} of {total} products
          </p>
        )}
      </div>

      {/* Product Grid */}
      <div
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6"
        aria-busy={loading}
      >
        {products.map((product) => (
          <ProductCard key={product.id} product={product} priority={false} />
        ))}

        {loading &&
          Array.from({ length: SKELETON_COUNT }).map((_, idx) => (
            <ProductCardSkeleton key={`skeleton-${page}-${idx}`} />
          ))}
      </div>

      {/* Live region for screen readers */}
      <div role="status" aria-live="polite" className="sr-only">
        {loading
          ? 'Loading more products...'
          : error
          ? `Error loading products: ${error}`
          : !hasMore && products.length > 0
          ? `All ${products.length} products loaded.`
          : ''}
      </div>

      {/* Sentinel / Loading / Error / End States */}
      <div className="mt-10 flex flex-col items-center justify-center gap-4">
        {error && (
          <div className="flex flex-col sm:flex-row items-center gap-3 px-5 py-3.5 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchNextPage}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#F51F2D] hover:bg-[#D41825] text-white text-xs font-bold transition-colors"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {hasMore && !error && (
          <>
            {/* Invisible IntersectionObserver target */}
            <div ref={sentinelRef} aria-hidden="true" className="h-4 w-full" />

            {loading ? (
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#5F6872]">
                <RefreshCw
                  size={16}
                  className="motion-safe:animate-spin text-[#F51F2D]"
                  aria-hidden="true"
                />
                <span>Loading more products...</span>
              </div>
            ) : (
              !supportsIO && (
                <button
                  type="button"
                  onClick={fetchNextPage}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#17202A] hover:bg-[#F51F2D] text-white text-sm font-bold transition-colors"
                >
                  <span>Load More Products</span>
                </button>
              )
            )}
          </>
        )}

        {!hasMore && products.length > 0 && (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E7EBEF] text-xs font-semibold text-[#5F6872] shadow-sm">
              <CheckCircle2 size={15} className="text-[#18A957]" aria-hidden="true" />
              <span>
                You&apos;ve reached the end — all {products.length} products loaded
              </span>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F51F2D] hover:text-[#D41825] transition-colors"
            >
              <span>Filter &amp; browse in Shop</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
