// Map shared logical boundaries to a padded area expanded by one gap.
// Removing that gap from each span leaves the outer edges at exactly padding.
function mapping(total,gap,padding) {
    const inset = Math.min(Math.max(0,padding), Math.max(0,(total - 1) / 2));
    const usable = total - 2 * inset;
    const scale = (usable + gap) / Math.max(1,total);
    return {inset,usable,scale};
}

export function gridStyle(grid,canvas,{gap = 0,padding = 0}) {
    const x = mapping(canvas.width,gap,padding);
    const y = mapping(canvas.height,gap,padding);
    return {
        backgroundSize: `${grid * x.scale}px ${grid * y.scale}px`,
        backgroundPosition: `${x.inset}px ${y.inset}px`,
    };
}

export function logicalDelta(dx,dy,canvas,{gap = 0,padding = 0}) {
    return {dx: dx / mapping(canvas.width,gap,padding).scale,
            dy: dy / mapping(canvas.height,gap,padding).scale};
}

function axis(start,length,total,gap,padding) {
    const {inset,usable,scale} = mapping(total,gap,padding);
    const size = Math.min(usable,Math.max(1,length * scale - gap));
    const origin = start * scale;
    // A large gap can exhaust a tiny cell. Keep its last pixel inside the canvas.
    return [inset + Math.max(0,Math.min(origin,usable - size)),size];
}

export function renderRect(rect, canvas, gap = 0, padding = 0) {
    const [x,width] = axis(rect.x,rect.width,canvas.width,Math.max(0,gap),padding);
    const [y,height] = axis(rect.y,rect.height,canvas.height,Math.max(0,gap),padding);
    return {x,y,width,height};
}
