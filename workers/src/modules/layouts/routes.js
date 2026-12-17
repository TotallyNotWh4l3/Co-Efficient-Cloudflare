import { normalizeLayout } from './geometry.js';
import { Hono } from 'hono';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRole } from '../../middleware/requireRole.js';
import { atLeast } from '../../lib/permissions.js';

const layouts = new Hono();
layouts.use(authenticate);
layouts.use(requireRole('user'));
const deviceValid = d => ['desktop','phone'].includes(d);
const nameValid = n => typeof n === 'string' && n.trim().length > 0 && n.length <= 100;
const visible = (r,u,a) => r && (r.scope === 'preset' || (r.scope === 'private' && r.owner_id === u.id) || (r.scope === 'network' && r.network_id === a.networkId));
const editable = (r,u,a) => visible(r,u,a) && (r.scope === 'private' || (r.scope === 'network' && atLeast(a.role,'manager')));
const client = (r,u,a) => ({id:r.id,name:r.name,scope:r.scope,device:r.device,ownerId:r.owner_id,networkId:r.network_id,version:r.version,data:normalizeLayout(JSON.parse(r.data),r.device),editable:editable(r,u,a)});
const load = (db,id) => db.prepare('SELECT * FROM layout_resources WHERE id = ?').bind(id).first();
const validData = d => {
    if (!d || d.schemaVersion !== 2 || !Array.isArray(d.modules) || d.modules.length > 40 || JSON.stringify(d).length > 90000) return false;
    const {width,height} = d.canvas ?? {};
    if (![width,height].every(v=>Number.isInteger(v)&&v>=8&&v<=16384)) return false;
    const ids = new Set(); const rects=[];
    for (const m of d.modules) {
        if (!m || typeof m.id !== 'string' || !m.id || ids.has(m.id) || typeof m.type !== 'string' || !m.type || !m.settings || typeof m.settings !== 'object' || Array.isArray(m.settings) || JSON.stringify(m.settings).length > 8192) return false;
        const r=m.rect; if (!r || ![r.x,r.y,r.width,r.height].every(Number.isInteger) || r.x<0 || r.y<0 || r.width<8 || r.height<8 || r.x+r.width>width || r.y+r.height>height) return false;
        if (rects.some(s=>r.x<s.x+s.width && s.x<r.x+r.width && r.y<s.y+s.height && s.y<r.y+r.height)) return false;
        ids.add(m.id); rects.push(r);
    }
    return true;
};
layouts.get('/',async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),device=c.req.query('device')??'desktop';
    if (!deviceValid(device)) return c.json({message:'Invalid device.'},400);
    const {results}=await db.prepare("SELECT * FROM layout_resources WHERE device=? AND (scope='preset' OR (scope='private' AND owner_id=?) OR (scope='network' AND network_id=?)) ORDER BY scope,name,id").bind(device,u.id,a.networkId).all();
    const pref=await db.prepare('SELECT layout_id FROM user_layout_preferences WHERE user_id=? AND device=?').bind(u.id,device).first();
    const active=results.find(r=>r.id===pref?.layout_id)??results.find(r=>r.id===`default-${device}`)??null;
    return c.json({layouts:results.map(r=>client(r,u,a)),preferredId:pref?.layout_id??null,activeId:active?.id??null});
});
layouts.post('/',async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),b=await c.req.json().catch(()=>null);
    const scope=b?.scope??'private',device=b?.device??'desktop';
    if (!nameValid(b?.name)||!deviceValid(device)||!['private','network'].includes(scope)||!validData(b?.data)) return c.json({message:'Invalid layout.'},400);
    if(scope==='network'&&!atLeast(a.role,'manager')) return c.json({message:'Forbidden.'},403);
    const id=crypto.randomUUID();
    await db.prepare('INSERT INTO layout_resources (id,owner_id,network_id,scope,device,name,data,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(id,u.id,scope==='network'?a.networkId:null,scope,device,b.name.trim(),JSON.stringify(b.data),new Date().toISOString()).run();
    return c.json(client(await load(db,id),u,a),201);
});
layouts.put('/:id',async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    if(!editable(r,u,a)) return c.json({message:'Forbidden.'},403);
    const b=await c.req.json().catch(()=>null);
    if(!nameValid(b?.name)||!validData(b?.data)||!Number.isInteger(b?.version)) return c.json({message:'Invalid layout.'},400);
    const result=await db.prepare('UPDATE layout_resources SET name=?,data=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(b.name.trim(),JSON.stringify(b.data),new Date().toISOString(),r.id,b.version).run();
    if(result.meta.changes!==1) return c.json({message:'Layout changed. Reload before saving.'},409);
    return c.json(client(await load(db,r.id),u,a));
});
layouts.post('/:id/apply',async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    await db.prepare('INSERT INTO user_layout_preferences(user_id,device,layout_id,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,device) DO UPDATE SET layout_id=excluded.layout_id,updated_at=excluded.updated_at').bind(u.id,r.device,r.id,new Date().toISOString()).run();
    return c.json({activeId:r.id});
});
layouts.delete('/:id',async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    if(!editable(r,u,a)) return c.json({message:'Forbidden.'},403);
    await db.prepare('DELETE FROM layout_resources WHERE id=?').bind(r.id).run();
    return c.json({success:true});
});
export default layouts;
