import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import "./DepthCarousel.css";

export default function DepthCarousel({
  items = [],
  cardWidth = 340,
  cardHeight = 420,
  depth = 220,
  spread = 105,
  tilt = 28,
  tiltDirection = "right",
  perspective = 1100,
  visibleCards = 4,
  falloff = 0.22,
  blur = 6,
  autoplay = false,
  loop = false,
  showControls = true,
  showIndicators = false,
}) {
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const cardsRef = useRef([]);
  const [index, setIndex] = useState(0);
  const count = items.length;

  const norm = (i) => ((i % count) + count) % count;

  const layout = (idx, animate = true) => {
    const cards = cardsRef.current.filter(Boolean);
    if (!cards.length) return;
    cards.forEach((card, i) => {
      const offset = norm(i - idx + Math.floor(count / 2)) - Math.floor(count / 2);
      const abs = Math.abs(offset);
      const visible = abs <= visibleCards;
      const dir = tiltDirection === "right" ? 1 : -1;
      const tx = offset * spread;
      const tz = -abs * depth;
      const ry = offset * tilt * dir;
      const opacity = visible ? Math.max(0.15, 1 - abs * falloff) : 0;
      const blurAmt = visible ? abs * blur * 0.5 : blur;
      const z = visibleCards - abs;
      const props = {
        x: tx,
        z: tz,
        rotationY: ry,
        opacity,
        filter: `blur(${blurAmt}px)`,
        zIndex: Math.round(z * 10),
        pointerEvents: abs === 0 ? "auto" : "none",
      };
      if (animate) {
        gsap.to(card, { ...props, duration: 0.7, ease: "power3.out" });
      } else {
        gsap.set(card, props);
      }
    });
  };

  useEffect(() => {
    layout(index, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    layout(index, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const go = (dir) => {
    setIndex((i) => {
      let n = i + dir;
      if (loop) n = norm(n);
      else n = Math.max(0, Math.min(count - 1, n));
      return n;
    });
  };

  useEffect(() => {
    if (!autoplay || count <= 1) return;
    const id = setInterval(() => go(1), 3500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, count]);

  const handleKey = (e) => {
    if (e.key === "ArrowLeft") go(-1);
    if (e.key === "ArrowRight") go(1);
  };

  return (
    <div
      ref={rootRef}
      className="depth-carousel"
      style={{ perspective }}
      tabIndex={0}
      onKeyDown={handleKey}
    >
      <div ref={trackRef} className="depth-carousel__track">
        {items.map((item, i) => {
          const src = typeof item === "string" ? item : item?.src || item?.image;
          const alt = typeof item === "string" ? `Slide ${i + 1}` : item?.alt || `Slide ${i + 1}`;
          return (
            <div
              key={i}
              className="depth-carousel__card"
              ref={(el) => (cardsRef.current[i] = el)}
              style={{ width: cardWidth, height: cardHeight }}
            >
              <img className="depth-carousel__img" src={src} alt={alt} draggable="false" />
            </div>
          );
        })}
      </div>

      {showControls && count > 1 && (
        <>
          <button
            type="button"
            className="depth-carousel__arrow depth-carousel__arrow--prev"
            onClick={() => go(-1)}
            aria-label="Previous"
          >
            ‹
          </button>
          <button
            type="button"
            className="depth-carousel__arrow depth-carousel__arrow--next"
            onClick={() => go(1)}
            aria-label="Next"
          >
            ›
          </button>
        </>
      )}

      {showIndicators && count > 1 && (
        <div className="depth-carousel__indicators">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              className={`depth-carousel__dot ${i === index ? "is-active" : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}