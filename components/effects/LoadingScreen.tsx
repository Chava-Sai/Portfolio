"use client";

import { useEffect, useMemo, useState } from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";

/**
 * Four dots paint the initials, set in the site's own typeface.
 *
 * The mark is a real <text> node in Inter 600 with the accent gradient - the
 * same face and gradient as the navbar wordmark and the section headings -
 * not a letter drawn out of strokes. A round-capped stroke traced over a
 * letter skeleton reads as a marker drawing, which is the wrong register for
 * this site.
 *
 * What the dots do instead is reveal it. Each S is masked by a thick stroke
 * running along the glyph's own centreline; as that stroke grows the type
 * paints in behind it, and a dot rides the leading edge the whole way. The
 * skeleton is scaled to Inter's measured S (40.14 x 53.90 ink, ~9.5 stem) so
 * the reveal follows the letter rather than cutting across it.
 *
 * 2.17s to the zoom landing, then the page crossfades in behind it.
 */

type Pt = readonly [number, number];

/** Skeleton of an S, split at the spine: two cubics per half. */
const HALF_TOP: readonly Pt[] = [
  [14.65, -17.01],
  [14.65, -24.91],
  [-15.32, -24.91],
  [-15.32, -9.11],
  [-15.32, -2.43],
  [-6.66, -3.04],
  [0, 0],
];
const HALF_BOTTOM: readonly Pt[] = HALF_TOP.map(([x, y]) => [-x, -y] as Pt);
const HALVES = [HALF_TOP, HALF_BOTTOM];

/**
 * Ink centres of the two S's, measured off the rendered run. The text is
 * nudged left by the trailing letter-space so the ink - not the advance box -
 * is what sits centred.
 */
const S_X = [-21.96, 21.96];
const TEXT_DX = -1.42;
const BASELINE_Y = 26.14;

/** Theme-aware, so the mark stays legible when the site is in light mode. */
const DOT_VAR = [
  ["--grad-dot-1", "--grad-dot-2"],
  ["--grad-dot-3", "--grad-dot-4"],
];

const T_DRAW = 400;
const T_OUT = 1580;
const T_DONE = 2170;
const DRAW_MS = 900;

/** The camera goes straight through the middle of the mark, so the two S's
 *  part evenly around it instead of the whole thing sliding off to one side. */
const ZOOM_ORIGIN = "50% 50%";

const toPath = (p: readonly Pt[]) =>
  `M ${p[0][0]},${p[0][1]} C ${p[1][0]},${p[1][1]} ${p[2][0]},${p[2][1]} ${p[3][0]},${p[3][1]} ` +
  `C ${p[4][0]},${p[4][1]} ${p[5][0]},${p[5][1]} ${p[6][0]},${p[6][1]}`;

/**
 * Arc-length table for a half, so a dot can be placed at the same normalised
 * distance the mask's pathLength is using. Without this the dot drifts ahead
 * of or behind the frontier wherever the curve bends.
 */
function arcTable(p: readonly Pt[], steps = 240) {
  const at = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
    const u = 1 - t;
    return [
      u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0],
      u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1],
    ];
  };
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) pts.push(at(p[0], p[1], p[2], p[3], i / steps));
  for (let i = 1; i <= steps; i++) pts.push(at(p[3], p[4], p[5], p[6], i / steps));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }
  const total = cum[cum.length - 1];
  return { pts, cum, total };
}

function pointAt(tbl: ReturnType<typeof arcTable>, u: number): Pt {
  const target = Math.max(0, Math.min(1, u)) * tbl.total;
  let lo = 0;
  let hi = tbl.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tbl.cum[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  if (lo === 0) return tbl.pts[0];
  const span = tbl.cum[lo] - tbl.cum[lo - 1] || 1;
  const f = (target - tbl.cum[lo - 1]) / span;
  const a = tbl.pts[lo - 1];
  const b = tbl.pts[lo];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

type Phase = "dots" | "draw" | "out";

export function LoadingScreen() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<Phase>("dots");

  const tables = useMemo(() => HALVES.map((h) => arcTable(h)), []);
  const paths = useMemo(() => HALVES.map(toPath), []);

  // One clock per letter, so each dot sits exactly on its own frontier.
  const left = useMotionValue(0);
  const right = useMotionValue(0);
  const progress = useMemo(() => [left, right], [left, right]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDone(true);
      return;
    }
    const t1 = setTimeout(() => setPhase("draw"), T_DRAW);
    const t2 = setTimeout(() => setPhase("out"), T_OUT);
    const t3 = setTimeout(() => setDone(true), T_DONE);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  useEffect(() => {
    if (phase !== "draw") return;
    const runs = progress.map((mv, i) =>
      animate(mv, 1, {
        duration: DRAW_MS / 1000,
        delay: i * 0.1,
        ease: [0.65, 0, 0.35, 1],
      })
    );
    return () => runs.forEach((r) => r.stop());
  }, [phase, progress]);

  const drawing = phase !== "dots";

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          key="loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.32, ease: "easeInOut" } }}
          className="fixed inset-0 z-[200] flex items-center justify-center"
          aria-hidden="true"
        >
          {/* Opaque for the whole loader. It used to clear as the zoom
              started, which let the page appear underneath while the mark was
              still growing - the page has to arrive after the zoom, not
              during it. The reveal is the exit crossfade below. */}
          <div className="absolute inset-0 bg-background" />

          <motion.div
            className="relative"
            style={{ transformOrigin: ZOOM_ORIGIN }}
            animate={
              phase === "out"
                ? {
                    scale: 11,
                    opacity: 0,
                    filter: ["blur(0px)", "blur(0px)", "blur(0.35px)"],
                  }
                : { scale: 1, opacity: 1, filter: "blur(0px)" }
            }
            transition={{
              scale: { duration: 0.58, ease: [0.45, 0, 0.75, 0.2] },
              opacity: { duration: 0.28, delay: 0.3, ease: "easeIn" },
              // filter resolves in local space, before transform, so the
              // blur radius is multiplied by scale. Keep it at 0 while the
              // mark is still readable and let a whisper in at the end -
              // 0.35px here is ~4px on screen at 11x, which softens the
              // handoff without the type ever looking out of focus.
              filter: { duration: 0.58, times: [0, 0.68, 1], ease: "linear" },
            }}
          >
            <svg viewBox="-70 -40 140 80" width={140} height={80} fill="none">
              <defs>
                <linearGradient id="ss-grad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" style={{ stopColor: "var(--grad-accent-1)" }} />
                  <stop offset="50%" style={{ stopColor: "var(--grad-accent-2)" }} />
                  <stop offset="100%" style={{ stopColor: "var(--grad-accent-3)" }} />
                </linearGradient>

                {/* The reveal: a stroke wide enough to cover the stem, run
                    along each half of each letter's centreline. */}
                <mask
                  id="ss-reveal"
                  maskUnits="userSpaceOnUse"
                  x={-70}
                  y={-40}
                  width={140}
                  height={80}
                >
                  {S_X.map((dx, letter) =>
                    paths.map((d, half) => (
                      <motion.path
                        key={`${letter}-${half}`}
                        d={d}
                        transform={`translate(${dx} 0)`}
                        stroke="#fff"
                        strokeLinecap="round"
                        fill="none"
                        // A zero-length round-capped dash still paints a disc,
                        // so at pathLength 0 the mask would punch a chunk of
                        // type out at each terminal. Keep it shut until the
                        // draw starts.
                        initial={{ strokeWidth: 0 }}
                        animate={{ strokeWidth: drawing ? 17 : 0 }}
                        transition={{ duration: 0.16, delay: drawing ? letter * 0.1 : 0 }}
                        style={{ pathLength: progress[letter] }}
                      />
                    ))
                  )}
                </mask>
              </defs>

              <text
                x={TEXT_DX}
                y={BASELINE_Y}
                textAnchor="middle"
                mask="url(#ss-reveal)"
                fill="url(#ss-grad)"
                style={{
                  fontFamily: "var(--font-inter), ui-sans-serif, system-ui",
                  fontSize: 72,
                  fontWeight: 600,
                  letterSpacing: "-2.88px",
                }}
              >
                SS
              </text>

              {S_X.map((dx, letter) =>
                tables.map((tbl, half) => (
                  <Dot
                    key={`dot-${letter}-${half}`}
                    table={tbl}
                    dx={dx}
                    colour={`var(${DOT_VAR[letter][half]})`}
                    progress={progress[letter]}
                    drawing={drawing}
                    delay={(letter * 2 + half) * 0.07}
                    drawDelay={letter * 0.1}
                  />
                ))
              )}
            </svg>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Dot({
  table,
  dx,
  colour,
  progress,
  drawing,
  delay,
  drawDelay,
}: {
  table: ReturnType<typeof arcTable>;
  dx: number;
  colour: string;
  progress: ReturnType<typeof useMotionValue<number>>;
  drawing: boolean;
  delay: number;
  drawDelay: number;
}) {
  const x = useTransform(progress, (u) => pointAt(table, u)[0] + dx);
  const y = useTransform(progress, (u) => pointAt(table, u)[1]);

  return (
    <motion.g
      style={{
        x,
        y,
        filter: `drop-shadow(0 0 6px color-mix(in srgb, ${colour} 38%, transparent))`,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: drawing ? [1, 1, 0] : 1 }}
      transition={
        drawing
          ? { duration: DRAW_MS / 1000, delay: drawDelay, times: [0, 0.84, 1] }
          : { duration: 0.3, delay }
      }
    >
      <motion.circle
        r={4}
        fill={colour}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.g>
  );
}
