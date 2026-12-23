import { planBatch } from "../../../../shared/modules/instanceBatch.mjs";
import { supportsLayout } from "../../../../shared/modules/moduleMigration.mjs";
import { visibleWhere } from "../../lib/visibility.js";
import { readableNetworks } from "../../lib/content.js";
import { normalizeLayout } from "./geometry.js";

async function sourcesAllowed(db, user, access, plans) {
    const locations = new Set();
    const stops = new Map();
    for (const {set,effective} of plans) {
        for (const [key,value] of set) {
            if (value == null) continue;
            if (key === "locationId") locations.add(String(value));
            if (key === "stopId" || key === "directionId") {
                if (effective.stopId == null) return false;
                const id = String(effective.stopId);
                if (!stops.has(id)) stops.set(id,new Set());
                if (effective.directionId != null) stops.get(id).add(String(effective.directionId));
            }
        }
    }
    if (locations.size) {
        const where = await visibleWhere(db,user,access);
        const {results} = await db.prepare(`SELECT id FROM locations WHERE (${where.sql})
            AND id IN (SELECT value FROM json_each(?))`).bind(...where.binds,JSON.stringify([...locations])).all();
        for (const row of results) locations.delete(String(row.id));
        if (locations.size) return false;
    }
    if (stops.size) {
        const [own,parent] = await readableNetworks(db,access.networkId);
        const {results} = await db.prepare(`SELECT id,data FROM transit_stops WHERE network_id IN (?1,?2)
            AND id IN (SELECT value FROM json_each(?3)) ORDER BY network_id = ?1`)
            .bind(own,parent,JSON.stringify([...stops.keys()])).all();
        const allowed = new Map(results.map(row => [String(row.id),JSON.parse(row.data)]));
        for (const [id,dirs] of stops) {
            if (!allowed.has(id)) return false;
            const available = new Set(allowed.get(id).directions.map(d => String(d.id)));
            for (const dir of dirs) if (!available.has(dir)) return false;
        }
    }
    return true;
}

export async function applyInstances(c, layout, body) {
    const db = c.env.DB, user = c.get("user"), access = c.get("access");
    if (!user.id || access.session || access.display) return c.json({message:"Forbidden."},403);
    const conflict = () => c.json({message:"Layout changed. Keep the draft and reload before retrying."},409);
    const data = JSON.parse(layout.data);
    if (!body || !supportsLayout(data) || body.version !== layout.version || String(body.networkId) !== String(access.networkId)) return conflict();
    if (JSON.stringify(body).length > 65536) return c.json({message:"Batch too large."},413);
    const scope = [user.id,access.networkId,layout.id];
    const {results} = await db.prepare(`SELECT module_id,setting_key,value FROM user_layout_module_settings
        WHERE user_id=? AND network_id=? AND layout_id=?`).bind(...scope).all();
    const current = new Map();
    for (const row of results) {
        if (!current.has(row.module_id)) current.set(row.module_id,Object.create(null));
        current.get(row.module_id)[row.setting_key] = JSON.parse(row.value);
    }
    let plans;
    try {
        plans = planBatch(normalizeLayout(data,layout.device).modules,current,body.edits);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return c.json({message:error.message},400);
    }
    if (!await sourcesAllowed(db,user,access,plans)) return c.json({message:"Source unavailable."},403);
    const remove = plans.map(p => ({id:p.module.id,clear:p.clear,keys:p.remove}));
    const put = plans.flatMap(p => p.set.map(([key,value]) => ({id:p.module.id,key,data:JSON.stringify(value)})));
    // D1 executes this batch in one transaction. All writes use the same version fence.
    const fence = "EXISTS (SELECT 1 FROM layout_resources WHERE id=?3 AND version=?4)";
    const args = [...scope,layout.version];
    const [check] = await db.batch([
        db.prepare("SELECT version FROM layout_resources WHERE id=?").bind(layout.id),
        db.prepare(`DELETE FROM user_layout_module_settings
            WHERE user_id=?1 AND network_id=?2 AND layout_id=?3 AND ${fence}
            AND EXISTS (SELECT 1 FROM json_each(?5) AS target
                WHERE json_extract(target.value,'$.id')=module_id
                AND (json_extract(target.value,'$.clear')=1 OR setting_key IN
                    (SELECT value FROM json_each(target.value,'$.keys'))))`).bind(...args,JSON.stringify(remove)),
        db.prepare(`INSERT INTO user_layout_module_settings(user_id,network_id,layout_id,module_id,setting_key,value)
            SELECT ?1,?2,?3,json_extract(item.value,'$.id'),json_extract(item.value,'$.key'),json_extract(item.value,'$.data')
            FROM json_each(?5) AS item WHERE ${fence}`).bind(...args,JSON.stringify(put)),
    ]);
    if (check.results[0]?.version !== layout.version) return conflict();
    return c.json({ success:true, updated:plans.map(p => ({moduleId:p.module.id,instance:p.after})) });
}
