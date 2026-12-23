import "./mini.css";

export function MiniBlock({ width = "100%", height = "100%", radius, accent = false }) {
    return <span aria-hidden="true" className="mini-block" data-accent={accent || undefined}
        style={{ width, height, borderRadius: radius }} />;
}

export function MiniText({ width = "72%", height = 6, accent }) {
    return <MiniBlock width={width} height={height} radius={20} accent={accent} />;
}

export function MiniCircle({ size = 16 }) {
    return <MiniBlock width={size} height={size} radius="50%" accent />;
}

export function MiniChart() {
    return <span aria-hidden="true" className="mini-chart">
        {[34, 48, 39, 62, 77, 68, 91, 73, 58].map((value, i) =>
            <MiniBlock key={i} height={value + "%"} accent={i === 6} />)}
    </span>;
}

export function MiniGrid({ rows = 3, columns = 7 }) {
    return <span aria-hidden="true" className="mini-grid" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {Array.from({ length: rows * columns }, (_, i) => <MiniBlock key={i} accent={i === columns + 1} />)}
    </span>;
}

export function MiniList({ rows = 3 }) {
    return <span aria-hidden="true" className="mini-list">
        {Array.from({ length: rows }, (_, i) =>
            <span key={i}><MiniCircle size={9} /><MiniText width={i % 2 ? "48%" : "65%"} /><MiniText width="16%" /></span>)}
    </span>;
}
