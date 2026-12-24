'use client';

import { useState, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const CHAMFER_CLIP = 'polygon(0 0, calc(100% - 28px) 0, 100% 28px, 100% 100%, 0 100%)';

function getCircularOffset(index, activeIndex, total) {
  let diff = index - activeIndex;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

function getCardStyle(offset) {
  if (offset === 0) {
    return {
      transform: 'translate(-50%, 0px) scale(1) rotate(0deg)',
      opacity: 1,
      zIndex: 30,
      pointerEvents: 'auto',
    };
  }
  if (offset === -1) {
    return {
      transform: 'translate(calc(-50% - 56%), 14px) scale(0.91) rotate(-3.5deg)',
      opacity: 0.78,
      zIndex: 20,
      pointerEvents: 'auto',
    };
  }
  if (offset === 1) {
    return {
      transform: 'translate(calc(-50% + 56%), 14px) scale(0.91) rotate(3.5deg)',
      opacity: 0.78,
      zIndex: 20,
      pointerEvents: 'auto',
    };
  }
  if (offset === -2) {
    return {
      transform: 'translate(calc(-50% - 106%), 28px) scale(0.83) rotate(-7.5deg)',
      opacity: 0.42,
      zIndex: 10,
      pointerEvents: 'auto',
    };
  }
  if (offset === 2) {
    return {
      transform: 'translate(calc(-50% + 106%), 28px) scale(0.83) rotate(7.5deg)',
      opacity: 0.42,
      zIndex: 10,
      pointerEvents: 'auto',
    };
  }
  return {
    transform: `translate(calc(-50% + ${offset < 0 ? '-145%' : '145%'}), 40px) scale(0.75) rotate(${
      offset < 0 ? -11 : 11
    }deg)`,
    opacity: 0,
    zIndex: 0,
    pointerEvents: 'none',
  };
}

export default function ReviewsCarousel({ section = null, reviews = [] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStartX = useRef(null);

  const count = reviews.length;
  const isEnabled = section ? section.enabled !== false : true;

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  if (!isEnabled || count === 0) {
    return null;
  }

  const subtitle = section?.subtitle || 'TESTIMONIALS';
  const title = section?.title || 'VOICES OF OUR CUSTOMERS';

  const handlePointerDown = (e) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (delta > 50) goPrev();
    else if (delta < -50) goNext();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  return (
    <section
      aria-labelledby="homepage-reviews-heading"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="w-full bg-[#F4F5F7] border-y border-gray-200/80 text-[#111827] py-20 sm:py-24 overflow-hidden select-none focus:outline-none"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading Block */}
        <div className="text-center mb-14 sm:mb-16">
          {subtitle && (
            <p className="text-[11px] sm:text-xs font-extrabold tracking-[0.26em] uppercase text-[#F51F2D]">
              {subtitle}
            </p>
          )}
          <h2
            id="homepage-reviews-heading"
            className="font-display-sans mt-3 text-3xl sm:text-5xl lg:text-[54px] font-black uppercase tracking-tight text-[#111827] leading-[1.05]"
          >
            {title}
          </h2>
        </div>

        {/* Fanned Stacked Card Deck */}
        <div
          className="relative mx-auto h-[370px] sm:h-[400px] w-full max-w-[1200px]"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            pointerStartX.current = null;
          }}
          role="region"
          aria-roledescription="carousel"
          aria-label="Customer testimonials"
        >
          {reviews.map((review, index) => {
            const offset = getCircularOffset(index, activeIndex, count);
            const isActive = offset === 0;
            const isVisible = Math.abs(offset) <= 2;
            const cardStyle = getCardStyle(offset);
            const initials = (review.author_name || 'C')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0].toUpperCase())
              .join('');

            return (
              <div
                key={review.id || index}
                style={{
                  ...cardStyle,
                  position: 'absolute',
                  top: 0,
                  left: '50%',
                  width: 'min(86vw, 310px)',
                  height: '355px',
                  transition:
                    'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease',
                }}
                aria-hidden={!isVisible}
                className="motion-reduce:transition-none"
              >
                {/* Thin border wrapper matching the chamfered silhouette */}
                <div
                  style={{ clipPath: CHAMFER_CLIP }}
                  onClick={() => {
                    if (!isActive && isVisible) setActiveIndex(index);
                  }}
                  role={!isActive && isVisible ? 'button' : undefined}
                  tabIndex={!isActive && isVisible ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (!isActive && isVisible && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setActiveIndex(index);
                    }
                  }}
                  className={`w-full h-full p-[1px] ${
                    isActive
                      ? 'bg-gray-200 shadow-[0_22px_55px_rgba(15,23,42,0.14)]'
                      : 'bg-slate-300/80 cursor-pointer hover:bg-slate-400/80'
                  }`}
                >
                  <article
                    style={{ clipPath: CHAMFER_CLIP }}
                    className={`w-full h-full p-7 sm:p-8 flex flex-col justify-between ${
                      isActive
                        ? 'bg-white text-[#0F1115]'
                        : 'bg-[#E9ECEF] text-slate-700'
                    }`}
                  >
                    {/* Avatar Top-Left */}
                    <div className="flex items-center justify-between">
                      <div
                        className={`w-12 h-12 rounded-md overflow-hidden flex items-center justify-center font-black text-sm shrink-0 ${
                          isActive
                            ? 'bg-[#17202A] text-white'
                            : 'bg-slate-300 text-slate-700'
                        }`}
                      >
                        {review.avatar_url ? (
                          <img
                            src={review.avatar_url}
                            alt={review.author_name || 'Customer'}
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                            draggable={false}
                          />
                        ) : (
                          <span>{initials}</span>
                        )}
                      </div>
                    </div>

                    {/* Quote Body */}
                    <blockquote
                      className={`text-[15px] sm:text-base font-bold leading-snug tracking-[-0.01em] line-clamp-6 ${
                        isActive ? 'text-[#0F1115]' : 'text-slate-700'
                      }`}
                    >
                      &ldquo;{review.quote}&rdquo;
                    </blockquote>

                    {/* Attribution Footer */}
                    <footer
                      className={`text-xs sm:text-[13px] italic truncate ${
                        isActive ? 'text-[#4B5563]' : 'text-slate-500'
                      }`}
                    >
                      - {review.author_name}
                      {review.author_role ? `, ${review.author_role}` : ''}
                    </footer>
                  </article>
                </div>
              </div>
            );
          })}
        </div>

        {/* Navigation Arrows */}
        {count > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous review"
              className="w-11 h-11 rounded-md border border-gray-300 bg-white hover:bg-[#17202A] hover:text-white hover:border-[#17202A] text-[#17202A] shadow-sm flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F51F2D]"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next review"
              className="w-11 h-11 rounded-md border border-gray-300 bg-white hover:bg-[#17202A] hover:text-white hover:border-[#17202A] text-[#17202A] shadow-sm flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F51F2D]"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
