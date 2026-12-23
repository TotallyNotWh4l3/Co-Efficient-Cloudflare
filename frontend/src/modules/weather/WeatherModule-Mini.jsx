import { memo } from "react";
import { MiniText, MiniCircle, MiniChart } from "../../common/Mini/Mini";
import WeatherStructure from "./WeatherStructure";
import { weatherLayout } from "./weather.layout.mjs";

export default memo(function WeatherMini({ width, height, settings = {} }) {
    const plan = weatherLayout({ width, height }, settings);
    const page = plan.pages[0];
    return <div className="ce-weather ce-wx-mini" style={{ padding: plan.pad }} aria-hidden="true">
        {(plan.mode === "forecast" || plan.pages.length > 1) &&
            <span className="ce-wx-bar"><MiniText width="36%" /></span>}
        <WeatherStructure plan={plan} page={page}
            hero={<div className="ce-wx-hero"><span className="ce-wx-copy"><MiniText width="50%" />
                <MiniText width="72%" height={20} accent /><MiniText width="64%" /></span><MiniCircle size={30} /></div>}
            metrics={<div className="ce-wx-metrics">{[0,1,2].map(i => <span className="ce-wx-stat" key={i}>
                <MiniCircle size={10} /><MiniText width="44%" /></span>)}</div>}
            days={Array.from({ length: page.count ?? 0 }, (_, i) => <span className="ce-wx-day" key={i}>
                <MiniText width="47%" /><MiniCircle size={15} /><MiniText width="62%" /></span>)}
            chart={<div className="ce-wx-graph"><MiniChart /></div>} />
        {plan.pages.length > 1 && <span className="ce-wx-mini-nav"><MiniText width={38} height={4} /></span>}
    </div>;
});

