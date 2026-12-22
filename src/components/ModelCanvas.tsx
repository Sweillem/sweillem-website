"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { createStage, type OrbitOptions, type Stage } from "@/lib/three-stage";

/** One zoom step: the camera moves to this share of its distance. */
const ZOOM_IN = 0.75;

/**
 * A canvas holding a 3D product model the visitor can turn: drag (a sideways
 * swipe on a phone, so the page still scrolls), or focus it and use the arrow
 * keys. With a `zoomRange` in `orbit` it also gets zoom buttons, and the + and -
 * keys; the scroll wheel is left to the page. three.js loads only when the canvas comes near the screen. If WebGL is
 * not available, `onFail` lets the caller show its flat drawing instead.
 */
export function ModelCanvas({
  label,
  orbit,
  onReady,
  onFail,
  className = "",
}: {
  /** Accessible description of what the model shows. */
  label: string;
  orbit: OrbitOptions;
  onReady: (stage: Stage | null) => void;
  onFail: () => void;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const reduce = useReducedMotion() ?? false;
  const [touched, setTouched] = useState(false);
  // The props are read once, when the stage is made.
  const init = useRef({ orbit, onReady, onFail, reduce });

  useEffect(() => {
    const el = canvas.current!;
    const { orbit, onReady, onFail, reduce } = init.current;
    let cancelled = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        import("three")
          .then((THREE) => {
            if (cancelled) return;
            stage.current = createStage(THREE, el, orbit, reduce);
            onReady(stage.current);
          })
          .catch(() => !cancelled && onFail());
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      if (stage.current) {
        onReady(null);
        stage.current.dispose();
        stage.current = null;
      }
    };
  }, []);

  useEffect(() => stage.current?.setReducedMotion(reduce), [reduce]);

  const step = Math.PI / 12;
  const zoomable = !!orbit.zoomRange;
  const zoom = (factor: number) => stage.current?.zoom(factor);
  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${label} Drag or use the arrow keys to turn it.${zoomable ? " Press plus or minus to zoom." : ""}`}
        tabIndex={0}
        data-swipe-ignore=""
        onPointerDown={() => setTouched(true)}
        onKeyDown={(e) => {
          const z = { "+": ZOOM_IN, "=": ZOOM_IN, "-": 1 / ZOOM_IN }[e.key];
          if (zoomable && z && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            zoom(z);
            return;
          }
          const d = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, -step / 2], ArrowDown: [0, step / 2] }[e.key];
          if (!d) return;
          e.preventDefault();
          setTouched(true);
          stage.current?.nudge(d[0], d[1]);
        }}
        className="block h-full w-full cursor-grab touch-pan-y outline-none select-none active:cursor-grabbing focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-maroon"
      />
      {zoomable && (
        <div role="group" aria-label="Zoom" className="absolute right-3 bottom-3 z-10 flex overflow-hidden rounded-full border border-line bg-surface/90 backdrop-blur-sm sm:right-4 sm:bottom-4">
          {(
            [
              ["Zoom out", 1 / ZOOM_IN, "M5 12h14"],
              ["Zoom in", ZOOM_IN, "M5 12h14M12 5v14"],
            ] as const
          ).map(([name, factor, d]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              onClick={() => zoom(factor)}
              className="grid size-11 place-items-center text-ink transition-colors duration-200 ease-glaze hover:text-maroon focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-maroon"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d={d} />
              </svg>
            </button>
          ))}
        </div>
      )}
      <p
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-surface/85 px-3 py-1 text-xs font-semibold text-muted shadow-card backdrop-blur-sm transition-opacity duration-500 ${touched ? "opacity-0" : "opacity-100"}`}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 4 0 0 0 16 2.5" />
          <path d="m16 12 3 2.5-3.5 1.5" />
          <path d="M21 12a9 4 0 0 0-16-2.5" />
        </svg>
        Drag to turn
      </p>
    </div>
  );
}
