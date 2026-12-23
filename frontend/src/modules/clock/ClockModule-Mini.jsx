import { memo } from "react";
import ClockFace from "./ClockFace";
import { clockLayout } from "./clock.layout.mjs";

export default memo(function ClockMini({ width, height, settings }) {
    return <ClockFace layout={clockLayout({ width, height }, settings ?? {})} />;
});
