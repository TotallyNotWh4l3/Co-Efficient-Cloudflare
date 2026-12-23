import { memo } from "react";
import { MiniCircle, MiniText } from "../../common/Mini/Mini";
import { noticePlan, noticeFit } from "./announcement.layout.mjs";
import "./announcement-face.css";

export default memo(function AnnouncementMini({ settings, width = 0, height = 0 }) {
    const plan = noticePlan(settings,width,height);
    const total = plan.extended ? 10 : 5;
    const fit = noticeFit(plan,height-2*plan.pad-plan.bar-plan.gap,total);
    return <div className="ce-notices an-mini" style={{padding:plan.pad,gap:plan.gap}}>
        <div className="an-mini-bar" style={{height:plan.bar}}>
            <MiniText width="42%" /><MiniCircle size={12} /><MiniCircle size={12} />
        </div>
        <div className="an-list" style={{"--an-cols":plan.columns,"--an-item":fit.item+"px","--an-gap":plan.gap+"px"}}>
            {Array.from({length:Math.min(fit.capacity,total)},(_,i) =>
                <div className="an-mini-item" key={i} data-design={plan.design}>
                    <MiniText width={i%2 ? "62%" : "80%"} accent={i===0} height={plan.design==="spotlight" ? 12 : 6} />
                    <MiniText width="36%" height={4} />
                    {fit.item >= 65 && <MiniText width="90%" />}
                    {fit.item >= 95 && <MiniText width="72%" />}
                </div>)}
        </div>
        {fit.reserved > 0 && <div className="an-mini-bar" style={{height:fit.reserved-plan.gap}}><MiniText width={40} /></div>}
    </div>;
});
