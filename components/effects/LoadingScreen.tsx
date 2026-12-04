"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Four bouncing dots that gather into the initials, then the whole mark zooms
 * through into the page.
 *
 * The initials are set in the site's own display face rather than spelled out
 * in dots: dots arranged into a letter shape read as a placeholder, not a
 * wordmark. The dots gather to where the letters will be and hand off to them.
 */

const DOT_X = [-33, -11, 11, 33];
const DOT_COLOR = ["#a5b4fc", "#c4b5fd", "#f0abfc", "#fcd34d"];

type Phase = "bounce" | "gather" | "out";

export function LoadingScreen() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<Phase>("bounce");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDone(true);
      return;
    }
    // Short on purpose: this sits between a visitor and the work.
    const t1 = setTimeout(() => setPhase("gather"), 880);
    const t2 = setTimeout(() => setPhase("out"), 1680);
    const t3 = setTimeout(() => setDone(true), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  const gathered = phase !== "bounce";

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
              as it rushes past the camera. */}
          <motion.div
            className="absolute inset-0 bg-background"
            animate={{ opacity: phase === "out" ? 0 : 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />

          <motion.div
            className="relative flex h-24 items-center justify-center"
            animate={
              phase === "out"
                ? { scale: 2.2, opacity: 0, filter: "blur(8px)" }
                : { scale: 1, opacity: 1, filter: "blur(0px)" }
            }
            transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
          >
            {/* The initials, revealed as the dots arrive. */}
            <motion.span
              className="text-gradient-accent select-none text-7xl font-semibold tracking-[-0.04em]"
              initial={{ opacity: 0, scale: 0.86 }}
              animate={
                gathered ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.86 }
              }
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
            >
              SS
            </motion.span>

            {DOT_X.map((x, i) => (
              <motion.span
                key={i}
                className="absolute left-1/2 top-1/2 block rounded-full"
                style={{
                  width: 11,
                  height: 11,
                  marginLeft: -5.5,
                  marginTop: -5.5,
                  background: DOT_COLOR[i],
                  boxShadow: `0 0 16px -2px ${DOT_COLOR[i]}`,
                  willChange: "transform, opacity",
                }}
                initial={{ x, y: 0, opacity: 1 }}
                animate={
                  phase === "bounce"
                    ? { x, y: [0, -17, 0], opacity: 1, scale: 1 }
                    : { x: 0, y: 0, opacity: 0, scale: 0.4 }
                }
                transition={
                  phase === "bounce"
                    ? {
                        y: {
                          duration: 0.6,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: i * 0.1,
                        },
                      }
                    : {
                        duration: 0.38,
                        ease: [0.4, 0, 0.2, 1],
                        delay: (3 - i) * 0.03,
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
