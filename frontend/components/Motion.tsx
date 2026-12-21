"use client";

import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section";
  ariaLabel?: string;
};

/**
 * Soft scroll reveal for secondary homepage/evidence sections.
 * Content is visible by default (SSR/no-JS safe); only below-the-fold
 * sections are armed for the entrance, and reduced-motion users skip it.
 */
export function Reveal({ children, className = "", delay = 0, as = "section", ariaLabel }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [phase, setPhase] = useState<"idle" | "pending" | "visible">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setPhase("visible");
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      setPhase("visible");
      return;
    }
    setPhase("pending");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPhase("visible");
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const style = { "--reveal-delay": `${delay}ms` } as CSSProperties;
  const cls = `reveal ${phase === "pending" ? "reveal-pending" : ""} ${phase === "visible" ? "reveal-visible" : ""} ${className}`;
  if (as === "div") {
    return (
      <div ref={ref as React.RefObject<HTMLDivElement>} className={cls} style={style} aria-label={ariaLabel}>
        {children}
      </div>
    );
  }
  return (
    <section ref={ref as React.RefObject<HTMLElement>} className={cls} style={style} aria-label={ariaLabel}>
      {children}
    </section>
  );
}

export type HeroCard = {
  position: string;
  tone: string;
  label: string;
  sub: string;
  mono: boolean;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Knowledge-tree hero motion: gentle pointer parallax + limited-angle drag
 * rotation, slow idle drift on touch/mobile, fully disabled for
 * reduced-motion. Transform-only (compositor friendly); the high-resolution
 * tree asset, layout and card positions are unchanged.
 */
export function HeroTreeVisual({ src, cards }: { src: string; cards: readonly HeroCard[] }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragBaseX: 0,
    dragBaseY: 0,
    hovering: false,
    visible: true,
    raf: 0,
    lastInteraction: 0,
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;

    const state = stateRef.current;
    const coarse = window.matchMedia("(pointer: coarse)");
    let disposed = false;

    const io = new IntersectionObserver(
      (entries) => {
        state.visible = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    io.observe(root);

    const tick = (now: number) => {
      if (disposed) return;
      if (state.visible && !document.hidden) {
        const idleFor = now - state.lastInteraction;
        if (!state.dragging && !state.hovering && (coarse.matches || window.innerWidth < 1024 || idleFor > 5000)) {
          // Slow, small idle drift — most noticeable on mobile where there
          // is no hover. Amplitudes stay well inside the drag limits.
          state.targetY = Math.sin(now / 3200) * 4.5;
          state.targetX = Math.cos(now / 3900) * 2.6;
        }
        const ease = state.dragging ? 0.22 : 0.065;
        state.currentX += (state.targetX - state.currentX) * ease;
        state.currentY += (state.targetY - state.currentY) * ease;
        root.style.setProperty("--hero-rx", `${state.currentX.toFixed(3)}deg`);
        root.style.setProperty("--hero-ry", `${state.currentY.toFixed(3)}deg`);
        root.style.setProperty("--hero-mx", (state.currentY / 14).toFixed(4));
        root.style.setProperty("--hero-my", (-state.currentX / 10).toFixed(4));
      }
      state.raf = window.requestAnimationFrame(tick);
    };
    state.raf = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(state.raf);
      io.disconnect();
      root.style.removeProperty("--hero-rx");
      root.style.removeProperty("--hero-ry");
      root.style.removeProperty("--hero-mx");
      root.style.removeProperty("--hero-my");
    };
  }, []);

  const reducedMotion = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion()) return;
    const root = rootRef.current;
    const state = stateRef.current;
    if (!root) return;
    state.lastInteraction = performance.now();
    if (state.dragging) {
      const dx = event.clientX - state.dragStartX;
      const dy = event.clientY - state.dragStartY;
      state.targetY = clamp(state.dragBaseY + dx * 0.055, -14, 14);
      state.targetX = clamp(state.dragBaseX - dy * 0.045, -10, 10);
      return;
    }
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const rect = root.getBoundingClientRect();
    const nx = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    const ny = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    state.hovering = true;
    state.targetY = nx * 8;
    state.targetX = -ny * 6;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion() || event.button > 0) return;
    const state = stateRef.current;
    state.dragging = true;
    state.hovering = true;
    state.lastInteraction = performance.now();
    state.dragStartX = event.clientX;
    state.dragStartY = event.clientY;
    state.dragBaseX = state.targetX;
    state.dragBaseY = state.targetY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.currentTarget.dataset.dragging = "true";
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = stateRef.current;
    state.dragging = false;
    state.lastInteraction = performance.now();
    delete event.currentTarget.dataset.dragging;
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {}
  };

  const onPointerLeave = () => {
    const state = stateRef.current;
    state.hovering = false;
    state.lastInteraction = performance.now();
    if (!state.dragging) {
      state.targetX = 0;
      state.targetY = 0;
    }
  };

  return (
    <div
      ref={rootRef}
      data-hero-motion="true"
      className="hero-tree relative mx-auto mb-28 aspect-[1.04] w-full max-w-[470px] select-none overflow-visible sm:mb-0"
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={onPointerLeave}
    >
      <div className="hero-tree-stage absolute inset-0">
        <div
          className="hero-tree-glow pointer-events-none absolute inset-[8%] z-0 rounded-full bg-[radial-gradient(circle_at_50%_55%,rgba(46,80,180,.16),transparent_62%)]"
          aria-hidden
        />
        <svg
          viewBox="0 0 520 500"
          className="hero-tree-orbit pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
          aria-hidden
        >
          <defs>
            <linearGradient id="orbitRing" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8B7CF6" />
              <stop offset="55%" stopColor="#7C5CFF" />
              <stop offset="100%" stopColor="#7C5CFF" />
            </linearGradient>
          </defs>
          <ellipse cx="270" cy="250" rx="245" ry="150" fill="none" stroke="#6D5BF0" strokeWidth="1.6" opacity=".85" transform="rotate(-24 270 250)" />
          <circle cx="478" cy="205" r="5" fill="#B8AEFF" />
          <circle cx="62" cy="300" r="4.5" fill="#7C5CFF" />
          <circle cx="140" cy="92" r="3.5" fill="#2DD4A7" />
          <circle cx="420" cy="392" r="3.5" fill="#EABF62" />
        </svg>
        <div className="hero-tree-image pointer-events-none absolute inset-0 z-[2] flex items-center justify-center" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            width={1350}
            height={1832}
            alt=""
            draggable={false}
            className="block h-[74%] w-auto max-w-none mix-blend-screen [image-rendering:-webkit-optimize-contrast] [mask-image:radial-gradient(ellipse_68%_74%_at_50%_50%,black_42%,transparent_84%)]"
          />
        </div>
        {cards.map((card, index) => (
          <div
            key={card.label}
            className={`hero-tree-card absolute z-[3] hidden sm:block ${card.position} rounded-2xl border border-white/15 bg-[#111827]/85 px-3.5 py-2.5 shadow-[0_14px_34px_-14px_rgba(0,0,0,.8)] transition-[border-color] duration-200 ease-out hover:border-[#8B7CF6]/60`}
            style={{ "--card-depth": `${10 + index * 3}px` } as CSSProperties}
          >
            <p className={`text-[12.5px] font-bold uppercase tracking-widest ${card.tone} [-webkit-font-smoothing:antialiased]`}>{card.label}</p>
            <p className={`mt-0.5 text-sm font-semibold text-white [-webkit-font-smoothing:antialiased] ${card.mono ? "font-mono" : ""}`}>{card.sub}</p>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 -bottom-24 grid grid-cols-2 gap-2.5 sm:hidden">
        {cards.map((card) => (
          <div key={`m-${card.label}`} className="rounded-2xl border border-[#273247] bg-[#141B2B] px-3.5 py-3">
            <p className={`text-[12.5px] font-bold uppercase tracking-widest ${card.tone}`}>{card.label}</p>
            <p className={`mt-0.5 text-sm font-semibold text-white ${card.mono ? "font-mono" : ""}`}>{card.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
