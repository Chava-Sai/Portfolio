"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import type { MotionValue } from "framer-motion";

/**
 * A sheet of glass over the top of a section that fractures as it scrolls past.
 *
 * Deliberately a fracture and not a shatter: ten large panes rather than a
 * particle field, driven by transform and opacity only. No canvas, no physics,
 * and no backdrop-filter — ten blurred layers would be the whole cost of the
 * effect. It is scroll-*linked* rather than scroll-*triggered*, so scrolling
 * back up reassembles the glass and the reader stays in control.
 *
 * Purely decorative: aria-hidden, pointer-events-none and translucent, so it
 * never hides or blocks what is underneath even if the script never runs.
 */

// The point the fracture radiates from, and the rim points the cracks run to,
// in percentages of the overlay. Hand-placed rather than random so the pattern
// reads as deliberate — an off-centre impact looks more like struck glass than
// a centred starburst does.
const IMPACT = { x: 44, y: 33 };
const RIM: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [31, 0],
  [63, 0],
  [100, 0],
  [100, 34],
  [100, 100],
  [61, 100],
  [23, 100],
  [0, 100],
  [0, 48],
];

type Shard = {
  clip: string;
  ux: number;
  uy: number;
  spin: number;
  delay: number;
  tint: number;
};

// Each shard is the triangle between the impact point and one rim segment. It
// leaves along its own centroid's direction, so the pieces open outwards the
// way struck glass does instead of drifting as a block.
const SHARDS: Shard[] = RIM.map((p, i) => {
  const q = RIM[(i + 1) % RIM.length];
  const cx = (IMPACT.x + p[0] + q[0]) / 3;
  const cy = (IMPACT.y + p[1] + q[1]) / 3;
  const dx = cx - IMPACT.x;
  const dy = cy - IMPACT.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    clip: `polygon(${IMPACT.x}% ${IMPACT.y}%, ${p[0]}% ${p[1]}%, ${q[0]}% ${q[1]}%)`,
    ux: dx / len,
    uy: dy / len,
    spin: (i % 2 === 0 ? 1 : -1) * (6 + ((i * 5) % 11)),
    delay: ((i * 3) % 7) / 40,
    tint: 0.05 + ((i * 7) % 5) * 0.022,
  };
});

export function GlassFracture({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const progress = useMotionValue(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Desktop only, and never against a reduced-motion preference.
    const check = () => setEnabled(window.innerWidth >= 1024 && !reduced);
    check();

    // Read the host's live rect every scroll rather than caching offsets:
    // a cached measurement is what repeatedly broke the projects rail.
    const read = () => {
      const el = hostRef.current;
      if (!el) return;
      const vh = window.innerHeight || 1;
      const { top } = el.getBoundingClientRect();
      // Intact while the sheet sits low on screen; gone by the time it has
      // risen through the upper third, so the glass never competes with the
      // project cards for attention.
      const p = (vh * 0.95 - top) / (vh * 0.78);
      progress.set(Math.min(1, Math.max(0, p)));
    };
    read();

    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
      window.removeEventListener("resize", check);
    };
  }, [progress, reduced]);

  // Cracks light up first, then fade as the pieces they outline leave.
  const crackOpacity = useTransform(progress, [0, 0.16, 0.42, 0.62], [0, 1, 0.9, 0]);

  return (
    <div
      ref={hostRef}
      aria-hidden
      className={[
        // Covers the top of the section outright. Confined to the empty gap at
        // the join it had nothing to be glass *on*, and read as a few stray
        // lines rather than a surface — so it now lies over the content, as
        // glass does. Type stays legible because the panes are translucent and
        // the sheet is gone before anything is being read.
        "pointer-events-none absolute inset-x-0 top-0 z-[2] h-[88vh] select-none overflow-hidden",
        "[mask-image:linear-gradient(180deg,black_0%,black_62%,transparent_100%)]",
        className ?? "",
      ].join(" ")}
    >
      {enabled && (
        <>
          {SHARDS.map((s, i) => (
            <Pane key={i} shard={s} progress={progress} />
          ))}

          <motion.svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ opacity: crackOpacity }}
          >
            <defs>
              <linearGradient id="gf-crack" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a5b4fc" stopOpacity="0.85" />
                <stop offset="55%" stopColor="#e9d5ff" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#67e8f9" stopOpacity="0.8" />
              </linearGradient>
            </defs>
            <g
              stroke="url(#gf-crack)"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
              fill="none"
              opacity="0.3"
            >
              {RIM.map(([x, y], i) => (
                <line key={`glow-${i}`} x1={IMPACT.x} y1={IMPACT.y} x2={x} y2={y} />
              ))}
            </g>
            <g
              stroke="url(#gf-crack)"
              strokeWidth="0.5"
              vectorEffect="non-scaling-stroke"
              fill="none"
            >
              {RIM.map(([x, y], i) => (
                <line key={i} x1={IMPACT.x} y1={IMPACT.y} x2={x} y2={y} />
              ))}
            </g>
            <circle cx={IMPACT.x} cy={IMPACT.y} r="1.5" fill="#e9d5ff" opacity="0.5" />
            <circle cx={IMPACT.x} cy={IMPACT.y} r="0.6" fill="#ffffff" opacity="0.95" />
          </motion.svg>
        </>
      )}
    </div>
  );
}

function Pane({ shard, progress }: { shard: Shard; progress: MotionValue<number> }) {
  // Each pane starts leaving at its own moment, so the sheet comes apart
  // rather than sliding away in one piece.
  const t = useTransform(progress, [0.3 + shard.delay, 1], [0, 1], { clamp: true });
  const x = useTransform(t, (v) => `${shard.ux * v * 46}%`);
  const y = useTransform(t, (v) => `${shard.uy * v * 38}%`);
  const rotate = useTransform(t, [0, 1], [0, shard.spin]);
  const opacity = useTransform(t, [0, 0.12, 1], [1, 0.92, 0]);

  return (
    <motion.div
      className="absolute inset-0"
      style={{
        clipPath: shard.clip,
        x,
        y,
        rotate,
        opacity,
        willChange: "transform, opacity",
        // Two bright corners with a near-clear middle: the specular highlight
        // is what makes a flat fill read as a sheet of glass.
        background: `linear-gradient(135deg, rgba(255,255,255,${(shard.tint + 0.055).toFixed(3)}) 0%, rgba(255,255,255,0.012) 48%, rgba(255,255,255,${shard.tint.toFixed(3)}) 100%)`,
        boxShadow: `inset 0 0 36px -14px rgba(255,255,255,0.18)`,
      }}
    />
  );
}
