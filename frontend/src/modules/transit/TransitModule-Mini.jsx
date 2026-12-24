import { memo } from "react";
import { MiniText, MiniCircle } from "../../common/Mini/Mini";
import { transitOptions, transitFit, headingFor } from "./transit.layout.mjs";
import { TransitShell, TransitGrid, Rail } from "./TransitStructure";

export default memo(function TransitMini({ width = 0, height = 0, settings = {} }) {
    const options = transitOptions(settings);
    const total = options.line ? 2 : options.count;
    const fit = transitFit(options, width - 20, height - 48, total);
    const count = Math.min(total, fit.capacity);
    return (
        <TransitShell
            options={options}
            title={<MiniText width="45%" height={10} accent />}
            context={<MiniText width="24%" />}
        >
            <TransitGrid options={options} columns={Math.min(fit.columns, count)} first>
                {Array.from({ length: count }, (_, i) => {
                    const heading = headingFor({}, i);
                    return options.line ? (
                        <div key={i} className="ct-lane" data-heading={heading}>
                            <MiniText width="40%" />
                            <Rail
                                heading={heading}
                                position={i ? 30 : 74}
                                marker={<MiniCircle size={9} />}
                            />
                            <span className="ct-summary">
                                <MiniText width="58%" />
                            </span>
                            <span className="ct-wait">
                                <MiniText width={42} accent />
                            </span>
                        </div>
                    ) : (
                        <div key={i} className="ct-entry" data-next={!i || undefined}>
                            <MiniText width={34} accent={!i} />
                            <MiniText width="78%" />
                            <span className="ct-service">
                                <MiniText width={24} />
                            </span>
                            <MiniText width={35} accent />
                        </div>
                    );
                })}
            </TransitGrid>
            {fit.pages > 1 && (
                <div className="ct-nav">
                    <MiniText width={40} />
                </div>
            )}
        </TransitShell>
    );
});
