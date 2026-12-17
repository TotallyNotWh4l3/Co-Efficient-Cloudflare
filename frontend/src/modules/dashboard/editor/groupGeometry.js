import { CANVAS } from './geometry.js';
import { validRect } from './moduleGeometry.js';
export function translateGroup(modules, ids, dx, dy, canvas = CANVAS) {
    const next = modules.map(m => ids.includes(m.id) ? {...m, rect:{...m.rect,x:m.rect.x+dx,y:m.rect.y+dy}} : m);
    return next.filter(m=>ids.includes(m.id)).every(m=>validRect(m.rect,next,m.id,canvas)) ? next : null;
}
export function duplicateGroup(modules, source, grid, canvas = CANVAS) {
    if (!source.length) return null;
    const x = Math.min(...source.map(m=>m.rect.x)), y = Math.min(...source.map(m=>m.rect.y));
    const w = Math.max(...source.map(m=>m.rect.x+m.rect.width))-x, h = Math.max(...source.map(m=>m.rect.y+m.rect.height))-y;
    const copies = source.map(m=>({...structuredClone(m),id:crypto.randomUUID()}));
    for(let top=0;top+h<=canvas.height;top+=grid) for(let left=0;left+w<=canvas.width;left+=grid) {
        const placed=copies.map(m=>({...m,rect:{...m.rect,x:m.rect.x+left-x,y:m.rect.y+top-y}}));
        const next=[...modules,...placed];
        if(placed.every(m=>validRect(m.rect,next,m.id,canvas))) return {modules:next,ids:placed.map(m=>m.id)};
    }
    return null;
}
export function intersects(a,b) { return a.x<b.x+b.width && a.x+a.width>b.x && a.y<b.y+b.height && a.y+a.height>b.y; }
