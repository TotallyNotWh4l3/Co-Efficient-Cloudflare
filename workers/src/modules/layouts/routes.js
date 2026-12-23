import { supportsLayout } from "../../../../shared/modules/moduleMigration.mjs";
import { applyInstances } from "./applyInstances.js";
import { normalizeLayout, validData } from './geometry.js';
import { Hono } from 'hono';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRole } from '../../middleware/requireRole.js';
import { atLeast } from '../../lib/permissions.js';
import { bumpSync } from '../../lib/sync.js';

const layouts = new Hono();
layouts.use(authenticate);
const deviceValid = d => ['desktop','phone'].includes(d);
const nameValid = n => typeof n === 'string' && n.trim().length > 0 && n.length <= 100;
const visible = (r,u,a) => r && (r.scope === 'preset' || (r.scope === 'private' && r.owner_id === u.id) || (r.scope === 'network' && r.network_id === a.networkId));
const editable = (r,u,a) => supportsLayout(JSON.parse(r.data)) && atLeast(a.role,'user') && visible(r,u,a) && (r.scope === 'private' || (r.scope === 'network' && atLeast(a.role,'manager')));
const client = (r,u,a) => ({id:r.id,name:r.name,scope:r.scope,device:r.device,ownerId:r.owner_id,networkId:r.network_id,version:r.version,data:normalizeLayout(JSON.parse(r.data),r.device),editable:editable(r,u,a)});
const load = (db,id) => db.prepare('SELECT * FROM layout_resources WHERE id = ?').bind(id).first();
layouts.get('/',async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),device=c.req.query('device')??'desktop';
    if (!u.id) return c.json({message:'Layout library is not available to anonymous sessions.'},403);
    c.header('Cache-Control','private, no-store');
    if (!deviceValid(device)) return c.json({message:'Invalid device.'},400);
    const {results}=await db.prepare("SELECT * FROM layout_resources WHERE device=? AND (scope='preset' OR (scope='private' AND owner_id=?) OR (scope='network' AND network_id=?)) ORDER BY scope,name,id").bind(device,u.id,a.networkId).all();
    const pref=await db.prepare('SELECT layout_id FROM user_layout_preferences WHERE user_id=? AND device=?').bind(u.id,device).first();
    const active=results.find(r=>r.id===pref?.layout_id)??results.find(r=>r.id===`default-${device}`)??null;
    const {results: presentations} = await db.prepare('SELECT layout_id,gap,padding FROM user_layout_presentation WHERE user_id=?').bind(u.id).all();
    const overrides = active ? (await db.prepare('SELECT module_id,setting_key,value FROM user_layout_module_settings WHERE user_id=? AND network_id=? AND layout_id=?').bind(u.id,a.networkId,active.id).all()).results : [];
    return c.json({layouts:results.map(r=>({...client(r,u,a),presentation:presentations.find(p=>p.layout_id===r.id)??null})),preferredId:pref?.layout_id??null,activeId:active?.id??null,moduleSettings:overrides.map(o=>({moduleId:o.module_id,key:o.setting_key,value:JSON.parse(o.value)}))});
});
layouts.post('/',requireRole('user'),async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),b=await c.req.json().catch(()=>null);
    const scope=b?.scope??'private',device=b?.device??'desktop';
    if (!nameValid(b?.name)||!deviceValid(device)||!['private','network'].includes(scope)||!validData(b?.data)) return c.json({message:'Invalid layout.'},400);
    if(scope==='network'&&!atLeast(a.role,'manager')) return c.json({message:'Forbidden.'},403);
    const id=crypto.randomUUID();
    const statements=[db.prepare('INSERT INTO layout_resources (id,owner_id,network_id,scope,device,name,data,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(id,u.id,scope==='network'?a.networkId:null,scope,device,b.name.trim(),JSON.stringify(b.data),new Date().toISOString())];
    if(scope==='network') statements.push(bumpSync(db,a.networkId,'layouts'));
    await db.batch(statements);
    return c.json(client(await load(db,id),u,a),201);
});
layouts.put('/:id',requireRole('user'),async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    if(!editable(r,u,a)) return c.json({message:'Forbidden.'},403);
    const b=await c.req.json().catch(()=>null);
    if(!nameValid(b?.name)||!validData(b?.data)||!Number.isInteger(b?.version)) return c.json({message:'Invalid layout.'},400);
    const statements=[db.prepare('UPDATE layout_resources SET name=?,data=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(b.name.trim(),JSON.stringify(b.data),new Date().toISOString(),r.id,b.version)];
    if(r.scope==='network') statements.push(bumpSync(db,r.network_id,'layouts'));
    const [result]=await db.batch(statements);
    if(result.meta.changes!==1) return c.json({message:'Layout changed. Reload before saving.'},409);
    return c.json(client(await load(db,r.id),u,a));
});
layouts.post('/:id/apply',requireRole('user'),async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    if(!supportsLayout(JSON.parse(r.data))) return c.json({message:'Invalid layout.'},400);
    const body=await c.req.json().catch(()=>({}));
    const presentation=body?.presentation;
    if(presentation && ![presentation.gap,presentation.padding].every(v=>Number.isInteger(v)&&v>=0&&v<=200)) return c.json({message:'Invalid spacing or padding.'},400);
    const statements=[db.prepare('INSERT INTO user_layout_preferences(user_id,device,layout_id,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,device) DO UPDATE SET layout_id=excluded.layout_id,updated_at=excluded.updated_at').bind(u.id,r.device,r.id,new Date().toISOString())];
    if(presentation) statements.push(db.prepare('INSERT INTO user_layout_presentation(user_id,layout_id,gap,padding) VALUES(?,?,?,?) ON CONFLICT(user_id,layout_id) DO UPDATE SET gap=excluded.gap,padding=excluded.padding').bind(u.id,r.id,presentation.gap,presentation.padding));
    await db.batch(statements);
    return c.json({activeId:r.id});
});
layouts.delete('/:id',requireRole('user'),async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    if(!editable(r,u,a)) return c.json({message:'Forbidden.'},403);
    const statements=[db.prepare('DELETE FROM layout_resources WHERE id=?').bind(r.id)];
    if(r.scope==='network') statements.push(bumpSync(db,r.network_id,'layouts'));
    await db.batch(statements);
    return c.json({success:true});
});
layouts.patch("/:id/module-settings",requireRole("user"),async c=>{
    const row = await load(c.env.DB,c.req.param("id"));
    if (!visible(row,c.get("user"),c.get("access"))) return c.json({message:"Not found."},404);
    return applyInstances(c,row,await c.req.json().catch(()=>null));
});
// Per-user runtime options are scoped to the active network and cannot edit shared definitions.
layouts.patch('/:id/modules/:moduleId/settings',requireRole('user'),async c=>{
    const db=c.env.DB,u=c.get('user'),a=c.get('access'),r=await load(db,c.req.param('id'));
    if(!visible(r,u,a)) return c.json({message:'Not found.'},404);
    if(!supportsLayout(JSON.parse(r.data))) return c.json({message:'Invalid layout.'},400);
    const moduleId=c.req.param('moduleId');
    if(!normalizeLayout(JSON.parse(r.data),r.device).modules.some(m=>m.id===moduleId)) return c.json({message:'Module not found.'},404);
    const b=await c.req.json().catch(()=>null);
    if(!b || typeof b.key!=='string' || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(b.key) || ['constructor','prototype'].includes(b.key) || b.value===undefined || JSON.stringify(b.value).length>8192) return c.json({message:'Invalid setting.'},400);
    await db.prepare('INSERT INTO user_layout_module_settings(user_id,network_id,layout_id,module_id,setting_key,value) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,network_id,layout_id,module_id,setting_key) DO UPDATE SET value=excluded.value').bind(u.id,a.networkId,r.id,moduleId,b.key,JSON.stringify(b.value)).run();
    return c.json({success:true});
});
export default layouts;

