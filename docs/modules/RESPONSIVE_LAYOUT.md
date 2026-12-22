# Responsive layout and Mini components

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Comparison gallery](../mini-gallery.html) · [Pagination](PAGINATION.md)

## Coordinate contract

1. Keep the saved module rectangle in logical canvas coordinates. Use it for snapping, collision checks, selection and drag handles.
2. Apply `renderRect(rect, canvas, gap, padding)` from the dashboard layout service exactly once for the presentation surface. Use the same calculation for Mini inside the editor's raw interaction bounds.
3. Deduct border, internal padding and visible header height once. Feed the remaining logical width and height into the shared resolver. Reserve pager space only when required.
4. Apply canvas fit and zoom as display transforms. Never use transformed screen pixels for a responsive breakpoint.

For example, 480 × 320 with zero canvas padding and 16px gap yields 464 × 304. With a combined internal inset of 16px on each side and a 32px header, content is 432 × 240. At 50%, 100% and 150% zoom its internal arrangement must stay identical.

## Shared resolver

Use a pure per-module function of effective dimensions, settings and applicable display context. Return section order, orientation, density, visibility, capacities and pagination strategy. Keep structural thresholds in one place. Use CSS container queries for local arrangements and clamp/container units for fluid typography and icons. Use shared structural components with slots for actual or placeholder content.

Use Tiny, Compact, Standard and Expanded as descriptive size classes. Candidate width/height bands are ultra-tall below 0.4, tall below 0.75, balanced below 1.5, wide below 2.5 and ultra-wide above or equal to 2.5. Individual modules set their own thresholds. Verify immediately above and below each transition.

| Module | Adaptation |
|---|---|
| Clock | Prioritize time, then date and weekday. Adjust alignment and secondary details. Keep analog identity. |
| Weather | Arrange conditions, metrics, days and charts side by side or stacked. Recalculate section groups and forecast capacity. |
| Transit | Adjust row count and secondary information. Keep explicit line orientation, station and direction. |
| Schedule | Adjust calendar rows, indicators and event capacity. Preserve the selected mode and date. |
| Announcements | Adjust card columns, description density and visible rows. Retain the selected feed treatment. |

## Mini contract

Mini renders static shapes using the same design, sections, spacing, borders, theme, capacity and responsive transitions as Full. Implement reusable MiniBlock, MiniText, MiniCircle, MiniChart, MiniGrid and MiniList. Reuse the primitives for loading skeletons. Only loading may animate, subject to reduced motion.

No hidden Full tree, DOM extraction, live hooks, network requests, subscriptions, page timers or internal interaction inside production Mini. Use representative text widths, event blocks, chart regions and first-page controls. Live data can change populated rows, line wrapping or page count. Match the reserved regions and layout decisions. Editor selection and gestures belong to the outer wrapper.

## Sizing and performance

Define absolute minimum, recommended and initial sizes per module. Apply hard limits to new placements and show a subtle warning below recommended size. Preserve undersized saved modules and allow gradual enlargement. Never silently grow or move neighbors. Validate placement in saved coordinates and readability in rendered coordinates.

Dragging changes position only. Resize recalculates affected instances at most once per animation frame. Selection updates handles. Pan and zoom transform the canvas. Duplicate with a new ID and reuse safe calculations. Batch measurements, memoize stable inputs and avoid per-item forced layout. Target 60 FPS on representative desktop hardware. Verify at 1, 10 and 40 instances before claiming the target.
