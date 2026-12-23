import { useLayoutEffect, useState } from "react";

// ResizeObserver reports the content box without the editor's zoom transform.
// All entries share one frame. Cleanup also drops pending updates on unmount.
const listeners = new Map();
const pending = new Map();
let observer;
let frame = null;

function publish() {
    frame = null;
    for (const [node, size] of pending) listeners.get(node)?.(size);
    pending.clear();
}

function enqueue(entries) {
    for (const { target, contentRect } of entries) {
        if (listeners.has(target)) pending.set(target, { width: contentRect.width, height: contentRect.height });
    }
    if (pending.size && frame === null) frame = requestAnimationFrame(publish);
}

export default function useModuleSize(ref, enabled = true) {
    const [size, setSize] = useState({ width: 0, height: 0 });
    useLayoutEffect(() => {
        const node = ref.current;
        if (!enabled || !node) return;
        observer ??= new ResizeObserver(enqueue);
        listeners.set(node, next => setSize(prev =>
            prev.width === next.width && prev.height === next.height ? prev : next));
        observer.observe(node);
        return () => {
            observer.unobserve(node);
            listeners.delete(node);
            pending.delete(node);
            if (!listeners.size) {
                observer.disconnect();
                observer = undefined;
                if (frame !== null) cancelAnimationFrame(frame);
                frame = null;
            }
        };
    }, [ref, enabled]);
    return size;
}
