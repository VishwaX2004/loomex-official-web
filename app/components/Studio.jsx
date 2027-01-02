"use client";
import { useReducedMotion } from "./useReducedMotion";
import {
  AnimatePresence,
  motion,
  useSpring,
} from "motion/react";
import { useState } from "react";
import { productImage, responsiveSet } from "../productImages.js";
import styles from "./Studio.module.css";

export default function Studio({ title, index, direction, step }) {
  const reduced = useReducedMotion();
  const config = { stiffness: 120, damping: 19 };
  const x = useSpring(0, config),
    y = useSpring(0, config);
  function settle() {
    x.set(0);
    y.set(0);
  }
  function follow(e) {
    if (reduced || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    x.set((0.5 - (e.clientY - box.top) / box.height) * 12);
    y.set(((e.clientX - box.left) / box.width - 0.5) * 18);
  }
  return (
    <motion.div
      className={styles.stage}
      style={step ? undefined : { cursor: "default", touchAction: "auto" }}
      onPointerMove={follow}
      onPointerLeave={settle}
      onPointerCancel={settle}
      onPanEnd={
        step
          ? (_, info) => {
              const { x, y } = info.offset;
              if (Math.abs(x) > 42 && Math.abs(x) > Math.abs(y) * 1.35)
                step(x < 0 ? 1 : -1);
            }
          : undefined
      }
    >
      <div className={styles.halo} aria-hidden="true" />
      <div className={styles.floor} aria-hidden="true" />
      <motion.div
        className={styles.rig}
        style={reduced ? {} : { rotateX: x, rotateY: y }}
      >
        <div className={styles.orbit} aria-hidden="true" />
        <div className={styles.entry}>
          <div className={styles.frame}>
            <div className={styles.edge} />
            <div className={styles.face}>
              <AnimatePresence initial={false} custom={direction}>
                <motion.div
                  key={title}
                  className={styles.print}
                  custom={direction}
                  variants={{
                    incoming: (d) => ({
                      x: d * 38 + "%",
                      rotateY: d * 24,
                      scale: 0.88,
                      opacity: 0,
                    }),
                    centered: { x: "0%", rotateY: 0, scale: 1, opacity: 1 },
                    outgoing: (d) => ({
                      x: -d * 38 + "%",
                      rotateY: -d * 24,
                      scale: 0.88,
                      opacity: 0,
                    }),
                  }}
                  initial={reduced ? false : "incoming"}
                  animate="centered"
                  exit={reduced ? "centered" : "outgoing"}
                  transition={{
                    duration: reduced ? 0 : 0.88,
                    ease: [0.42, 0, 0.18, 1],
                  }}
                >
                  <Print title={title} />
                </motion.div>
              </AnimatePresence>
              <div className={styles.code} aria-hidden="true">
                <span>LOOMEX &nbsp; / &nbsp; GRAPHIC SERIES</span>
                <b /> LX — 0{index + 1}
              </div>
            </div>
            <div className={styles.tag} aria-hidden="true">
              <img src="/brand.webp" alt="" draggable="false" />
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
function Print({ title }) {
  const [bad, fail] = useState(false);
  const local = title === "After Dusk";
  const src = local ? "/after-dusk-1536.webp" : productImage(title);
  return bad ? (
    <span>{title} · Image unavailable</span>
  ) : (
    <img
      src={src}
      srcSet={local ? "/after-dusk-768.webp 768w, /after-dusk-1536.webp 1536w" : responsiveSet(src)}
      loading="eager"
      className="heroArtwork"
      sizes="(max-width:900px) 85vw, 49vw"
      fetchPriority="high"
      alt={title + " tee, front and back"}
      draggable="false"
      onError={() => fail(true)}
    />
  );
}
