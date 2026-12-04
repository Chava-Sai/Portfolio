"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Four bouncing dots that fly apart into the two S's of Srinivasa Sai, then
 * zoom through into the page.
 *
 * The dots are not four: there are twenty-two, stacked into four clusters so
 * the opening reads as the familiar four-dot loader. When they scatter, every
 * dot already has a letterform position waiting for it, which is why the S's
 * assemble instead of being drawn.
 */

/**
 * One S, traced top-right to bottom-left, in a box of x[-1,1] y[-2,2].
 * Written out rather than derived from arcs: two circular arcs joined at the
 * waist draw a figure 8, not an S — the bowls of the letter are shallower
 * than half circles and the spine between them is a diagonal, not a join.
 */
const S_UNIT: ReadonlyArray<readonly [number, number]> = [
  [0.86, 1.42],
  [0.44, 1.92],
  [-0.22, 1.97],
  [-0.8, 1.54],
  [-0.84, 0.92],
  [-0.26, 0.42],
  [0.28, -0.06],
  [0.84, -0.56],
  [0.8, -1.26],
  [0.24, -1.86],
  [-0.46, -1.95],
  [-0.88, -1.48],
];

const R = 23; // half the letter's width; it ends up 4R tall
const S_OFFSETS = [-30, 30]; // the two S's, left and right of centre
const CLUSTER_X = [-33, -11, 11, 33]; // where the four bouncing dots sit
const CLUSTER_COLOR = ["#8b5cf6", "#6366f1", "#22d3ee", "#e2e8f0"];

type Dot = {
  cx: number;
  tx: number;
  ty: number;
  color: string;
  bounceDelay: number;
  formDelay: number;
};

const DOTS: Dot[] = S_OFFSETS.flatMap((off, sIdx) =>
  S_UNIT.map(([ux, uy], i): Dot => {
    const cluster = (sIdx * S_UNIT.length + i) % 4;
    return {
      cx: CLUSTER_X[cluster],
      tx: off + ux * R,
      ty: -uy * R, // screen y runs the other way to the maths
      color: CLUSTER_COLOR[cluster],
      bounceDelay: cluster * 0.11,
      // the letter draws itself from the top hook down
      formDelay: (i / S_UNIT.length) * 0.22 + sIdx * 0.06,
    };
  })
);

type Phase = "bounce" | "form" | "out";

export function LoadingScreen() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<Phase>("bounce");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDone(true);
      return;
    }
    // Kept deliberately short — this sits between a visitor and the content.
    const t1 = setTimeout(() => setPhase("form"), 950);
    const t2 = setTimeout(() => setPhase("out"), 1800);
    const t3 = setTimeout(() => setDone(true), 2350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          key="loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: "easeInOut" } }}
          className="fixed inset-0 z-[200] flex items-center justify-center"
          aria-hidden="true"
        >
          {/* The backdrop clears before the dots do, so the page is already
              there behind them as they rush past the camera. */}
          <motion.div
            className="absolute inset-0 bg-background"
            animate={{ opacity: phase === "out" ? 0 : 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />

          <motion.div
            className="relative"
            animate={
              phase === "out"
                ? { scale: 1.9, opacity: 0, filter: "blur(7px)" }
                : { scale: 1, opacity: 1, filter: "blur(0px)" }
            }
            transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
          >
            {DOTS.map((d, i) => (
              <motion.span
                key={i}
                className="absolute left-0 top-0 block rounded-full"
                style={{
                  width: 10,
                  height: 10,
                  marginLeft: -5,
                  marginTop: -5,
                  background: d.color,
                  boxShadow: `0 0 14px -2px ${d.color}`,
                  willChange: "transform",
                }}
                initial={{ x: d.cx, y: 0 }}
                animate={
                  phase === "bounce" ? { x: d.cx, y: [0, -16, 0] } : { x: d.tx, y: d.ty }
                }
                transition={
                  phase === "bounce"
                    ? {
                        y: {
                          duration: 0.64,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: d.bounceDelay,
                        },
                        x: { duration: 0.2 },
                      }
                    : {
                        type: "spring",
                        stiffness: 240,
                        damping: 19,
                        delay: d.formDelay,
                      }
                }
              />
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
