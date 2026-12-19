'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  Copy,
  Check,
  RefreshCw,
  Download,
  ExternalLink,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Code2,
  List,
  Package,
} from 'lucide-react';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://backend.provokeplaytech.com/api/v1';

const DEFAULT_FILTERS = {
  page: '1',
  limit: '20',
  sort: 'created_at_desc',
  search: '',
  sku: '',
  category_id: '',
  brand_id: '',
  in_stock: '',
  is_featured: '',
  min_price: '',
  max_price: '',
};

const SORT_OPTIONS = [
  { value: 'created_at_desc', label: 'Newest (created_at_desc)' },
  { value: 'created_at_asc', label: 'Oldest (created_at_asc)' },
  { value: 'price_asc', label: 'Price Low → High (price_asc)' },
  { value: 'price_desc', label: 'Price High → Low (price_desc)' },
  { value: 'name_asc', label: 'Name A → Z (name_asc)' },
  { value: 'name_desc', label: 'Name Z → A (name_desc)' },
  { value: 'stock_asc', label: 'Stock Low → High (stock_asc)' },
  { value: 'stock_desc', label: 'Stock High → Low (stock_desc)' },
  { value: 'sku_asc', label: 'SKU A → Z (sku_asc)' },
  { value: 'sku_desc', label: 'SKU Z → A (sku_desc)' },
];

function buildQueryString(filters) {
  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    const trimmed = String(value ?? '').trim();
    if (trimmed !== '') {
      qs.set(key, trimmed);
    }
  });
  return qs.toString();
}

function cleanParams(filters) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    const trimmed = String(value ?? '').trim();
    if (trimmed !== '') {
      params[key] = trimmed;
    }
  });
  return params;
}

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

function CopyButton({ text, label, variant = 'secondary', className = '' }) {
  const [status, setStatus] = useState(null); // 'copied' | 'failed' | null
  const [liveMessage, setLiveMessage] = useState('');
  const timerRef = useRef(null);
  const lastMsgRef = useRef('');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!text) return;

    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      } else {
        ok = legacyCopy(text);
      }
    } catch {
      ok = legacyCopy(text);
    }

    if (timerRef.current) clearTimeout(timerRef.current);

    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastMsgRef.current) {
      msg += '\u00A0';
    }
    lastMsgRef.current = msg;

    setStatus(ok ? 'copied' : 'failed');
    setLiveMessage('');
    requestAnimationFrame(() => setLiveMessage(msg));

    timerRef.current = setTimeout(() => {
      setStatus(null);
      setLiveMessage('');
    }, 2000);
  };

  const baseStyles =
    variant === 'primary'
      ? 'bg-[#17202A] hover:bg-[#243240] text-white border border-[#17202A]'
      : 'bg-white hover:bg-gray-50 text-[#17202A] border border-gray-200';

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleCopy}
        data-copied={status === 'copied' ? '' : undefined}
        data-failed={status === 'failed' ? '' : undefined}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F51F2D] ${baseStyles} ${className}`}
      >
        {status === 'copied' ? (
          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
        ) : status === 'failed' ? (
          <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" aria-hidden="true" />
        ) : (
          <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      <span
        role="status"
        className={`pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#17202A] px-2 py-0.5 text-[11px] font-medium text-white shadow transition-opacity duration-150 ${
          status ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {liveMessage}
      </span>
    </span>
  );
}

function JsonViewerSection({
  id,
  loading,
  error,
  statusCode,
  responseTimeMs,
  badges,
  jsonOutput,
  pretty,
  onTogglePretty,
  onRetry,
  onDownload,
  emptyText = 'No JSON response available.',
}) {
  return (
    <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-gray-200 bg-gray-50/70">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {loading ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-gray-200 text-[#17202A] font-semibold">
              Fetching...
            </span>
          ) : error ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 text-red-700 font-semibold">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{statusCode ? `Error ${statusCode}` : 'Error'}</span>
            </span>
          ) : jsonOutput ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
              200 OK
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-gray-100 text-[#5F6872] font-semibold">
              Idle
            </span>
          )}

          {badges}

          {responseTimeMs !== null && !loading && (
            <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#5F6872] font-medium">
              {responseTimeMs} ms
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5"
            role="group"
            aria-label="JSON formatting"
          >
            <button
              type="button"
              onClick={() => onTogglePretty(true)}
              aria-pressed={pretty}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                pretty ? 'bg-[#17202A] text-white' : 'text-[#5F6872] hover:text-[#17202A]'
              }`}
            >
              Pretty
            </button>
            <button
              type="button"
              onClick={() => onTogglePretty(false)}
              aria-pressed={!pretty}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                !pretty ? 'bg-[#17202A] text-white' : 'text-[#5F6872] hover:text-[#17202A]'
              }`}
            >
              Minified
            </button>
          </div>

          <CopyButton text={jsonOutput} label="Copy JSON" variant="primary" />

          <button
            type="button"
            onClick={onDownload}
            disabled={!jsonOutput}
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-gray-50 text-[#17202A] border border-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 sm:px-6 py-3 bg-red-50 border-b border-red-200 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="text-xs font-semibold underline hover:text-red-900 shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-[#0f172a] text-slate-100">
        {loading ? (
          <div className="p-6 space-y-2.5">
            <div className="h-4 w-1/4 bg-slate-800 rounded motion-safe:animate-pulse" />
            <div className="h-4 w-1/2 bg-slate-800 rounded motion-safe:animate-pulse" />
            <div className="h-4 w-3/4 bg-slate-800 rounded motion-safe:animate-pulse" />
            <div className="h-4 w-2/3 bg-slate-800 rounded motion-safe:animate-pulse" />
            <div className="h-4 w-1/3 bg-slate-800 rounded motion-safe:animate-pulse" />
          </div>
        ) : jsonOutput ? (
          <pre
            tabIndex={0}
            className="max-h-[70vh] overflow-auto p-4 sm:p-6 text-xs sm:text-[13px] leading-relaxed font-mono focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-400"
          >
            <code id={id}>{jsonOutput}</code>
          </pre>
        ) : (
          <div className="p-8 text-center text-sm text-slate-400">{emptyText}</div>
        )}
      </div>
    </section>
  );
}

export default function ProductsApiViewer() {
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'detail'
  const [pretty, setPretty] = useState(true);

  // List Products API state
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [listResponse, setListResponse] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [listTimeMs, setListTimeMs] = useState(null);
  const listAbortRef = useRef(null);

  // Product Detail API state
  const [draftSlug, setDraftSlug] = useState('');
  const [appliedSlug, setAppliedSlug] = useState('');
  const [detailResponse, setDetailResponse] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [detailTimeMs, setDetailTimeMs] = useState(null);
  const detailAbortRef = useRef(null);

  const listProducts = Array.isArray(listResponse?.data?.products)
    ? listResponse.data.products
    : [];

  const fetchProductsJson = useCallback(async (filtersToUse) => {
    if (listAbortRef.current) listAbortRef.current.abort();
    const controller = new AbortController();
    listAbortRef.current = controller;

    setListLoading(true);
    setListError(null);
    const start = performance.now();

    try {
      const res = await api.get('/products', cleanParams(filtersToUse), {
        signal: controller.signal,
      });
      if (res?.aborted) return;

      setListTimeMs(Math.round(performance.now() - start));
      setListResponse(res);

      if (!res?.success) {
        setListError(res?.message || 'Failed to fetch products from API.');
      } else {
        const firstSlug = res?.data?.products?.[0]?.slug;
        if (firstSlug) {
          setDraftSlug((prev) => prev || firstSlug);
          setAppliedSlug((prev) => prev || firstSlug);
        }
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setListTimeMs(Math.round(performance.now() - start));
        setListError(err?.message || 'Unexpected error while fetching products.');
        setListResponse(null);
      }
    } finally {
      if (listAbortRef.current === controller) setListLoading(false);
    }
  }, []);

  const fetchProductDetailJson = useCallback(async (slugOrId) => {
    const target = String(slugOrId ?? '').trim();
    if (!target) {
      setDetailResponse(null);
      setDetailError(null);
      setDetailTimeMs(null);
      return;
    }

    if (detailAbortRef.current) detailAbortRef.current.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setDetailLoading(true);
    setDetailError(null);
    const start = performance.now();

    try {
      const res = await api.get(`/products/${encodeURIComponent(target)}`, {}, {
        signal: controller.signal,
      });
      if (res?.aborted) return;

      setDetailTimeMs(Math.round(performance.now() - start));
      setDetailResponse(res);

      if (!res?.success) {
        setDetailError(res?.message || 'Failed to fetch product detail from API.');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setDetailTimeMs(Math.round(performance.now() - start));
        setDetailError(err?.message || 'Unexpected error while fetching product detail.');
        setDetailResponse(null);
      }
    } finally {
      if (detailAbortRef.current === controller) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProductsJson(appliedFilters);
    return () => {
      if (listAbortRef.current) listAbortRef.current.abort();
    };
  }, [appliedFilters, fetchProductsJson]);

  useEffect(() => {
    if (appliedSlug) {
      fetchProductDetailJson(appliedSlug);
    }
    return () => {
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, [appliedSlug, fetchProductDetailJson]);

  const queryString = buildQueryString(appliedFilters);
  const listEndpointUrl = `${API_BASE_URL}/products${queryString ? `?${queryString}` : ''}`;
  const detailEndpointUrl = `${API_BASE_URL}/products/${
    appliedSlug ? encodeURIComponent(appliedSlug) : ':slug'
  }`;

  const activeEndpointUrl = activeTab === 'list' ? listEndpointUrl : detailEndpointUrl;
  const activeLoading = activeTab === 'list' ? listLoading : detailLoading;

  const listJsonOutput = listResponse
    ? JSON.stringify(listResponse, null, pretty ? 2 : 0)
    : '';
  const detailJsonOutput = detailResponse
    ? JSON.stringify(detailResponse, null, pretty ? 2 : 0)
    : '';

  const totalCount = listResponse?.data?.pagination?.total ?? null;
  const totalPages = listResponse?.data?.pagination?.pages ?? null;
  const isCached = listResponse?.meta?.cached;

  const detailProduct = detailResponse?.data?.product || null;
  const detailImagesCount = Array.isArray(detailResponse?.data?.images)
    ? detailResponse.data.images.length
    : null;
  const detailVariantsCount = Array.isArray(detailResponse?.data?.variants)
    ? detailResponse.data.variants.length
    : null;

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setAppliedFilters({ ...draftFilters });
  };

  const handleResetFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
  };

  const handleDetailSubmit = (e) => {
    e.preventDefault();
    const cleaned = draftSlug.trim();
    if (!cleaned) return;
    if (cleaned === appliedSlug) {
      fetchProductDetailJson(cleaned);
    } else {
      setAppliedSlug(cleaned);
    }
  };

  const handleDownloadJson = (content, filename) => {
    if (!content) return;
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRefresh = () => {
    if (activeTab === 'list') {
      fetchProductsJson(appliedFilters);
    } else if (appliedSlug) {
      fetchProductDetailJson(appliedSlug);
    }
  };

  return (
    <div className="bg-[#F8F9FA] min-h-screen pb-16 font-sans">
      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 text-sm text-[#5F6872]">
        <Link href="/" className="hover:text-[#F51F2D]">
          Home
        </Link>
        <span className="mx-2">&gt;</span>
        <span className="text-[#17202A] font-medium">Products API</span>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Header & Tabs Card */}
        <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F51F2D] mb-1.5">
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>Provoke Store API</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#17202A]">
                {activeTab === 'list'
                  ? 'List Products API (JSON)'
                  : 'Product Detail API (JSON)'}
              </h1>
              <p className="text-sm text-[#5F6872] mt-1">
                {activeTab === 'list'
                  ? 'Live JSON response from the backend products listing endpoint.'
                  : 'Live JSON response from the backend product detail endpoint (lookup by slug or ID).'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={activeTab === 'detail' && !appliedSlug}
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#17202A] hover:bg-[#243240] text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F51F2D]"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${activeLoading ? 'motion-safe:animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>

              {activeTab === 'detail' && !appliedSlug ? (
                <span
                  aria-disabled="true"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Raw</span>
                </span>
              ) : (
                <a
                  href={activeEndpointUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-gray-50 text-[#17202A] border border-gray-200 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F51F2D]"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Raw</span>
                </a>
              )}
            </div>
          </div>

          {/* API Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Products API endpoints"
            className="mt-5 inline-flex flex-wrap gap-2 p-1 rounded-xl bg-[#F8F9FA] border border-gray-200"
          >
            <button
              type="button"
              role="tab"
              id="tab-list"
              aria-selected={activeTab === 'list'}
              aria-controls="panel-list"
              onClick={() => setActiveTab('list')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                activeTab === 'list'
                  ? 'bg-[#17202A] text-white shadow-sm'
                  : 'text-[#5F6872] hover:text-[#17202A]'
              }`}
            >
              <List className="w-4 h-4" aria-hidden="true" />
              <span>List Products API</span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-detail"
              aria-selected={activeTab === 'detail'}
              aria-controls="panel-detail"
              onClick={() => setActiveTab('detail')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                activeTab === 'detail'
                  ? 'bg-[#17202A] text-white shadow-sm'
                  : 'text-[#5F6872] hover:text-[#17202A]'
              }`}
            >
              <Package className="w-4 h-4" aria-hidden="true" />
              <span>Product Detail API</span>
            </button>
          </div>

          {/* Endpoint Bar */}
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2.5 bg-[#F8F9FA] border border-gray-200 rounded-xl p-2.5">
            <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-bold tracking-wide shrink-0">
              GET
            </span>
            <code className="flex-1 text-xs sm:text-sm font-mono text-[#17202A] break-all select-all">
              {activeEndpointUrl}
            </code>
            <div className="shrink-0">
              <CopyButton text={activeEndpointUrl} label="Copy URL" />
            </div>
          </div>

          {/* Tab-specific Controls */}
          {activeTab === 'list' ? (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#17202A] hover:text-[#F51F2D] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Query Parameters</span>
                {filtersOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>

              {filtersOpen && (
                <form
                  onSubmit={handleApplyFilters}
                  className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">page</span>
                    <input
                      type="number"
                      min="1"
                      value={draftFilters.page}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, page: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">limit</span>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={draftFilters.limit}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, limit: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">sort</span>
                    <select
                      value={draftFilters.sort}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, sort: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">search</span>
                    <input
                      type="text"
                      placeholder="Product name, SKU..."
                      value={draftFilters.search}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, search: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">category_id</span>
                    <input
                      type="text"
                      placeholder="e.g. 1 or 1,2"
                      value={draftFilters.category_id}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, category_id: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">brand_id</span>
                    <input
                      type="text"
                      placeholder="e.g. 1 or 1,2"
                      value={draftFilters.brand_id}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, brand_id: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">sku</span>
                    <input
                      type="text"
                      placeholder="SKU filter"
                      value={draftFilters.sku}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, sku: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">in_stock</span>
                    <select
                      value={draftFilters.in_stock}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, in_stock: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    >
                      <option value="">All</option>
                      <option value="true">In stock (true)</option>
                      <option value="false">Out of stock (false)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">is_featured</span>
                    <select
                      value={draftFilters.is_featured}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, is_featured: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    >
                      <option value="">All</option>
                      <option value="true">Featured (true)</option>
                      <option value="false">Not featured (false)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">min_price</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0"
                      value={draftFilters.min_price}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, min_price: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[#5F6872]">max_price</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="10000"
                      value={draftFilters.max_price}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, max_price: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] focus:border-[#17202A] focus:outline-none"
                    />
                  </label>

                  <div className="flex items-end gap-2">
                    <button
                      type="submit"
                      className="flex-1 min-h-[38px] px-4 py-2 rounded-lg text-xs font-semibold bg-[#F51F2D] hover:bg-[#d91a26] text-white transition-colors"
                    >
                      Apply &amp; Fetch
                    </button>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="min-h-[38px] px-4 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-gray-50 text-[#17202A] border border-gray-200 transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleDetailSubmit}
              className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <label className="block md:col-span-5">
                <span className="text-xs font-medium text-[#5F6872]">
                  Product slug or ID
                </span>
                <input
                  type="text"
                  placeholder="e.g. kids-electric-car or 42"
                  value={draftSlug}
                  onChange={(e) => setDraftSlug(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-mono text-[#17202A] focus:border-[#17202A] focus:outline-none"
                />
              </label>

              <label className="block md:col-span-5">
                <span className="text-xs font-medium text-[#5F6872]">
                  Pick from loaded list
                </span>
                <select
                  value={
                    listProducts.some((p) => p.slug === draftSlug) ? draftSlug : ''
                  }
                  onChange={(e) => {
                    const nextSlug = e.target.value;
                    if (!nextSlug) return;
                    setDraftSlug(nextSlug);
                    setAppliedSlug(nextSlug);
                  }}
                  disabled={listProducts.length === 0}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-[#17202A] disabled:bg-gray-100 disabled:text-gray-400 focus:border-[#17202A] focus:outline-none"
                >
                  <option value="">
                    {listProducts.length > 0
                      ? 'Select a product...'
                      : 'No products loaded yet'}
                  </option>
                  {listProducts.map((product) => (
                    <option key={product.id} value={product.slug}>
                      #{product.id} — {product.name} ({product.slug})
                    </option>
                  ))}
                </select>
              </label>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={!draftSlug.trim()}
                  className="w-full min-h-[38px] px-4 py-2 rounded-lg text-xs font-semibold bg-[#F51F2D] hover:bg-[#d91a26] text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Fetch Detail
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Active Tab JSON Viewer */}
        {activeTab === 'list' ? (
          <div role="tabpanel" id="panel-list" aria-labelledby="tab-list">
            <JsonViewerSection
              id="products-list-api-json"
              loading={listLoading}
              error={listError}
              statusCode={listResponse?.status}
              responseTimeMs={listTimeMs}
              pretty={pretty}
              onTogglePretty={setPretty}
              jsonOutput={listJsonOutput}
              onRetry={() => fetchProductsJson(appliedFilters)}
              onDownload={() =>
                handleDownloadJson(
                  listJsonOutput,
                  `provoke-products-page-${appliedFilters.page || 1}.json`
                )
              }
              badges={
                <>
                  {listResponse?.success && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#17202A] font-medium">
                      Showing {listProducts.length}
                      {totalCount !== null ? ` of ${totalCount}` : ''} products
                    </span>
                  )}
                  {totalPages !== null && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#5F6872] font-medium">
                      Page {listResponse?.data?.pagination?.page ?? appliedFilters.page} / {totalPages}
                    </span>
                  )}
                  {typeof isCached === 'boolean' && !listLoading && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#5F6872] font-medium">
                      {isCached ? 'Redis Cache' : 'Live DB'}
                    </span>
                  )}
                </>
              }
            />
          </div>
        ) : (
          <div role="tabpanel" id="panel-detail" aria-labelledby="tab-detail">
            <JsonViewerSection
              id="product-detail-api-json"
              loading={detailLoading}
              error={detailError}
              statusCode={detailResponse?.status}
              responseTimeMs={detailTimeMs}
              pretty={pretty}
              onTogglePretty={setPretty}
              jsonOutput={detailJsonOutput}
              onRetry={() => fetchProductDetailJson(appliedSlug)}
              onDownload={() =>
                handleDownloadJson(
                  detailJsonOutput,
                  `provoke-product-${appliedSlug || 'detail'}.json`
                )
              }
              emptyText="Enter a product slug or ID above (or pick one from the dropdown) to inspect its JSON response."
              badges={
                <>
                  {detailProduct?.id !== undefined && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#17202A] font-medium">
                      ID #{detailProduct.id}
                    </span>
                  )}
                  {detailProduct?.sku && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#5F6872] font-medium">
                      SKU: {detailProduct.sku}
                    </span>
                  )}
                  {detailImagesCount !== null && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#5F6872] font-medium">
                      {detailImagesCount} images
                    </span>
                  )}
                  {detailVariantsCount !== null && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[#5F6872] font-medium">
                      {detailVariantsCount} variants
                    </span>
                  )}
                </>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
