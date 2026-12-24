'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { ShoppingCart, Heart, User, Search, Menu, X, Gift, Truck, Star, Phone, ArrowRight, ArrowLeft, Flame, Sparkles, Zap, Tag, ChevronDown, Mail, ShieldCheck, BookOpen, Image as ImageIcon } from 'lucide-react';
import { api } from '../lib/api';
import Image from 'next/image';

const DEFAULT_LEFT_MENU = [
  { id: 'lm-home', label: 'Home', url: '/', target: '_self', enabled: true, icon: 'none', children: [] },
  { id: 'lm-shop', label: 'Shop', url: '/products', target: '_self', enabled: true, icon: 'none', children: [] },
  { id: 'lm-categories', label: 'Categories', url: '/categories', target: '_self', enabled: true, icon: 'none', children: [] },
  { id: 'lm-offers', label: 'Offers', url: '/offers', target: '_self', enabled: true, icon: 'none', children: [] },
  { id: 'lm-gallery', label: 'Gallery', url: '/gallery', target: '_self', enabled: true, icon: 'none', children: [] },
  { id: 'lm-blogs', label: 'Blogs', url: '/blogs', target: '_self', enabled: true, icon: 'none', children: [] },
];

const DEFAULT_RIGHT_MENU = [
  { id: 'rm-contact', label: 'Contact Us', url: 'tel:+919999999999', target: '_self', enabled: true, icon: 'phone', children: [] },
];

function renderMenuIcon(iconName) {
  switch (iconName) {
    case 'phone': return <Phone size={14} className="text-[#1877F2] shrink-0" aria-hidden="true" />;
    case 'mail': return <Mail size={14} className="text-[#F51F2D] shrink-0" aria-hidden="true" />;
    case 'tag': return <Tag size={14} className="text-[#F51F2D] shrink-0" aria-hidden="true" />;
    case 'sparkles': return <Sparkles size={14} className="text-amber-500 shrink-0" aria-hidden="true" />;
    case 'gift': return <Gift size={14} className="text-emerald-600 shrink-0" aria-hidden="true" />;
    case 'shield': return <ShieldCheck size={14} className="text-indigo-600 shrink-0" aria-hidden="true" />;
    case 'image': return <ImageIcon size={14} className="text-sky-600 shrink-0" aria-hidden="true" />;
    case 'book': return <BookOpen size={14} className="text-slate-600 shrink-0" aria-hidden="true" />;
    default: return null;
  }
}

function isExternalHref(url = '') {
  return /^(https?:|tel:|mailto:)/i.test(String(url).trim());
}

function NavLinkOrAnchor({ href, target, className, onClick, children }) {
  const safeHref = String(href || '').trim() || '#';
  if (isExternalHref(safeHref) || target === '_blank') {
    return (
      <a
        href={safeHref}
        target={target === '_blank' ? '_blank' : undefined}
        rel={target === '_blank' ? 'noopener noreferrer' : undefined}
        onClick={onClick}
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={safeHref} onClick={onClick} className={className}>
      {children}
    </Link>
  );
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, isReseller } = useAuth();
  const { itemCount } = useCart();
  const { wishlist } = useWishlist();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [mobileExpandedIds, setMobileExpandedIds] = useState({});
  const navBarRef = useRef(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [headerData, setHeaderData] = useState({
    logo_url: '',
    logo_text: '',
    logo_tagline: '',
    logo_width: 200,
    logo_width_mobile: 150,
    show_tagline: false,
    announcement_bar: {
      enabled: true,
      shipping_text: 'Free Shipping on Orders Above ₹999',
      discount_text: 'Get 10% OFF on First Order | Use Code: TOY10',
      returns_text: 'Easy Returns | 100% Original Products'
    },
    left_menu: DEFAULT_LEFT_MENU,
    right_menu: DEFAULT_RIGHT_MENU
  });
  const [loadingLogo, setLoadingLogo] = useState(true);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    try {
      const cached = localStorage.getItem('ecom_header_config') || sessionStorage.getItem('ecom_header_config');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          setHeaderData(prev => ({ ...prev, ...parsed }));
          if (parsed.logo_url) {
            setLoadingLogo(false);
          }
        }
      }
    } catch (_) { }

    async function loadHeader() {
      try {
        let res = await api.get('/header');
        if (!res.success || !res.data) {
          const setRes = await api.get('/settings');
          if (setRes.success && setRes.data?.settings?.header_settings) {
            const raw = setRes.data.settings.header_settings;
            res = { success: true, data: typeof raw === 'string' ? JSON.parse(raw) : raw };
          }
        }
        if (isMounted && res.success && res.data) {
          setHeaderData(prev => ({
            ...prev,
            ...res.data,
            announcement_bar: {
              ...prev.announcement_bar,
              ...(res.data.announcement_bar || {})
            }
          }));
          try {
            localStorage.setItem('ecom_header_config', JSON.stringify(res.data));
            sessionStorage.setItem('ecom_header_config', JSON.stringify(res.data));
          } catch (_) { }
        }
      } catch (_) {
      } finally {
        if (isMounted) {
          setLoadingLogo(false);
        }
      }
    }
    loadHeader();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    const fetchResults = async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        return;
      }
      setIsSearching(true);
      const res = await api.get('/products', { search: searchQuery.trim(), limit: 5 });
      if (res.success) {
        setSearchResults(res.data?.products || res.data || []);
      }
      setIsSearching(false);
    };

    const timer = setTimeout(() => fetchResults(), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
      if (navBarRef.current && !navBarRef.current.contains(e.target)) {
        setOpenDropdownId(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSearchDropdown(false);
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const desktopWidth = Math.max(200, Number(headerData.logo_width) || 200);
  const mobileWidth = Number(headerData.logo_width_mobile) || Math.min(160, Math.round(desktopWidth * 0.75));

  const isResellerPage = pathname === '/reseller' || pathname?.startsWith('/reseller');

  if (isResellerPage) {
    return (
      <header className="sticky top-0 z-50 w-full font-sans shadow-2xl">
        {/* Top Dark Bar */}
        <div className="bg-[#080B12]/95 backdrop-blur-md border-b border-amber-500/30 px-3 sm:px-6 lg:px-8 py-3 transition-all">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">

            {/* Back button with back arrow and RETURN TO NORMAL */}
            <Link
              href="/"
              className="inline-flex items-center gap-2 sm:gap-2.5 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs sm:text-sm tracking-wider uppercase shadow-lg shadow-red-950/70 border border-red-400/40 hover:scale-105 active:scale-95 transition-all duration-300 group flex-shrink-0"
              title="Return to Normal Store"
              aria-label="Return to Normal Store"
            >
              <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
              <span>RETURN TO NORMAL</span>
            </Link>

            {/* Center: Premium Heavy Discount Emblem */}
            <div className="hidden md:flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-yellow-500/25 to-amber-500/15 border border-amber-400/40 shadow-inner">
              <Flame size={18} className="text-amber-400 animate-pulse" />
              <span className="text-xs lg:text-sm font-black tracking-widest text-amber-300 uppercase">
                VIP HEAVY DISCOUNT STORE
              </span>
              <Sparkles size={16} className="text-yellow-300" />
            </div>

            {/* Right: Cart & Wishlist */}
            <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
              <Link
                href="/account/wishlist"
                className="hidden sm:flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-900 border border-slate-700 text-slate-300 hover:text-rose-400 hover:border-rose-400 transition"
                title="Wishlist"
                aria-label="Wishlist"
              >
                <Heart size={18} />
              </Link>

              <Link
                href="/cart"
                aria-label="Shopping Cart"
                className="relative flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs sm:text-sm shadow-md hover:shadow-amber-500/30 transition-all hover:scale-105"
              >
                <ShoppingCart size={18} />
                <span className="hidden sm:inline">CART</span>
                {itemCount > 0 && (
                  <span className="bg-slate-950 text-amber-300 text-[11px] font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center">
                    {itemCount}
                  </span>
                )}
              </Link>
            </div>

          </div>
        </div>

        {/* Big Marquee Bar */}
        <div className="bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 border-b-2 border-amber-500 shadow-md overflow-hidden select-none py-2.5 sm:py-3.5">
          <div className="animate-marquee-scroll whitespace-nowrap flex items-center gap-8 text-sm sm:text-lg md:text-xl lg:text-2xl font-black tracking-widest uppercase">
            {/* Repeated tracks for seamless continuous infinite marquee scroll */}
            <span className="flex items-center gap-6">
              <span>⚡ HEAVY DISCOUNT WHOLESALE STORE ⚡</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>🔥 SPECIAL RESELLER DISCOUNT UNLOCKED 🔥</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>💎 EXCLUSIVE B2B PRICING ACTIVE 💎</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>🚀 BUY MORE SAVE MORE 🚀</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>🏷️ DIRECT FACTORY PRICES ON ALL ITEMS 🏷️</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>👑 MAXIMUM PROFIT MARGINS GUARANTEED 👑</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
            </span>
            <span className="flex items-center gap-6">
              <span>⚡ HEAVY DISCOUNT WHOLESALE STORE ⚡</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>🔥 SPECIAL RESELLER DISCOUNT UNLOCKED 🔥</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>💎 EXCLUSIVE B2B PRICING ACTIVE 💎</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>🚀 BUY MORE SAVE MORE 🚀</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>🏷️ DIRECT FACTORY PRICES ON ALL ITEMS 🏷️</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
              <span>👑 MAXIMUM PROFIT MARGINS GUARANTEED 👑</span>
              <span className="text-red-700 font-extrabold text-xl">●</span>
            </span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 bg-white font-sans border-b border-gray-100 shadow-sm">
      {/* Top Announcement Bar */}
      {headerData.announcement_bar?.enabled !== false && (
        <div className="bg-[#071C2B] text-white text-[11px] font-medium py-2 hidden md:block">
          <div className="max-w-7xl mx-auto px-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-yellow-400">🚚</span>
              <span>{headerData.announcement_bar?.shipping_text || 'Free Shipping on Orders Above ₹999'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-pink-400">🎁</span>
              <span>{headerData.announcement_bar?.discount_text || 'Get 10% OFF on First Order | Use Code: TOY10'}</span>
            </div>
            <div className="flex items-center gap-2 text-gray-300">
              <Star size={12} className="text-yellow-400 fill-yellow-400" />
              <span>{headerData.announcement_bar?.returns_text || 'Easy Returns | 100% Original Products'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Middle Bar */}
      <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between gap-6">

        {/* Mobile Menu Button */}
        <button
          className="md:hidden text-gray-900 p-2 min-w-[44px] min-h-[44px] flex items-center justify-center focus:outline-none"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>

        {/* Brand Logo */}
        <Link href="/" className="flex flex-col flex-shrink-0" aria-label="Provoke Playtech Home">
          {loadingLogo ? (
            /* Skeleton Loader */
            <div
              className="h-9 sm:h-11 bg-gray-200/80 animate-pulse rounded-lg flex items-center justify-center flex-shrink-0 w-[var(--logo-w-mobile)] md:w-[var(--logo-w-desktop)] md:min-w-[200px]"
              style={{
                '--logo-w-mobile': `${mobileWidth}px`,
                '--logo-w-desktop': `${desktopWidth}px`
              }}
              aria-label="Loading logo"
            />
          ) : headerData.logo_url && !logoError ? (
            <div className="flex items-center flex-shrink-0">
              <Image
                src={headerData.logo_url}
                alt={headerData.logo_text || 'Provoke Playtech'}
                width={desktopWidth}
                height={Math.round(desktopWidth * 0.3)}
                sizes="(max-width: 768px) 150px, 200px"
                priority
                onError={() => setLogoError(true)}
                className="h-auto object-contain block max-w-full w-[var(--logo-w-mobile)] md:w-[var(--logo-w-desktop)] md:min-w-[200px]"
                style={{
                  '--logo-w-mobile': `${mobileWidth}px`,
                  '--logo-w-desktop': `${desktopWidth}px`
                }}
              />
            </div>
          ) : headerData.logo_text ? (
            <div className="flex flex-col flex-shrink-0">
              <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight leading-none">
                {headerData.logo_text}
              </div>
              {headerData.show_tagline !== false && headerData.logo_tagline && (
                <div className="text-[9px] font-bold text-gray-500 tracking-widest mt-0.5 uppercase">
                  {headerData.logo_tagline}
                </div>
              )}
            </div>
          ) : (
            <div
              className="h-9 sm:h-11 bg-gray-100 rounded-lg flex-shrink-0 w-[var(--logo-w-mobile)] md:w-[var(--logo-w-desktop)] md:min-w-[200px]"
              style={{
                '--logo-w-mobile': `${mobileWidth}px`,
                '--logo-w-desktop': `${desktopWidth}px`
              }}
            />
          )}
        </Link>

        {/* Search Bar */}
        <div ref={searchRef} className="flex-1 max-w-2xl hidden md:block relative">
          <form onSubmit={handleSearch} className="flex w-full border border-gray-200 rounded-lg overflow-hidden focus-within:border-gray-300 focus-within:ring-2 focus-within:ring-gray-100 transition-all shadow-sm">
            <input
              type="text"
              placeholder="Search for toys, RC cars, brands..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchDropdown(true);
              }}
              onFocus={() => setShowSearchDropdown(true)}
              className="w-full px-4 py-2.5 text-sm focus:outline-none text-gray-700"
            />
            <button type="submit" aria-label="Search products" className="bg-[#F51F2D] text-white px-6 hover:bg-[#d41828] transition flex items-center justify-center">
              <Search size={20} />
            </button>
          </form>
          {showSearchDropdown && searchQuery.trim().length > 0 && (
            <div className="absolute top-full mt-2 left-0 right-0 bg-white border border-gray-100 rounded-lg shadow-lg z-50 overflow-hidden max-h-96 overflow-y-auto">
              {isSearching ? (
                <div className="p-4 text-sm text-gray-500 text-center">Searching...</div>
              ) : searchResults.length > 0 ? (
                <div>
                  {searchResults.map((product) => (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      onClick={() => {
                        setShowSearchDropdown(false);
                        setSearchQuery('');
                      }}
                      className="flex items-center gap-4 p-3 hover:bg-gray-50 border-b border-gray-50 last:border-0"
                    >
                      <div className="w-12 h-12 relative flex-shrink-0 bg-gray-100 rounded overflow-hidden">
                        {product.primary_image ? (
                          <Image src={product.primary_image} alt={product.name} fill sizes="48px" className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <ShoppingCart size={16} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-800 truncate">{product.name}</div>
                        <div className="text-xs text-gray-500">₹{product.sale_price || product.base_price}</div>
                      </div>
                    </Link>
                  ))}
                  <button
                    onClick={handleSearch}
                    className="w-full p-3 text-sm text-center text-[#F51F2D] font-bold hover:bg-gray-50"
                  >
                    View all results
                  </button>
                </div>
              ) : (
                <div className="p-4 text-sm text-gray-500 text-center">No products found</div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Icons */}
        <div className="flex items-center gap-6 md:gap-8 ml-auto">
          {user ? (
            <div className="hidden md:flex flex-col items-end group relative cursor-pointer">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                <User size={22} className="text-gray-700" />
                <div className="flex flex-col items-start leading-none gap-1">
                  <span className="text-xs text-gray-900 font-bold">{user.name || 'Account'}</span>
                  <span className="text-[10px] text-gray-500 font-medium">My Account</span>
                </div>
              </div>
              <div className="absolute top-full right-0 pt-2 w-48 hidden group-hover:block z-50">
                <div className="bg-white border border-gray-100 rounded-lg shadow-lg py-2">
                  <Link href="/account" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Dashboard</Link>
                  <Link href="/account/orders" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Orders</Link>
                  {user?.role === 'admin' && (
                    <a href="http://72.60.219.181:3001" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-sky-700 font-bold hover:bg-sky-50">Admin Panel</a>
                  )}
                  <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-[#F51F2D] font-bold hover:bg-gray-50">Logout</button>
                </div>
              </div>
            </div>
          ) : (
            <Link href="/login" aria-label="Account Login or Sign Up" className="hidden md:flex items-center gap-2">
              <User size={24} className="text-gray-700" />
              <div className="flex flex-col leading-none gap-0.5">
                <span className="text-[11px] font-bold text-gray-900">Login / Sign Up</span>
                <span className="text-[10px] text-gray-500 font-medium">My Account</span>
              </div>
            </Link>
          )}

          <Link href="/account/wishlist" aria-label="View Wishlist" className="flex flex-col items-center gap-1 group relative min-w-[36px] justify-center">
            <div className="relative">
              <Heart size={24} className="text-gray-700 group-hover:text-[#F51F2D] transition" />
              {wishlist?.length > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-[#F51F2D] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-white">
                  {wishlist.length}
                </span>
              )}
            </div>
            <span className="hidden md:block text-[10px] font-bold text-gray-600">Wishlist</span>
          </Link>

          <Link href="/cart" aria-label="View Shopping Cart" className="flex flex-col items-center gap-1 group relative min-w-[36px] justify-center">
            <div className="relative">
              <ShoppingCart size={24} className="text-gray-700 group-hover:text-[#F51F2D] transition" />
              {itemCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-[#F51F2D] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-white">
                  {itemCount}
                </span>
              )}
            </div>
            <span className="hidden md:block text-[10px] font-bold text-gray-600">Cart</span>
          </Link>
        </div>
      </div>

      {/* Bottom Dynamic Menu Bar (Left & Right Menus with Dropdowns) */}
      {(() => {
        const leftItems = (Array.isArray(headerData.left_menu) ? headerData.left_menu : DEFAULT_LEFT_MENU)
          .filter((item) => item && item.enabled !== false && item.label);
        const rightItems = (Array.isArray(headerData.right_menu) ? headerData.right_menu : DEFAULT_RIGHT_MENU)
          .filter((item) => item && item.enabled !== false && item.label);

        const isItemActive = (url = '') => {
          if (!url || url === '#' || isExternalHref(url)) return false;
          if (url === '/') return pathname === '/';
          return pathname === url || pathname?.startsWith(`${url}/`);
        };

        const renderDesktopItem = (item, align = 'left') => {
          const activeChildren = Array.isArray(item.children)
            ? item.children.filter((c) => c && c.enabled !== false && c.label)
            : [];
          const hasDropdown = activeChildren.length > 0;
          const isOpen = openDropdownId === item.id;
          const active = isItemActive(item.url) || activeChildren.some((c) => isItemActive(c.url));
          const linkClass = `inline-flex items-center gap-1.5 text-sm font-bold transition whitespace-nowrap ${
            active ? 'text-[#F51F2D]' : 'text-gray-800 hover:text-[#F51F2D]'
          }`;

          if (!hasDropdown) {
            return (
              <NavLinkOrAnchor key={item.id} href={item.url} target={item.target} className={linkClass}>
                {renderMenuIcon(item.icon)}
                <span>{item.label}</span>
              </NavLinkOrAnchor>
            );
          }

          return (
            <div
              key={item.id}
              className="relative group"
              onMouseEnter={() => setOpenDropdownId(item.id)}
              onMouseLeave={() => setOpenDropdownId((prev) => (prev === item.id ? null : prev))}
            >
              <div className="inline-flex items-center gap-0.5">
                {item.url && item.url !== '#' ? (
                  <NavLinkOrAnchor
                    href={item.url}
                    target={item.target}
                    onClick={() => setOpenDropdownId(null)}
                    className={linkClass}
                  >
                    {renderMenuIcon(item.icon)}
                    <span>{item.label}</span>
                  </NavLinkOrAnchor>
                ) : (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => setOpenDropdownId((prev) => (prev === item.id ? null : item.id))}
                    className={linkClass}
                  >
                    {renderMenuIcon(item.icon)}
                    <span>{item.label}</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Toggle ${item.label} dropdown`}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() => setOpenDropdownId((prev) => (prev === item.id ? null : item.id))}
                  className="p-0.5 text-gray-500 hover:text-[#F51F2D] transition"
                >
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-150 ${isOpen ? 'rotate-180 text-[#F51F2D]' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Dropdown Panel */}
              <div
                role="menu"
                className={`absolute top-full pt-2 z-50 min-w-[210px] max-w-[280px] transition-all duration-150 ${
                  align === 'right' ? 'right-0' : 'left-0'
                } ${
                  isOpen
                    ? 'opacity-100 visible translate-y-0 pointer-events-auto'
                    : 'opacity-0 invisible -translate-y-1 pointer-events-none'
                }`}
              >
                <div className="bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 overflow-hidden">
                  {activeChildren.map((child) => (
                    <NavLinkOrAnchor
                      key={child.id}
                      href={child.url}
                      target={child.target}
                      onClick={() => setOpenDropdownId(null)}
                      className={`block px-4 py-2 text-sm font-semibold transition ${
                        isItemActive(child.url)
                          ? 'bg-red-50 text-[#F51F2D]'
                          : 'text-gray-700 hover:bg-gray-50 hover:text-[#F51F2D]'
                      }`}
                    >
                      {child.label}
                    </NavLinkOrAnchor>
                  ))}
                </div>
              </div>
            </div>
          );
        };

        return (
          <div ref={navBarRef} className="hidden md:block border-t border-gray-100 bg-gray-50/50">
            <div className="max-w-7xl mx-auto px-4 flex items-center gap-7 py-2.5">
              {/* Left Menu */}
              <nav aria-label="Primary navigation" className="flex items-center gap-7 flex-wrap">
                {leftItems.map((item) => renderDesktopItem(item, 'left'))}
              </nav>

              {/* Right Menu */}
              <div className="ml-auto flex items-center gap-6">
                {isReseller && (
                  <Link href="/reseller" className="relative flex items-center gap-1.5 text-sm font-black text-emerald-800 px-4 py-1.5 rounded-full overflow-hidden group shadow-sm hover:shadow-md transition-all hover:scale-105">
                    <div className="absolute inset-0 bg-gradient-to-r from-emerald-400 via-green-300 to-emerald-400 animate-moving-gradient"></div>
                    <div className="absolute inset-[2px] bg-white rounded-full"></div>
                    <div className="absolute inset-[2px] bg-emerald-500/20 rounded-full"></div>
                    <Gift size={14} className="relative z-10 text-emerald-600 group-hover:rotate-12 transition-transform" />
                    <span className="relative z-10 tracking-wide uppercase text-[11px]">Reseller Panel</span>
                  </Link>
                )}
                <nav aria-label="Secondary navigation" className="flex items-center gap-6">
                  {rightItems.map((item) => renderDesktopItem(item, 'right'))}
                </nav>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Mobile Menu Dropdown */}
      {menuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white p-4 space-y-4">
          <div className="relative">
            <form onSubmit={handleSearch} className="flex w-full border border-gray-200 rounded-lg overflow-hidden">
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onFocus={() => setShowSearchDropdown(true)}
                className="flex-1 px-4 py-2 text-sm focus:outline-none"
              />
              <button type="submit" aria-label="Search products" className="bg-[#F51F2D] text-white px-4 min-w-[44px] min-h-[44px] flex items-center justify-center">
                <Search size={18} />
              </button>
            </form>
            {showSearchDropdown && searchQuery.trim().length > 0 && (
              <div className="absolute top-full mt-2 left-0 right-0 bg-white border border-gray-100 rounded-lg shadow-lg z-50 overflow-hidden max-h-64 overflow-y-auto">
                {isSearching ? (
                  <div className="p-4 text-sm text-gray-500 text-center">Searching...</div>
                ) : searchResults.length > 0 ? (
                  <div>
                    {searchResults.map((product) => (
                      <Link
                        key={product.id}
                        href={`/products/${product.slug}`}
                        onClick={() => {
                          setShowSearchDropdown(false);
                          setSearchQuery('');
                          setMenuOpen(false);
                        }}
                        className="flex items-center gap-4 p-3 hover:bg-gray-50 border-b border-gray-50 last:border-0"
                      >
                        <div className="w-10 h-10 relative flex-shrink-0 bg-gray-100 rounded overflow-hidden">
                          {product.primary_image ? (
                            <Image src={product.primary_image} alt={product.name} fill sizes="40px" className="object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                              <ShoppingCart size={12} />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-gray-800 truncate">{product.name}</div>
                          <div className="text-xs text-gray-500">₹{product.sale_price || product.base_price}</div>
                        </div>
                      </Link>
                    ))}
                    <button
                      onClick={(e) => {
                        handleSearch(e);
                        setMenuOpen(false);
                      }}
                      className="w-full p-3 text-sm text-center text-[#F51F2D] font-bold hover:bg-gray-50"
                    >
                      View all results
                    </button>
                  </div>
                ) : (
                  <div className="p-4 text-sm text-gray-500 text-center">No products found</div>
                )}
              </div>
            )}
          </div>
          <nav className="flex flex-col gap-2 font-bold text-gray-800">
            {[
              ...(Array.isArray(headerData.left_menu) ? headerData.left_menu : DEFAULT_LEFT_MENU),
              ...(Array.isArray(headerData.right_menu) ? headerData.right_menu : DEFAULT_RIGHT_MENU),
            ]
              .filter((item) => item && item.enabled !== false && item.label)
              .map((item) => {
                const activeChildren = Array.isArray(item.children)
                  ? item.children.filter((c) => c && c.enabled !== false && c.label)
                  : [];
                const isExpanded = Boolean(mobileExpandedIds[item.id]);
                const isActive =
                  item.url && item.url !== '#' && !isExternalHref(item.url)
                    ? item.url === '/'
                      ? pathname === '/'
                      : pathname?.startsWith(item.url)
                    : false;

                if (activeChildren.length === 0) {
                  return (
                    <NavLinkOrAnchor
                      key={item.id}
                      href={item.url}
                      target={item.target}
                      onClick={() => setMenuOpen(false)}
                      className={`inline-flex items-center gap-2 py-1 ${
                        isActive ? 'text-[#F51F2D]' : 'hover:text-[#F51F2D]'
                      }`}
                    >
                      {renderMenuIcon(item.icon)}
                      <span>{item.label}</span>
                    </NavLinkOrAnchor>
                  );
                }

                return (
                  <div key={item.id} className="border-b border-gray-100 pb-2">
                    <div className="flex items-center justify-between">
                      {item.url && item.url !== '#' ? (
                        <NavLinkOrAnchor
                          href={item.url}
                          target={item.target}
                          onClick={() => setMenuOpen(false)}
                          className={`inline-flex items-center gap-2 py-1 ${
                            isActive ? 'text-[#F51F2D]' : 'hover:text-[#F51F2D]'
                          }`}
                        >
                          {renderMenuIcon(item.icon)}
                          <span>{item.label}</span>
                        </NavLinkOrAnchor>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setMobileExpandedIds((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          className="inline-flex items-center gap-2 py-1 text-left hover:text-[#F51F2D]"
                        >
                          {renderMenuIcon(item.icon)}
                          <span>{item.label}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Toggle ${item.label} submenu`}
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setMobileExpandedIds((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                        className="p-1.5 text-gray-500 hover:text-[#F51F2D]"
                      >
                        <ChevronDown
                          size={16}
                          className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                    {isExpanded && (
                      <div className="ml-4 mt-1 flex flex-col gap-2 border-l-2 border-gray-200 pl-3 font-semibold text-sm text-gray-700">
                        {activeChildren.map((child) => (
                          <NavLinkOrAnchor
                            key={child.id}
                            href={child.url}
                            target={child.target}
                            onClick={() => setMenuOpen(false)}
                            className="hover:text-[#F51F2D] py-0.5"
                          >
                            {child.label}
                          </NavLinkOrAnchor>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </nav>
        </div>
      )}

    </header>
  );
}
