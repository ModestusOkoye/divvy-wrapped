"use client";
import { animate, useInView } from "motion/react";
import { useEffect, useRef } from "react";
export default function CountUp({ to, format, duration = 1.4, delay = 0.15, still = false }: { to: number; format: (n: number) => string; duration?: number; delay?: number; still?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  useEffect(() => {
    if (!ref.current) return;
    if (still) { ref.current.textContent = format(to); return; }
    if (!inView) return;
    const c = animate(0, to, { duration, delay, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { if (ref.current) ref.current.textContent = format(v); } });
    return () => c.stop();
  }, [inView, to, still]);
  return <span ref={ref}>{format(still ? to : 0)}</span>;
}
