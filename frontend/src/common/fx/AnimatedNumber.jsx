import { useEffect, useRef, useState } from "react";

/** Lightweight numeric transition. Discrete readouts can opt out of interpolation. */
export default function AnimatedNumber({ value, format = String, duration = 200, discrete = false }) {
    const [shown, setShown] = useState(value);
    const current = useRef(value);
    useEffect(() => {
        const media = window.matchMedia("(prefers-reduced-motion: reduce)");
        let frame;
        const finish = () => {
            cancelAnimationFrame(frame);
            current.current = value;
            setShown(value);
        };
        if (discrete || media.matches || duration <= 0 || !Number.isFinite(value)) {
            finish();
            return;
        }
        const from = current.current;
        const start = performance.now();
        const tick = (now) => {
            const progress = Math.min(1, (now - start) / duration);
            current.current = from + (value - from) * (1 - (1 - progress) ** 3);
            setShown(current.current);
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        media.addEventListener("change", finish);
        return () => {
            cancelAnimationFrame(frame);
            media.removeEventListener("change", finish);
        };
    }, [value, duration, discrete]);
    return <span style={{ fontVariantNumeric: "tabular-nums" }}>{format(discrete ? value : shown)}</span>;
}
