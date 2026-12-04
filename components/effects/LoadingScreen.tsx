"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Four dots draw the initials, then the camera falls through one of them.
 *
 * Each S is split into two halves that meet at the spine, and each half is a
 * round-capped stroke animated from zero length. A zero-length round-capped
 * dash renders as a dot, so every stroke *starts* as one of the four dots and
 * stretches along the letterform as it sweeps - the same stroke-dasharray
 * trick Google's own logo animation is built on. Two dots make the left S,
 * two make the right, and they rotate toward the centre until the letters
 * close up.
 *
 * Paced deliberately rather than quickly: the draw is the content here, not a
 * wait to be got through. 2.0s end to end.
 */

/** Centreline of an S, split at the spine. B is A rotated 180 degrees. */
const HALF_TOP = "M 22,-28 C 22,-41 -23,-41 -23,-15 C -23,-4 -10,-5 0,0";
const HALF_BOTTOM = "M -22,28 C -22,41 23,41 23,15 C 23,4 10,5 0,0";

/** Ordered so the entrance staggers across both letters, not down one. */
const STROKES = [
  { dx: -32, d: HALF_TOP, color: "#818cf8", letter: 0 },
  { dx: 32, d: HALF_TOP, color: "#f0abfc", letter: 1 },
  { dx: -32, d: HALF_BOTTOM, color: "#c084fc", letter: 0 },
  { dx: 32, d: HALF_BOTTOM, color: "#fcd34d", letter: 1 },
];

const T_DRAW = 360;
const T_OUT = 1460;
const T_DONE = 2010;

/** Centre of the right S inside the viewBox: where the camera goes. */
const ZOOM_ORIGIN = "75.8% 50%";

type Phase = "dots" | "draw" | "out";

export function LoadingScreen() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<Phase>("dots");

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

  const drawn = phase !== "dots";

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          key="loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3, ease: "easeInOut" } }}
          className="fixed inset-0 z-[200] flex items-center justify-center"
          aria-hidden="true"
        >
          {/* The backdrop clears first, so the page is already behind the mark
              as the camera falls through it. */}
          <motion.div
            className="absolute inset-0 bg-background"
            animate={{ opacity: phase === "out" ? 0 : 1 }}
            transition={{ duration: 0.42, ease: "easeOut" }}
          />

          <motion.div
            className="relative"
            style={{ transformOrigin: ZOOM_ORIGIN }}
            animate={
              phase === "out"
                ? { scale: 11, opacity: 0, filter: "blur(1.2px)" }
                : { scale: 1, opacity: 1, filter: "blur(0px)" }
            }
            transition={{
              scale: { duration: 0.68, ease: [0.45, 0, 0.75, 0.2] },
              opacity: { duration: 0.34, delay: 0.3, ease: "easeIn" },
              filter: { duration: 0.6 },
            }}
          >
            <svg
              viewBox="-62 -44 124 88"
              width={150}
              height={107}
              fill="none"
              className="overflow-visible"
            >
              {STROKES.map((s, i) => (
                <motion.path
                  key={i}
                  d={s.d}
                  transform={`translate(${s.dx} 0)`}
                  stroke={s.color}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, strokeWidth: 0, opacity: 0 }}
                  animate={{
                    pathLength: drawn ? 1 : 0,
                    strokeWidth: 10,
                    opacity: 1,
                  }}
                  transition={{
                    opacity: { duration: 0.28, delay: i * 0.06 },
                    strokeWidth: {
                      duration: 0.34,
                      delay: i * 0.06,
                      ease: [0.34, 1.3, 0.64, 1],
                    },
                    // The sweep itself: eased at both ends so each dot leaves
                    // the terminal gently and settles into the spine.
                    pathLength: {
                      duration: 0.9,
                      delay: s.letter * 0.1,
                      ease: [0.65, 0, 0.35, 1],
                    },
                  }}
                  style={{ filter: `drop-shadow(0 0 8px ${s.color}45)` }}
                />
              ))}
            </svg>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
