# Pagination and overflow

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Responsive layout](RESPONSIVE_LAYOUT.md)

## Fit algorithm

Reduce spacing and type within readability limits, rearrange sections, then condense secondary information. Measure capacity without a footer. If content fits, show no pager. Otherwise reserve the controls, recalculate capacity and split content. When even one full item cannot fit, show essential information and provide a route to details. Never oscillate between one-page and paginated measurements.

| Module | Page unit | Persistent context |
|---|---|---|
| Clock | None | Time first. Hide seconds if necessary without changing the preference. |
| Weather | Sections, groups of days or chart sections | Location and active view. Merge sections as space increases. |
| Transit | Board rows or contiguous line segments | Station and direction. Pin next departure when space permits. |
| Schedule | Calendar weeks, days or event rows | Period and selected date. Keep month navigation separate from pagination. |
| Upcoming Events | Chronological groups | Date grouping and stable event identity. |
| Announcements | Rows, card groups or one Spotlight item | Pinned ordering without starving later content. |

Use compact previous/next controls, numeric indicator and play/pause during automatic switching. Wrap at either end. Keep manual navigation keyboard accessible. At tiny sizes reduce labels and spacing first. Hide controls when empty or single-page. Suspend automatic advances while loading or in error.

## Timing contract

| Field | Initial policy |
|---|---|
| `autoPagination` | Off |
| `paginationInterval` | 5–60 seconds. Start with 10 for Weather, Transit and Upcoming, 15 for Schedule and Announcements. |
| `pauseOnHover` | On |
| `showPageIndicator` | On |
| `pageTransition` | Fade by default. None, Fade or Slide. |

Use a shared dashboard scheduler with independent instance state. Stagger initial due times. A pause reason set handles overlapping hover, keyboard focus, open dropdown, detail dialog, hidden document, active editor, loading and error. Remove only the reason that ended. Manual pause persists for the session until resumed. Restart a full interval after manual navigation or after the last pause clears. No catch-up bursts. Unregister inactive instances.

Keep persistent context and controls stationary. Animate only content, initially 180ms for fade and 220ms for a short slide. Cancel superseded transitions. Disable them during resizing, in Mini and for reduced motion. Mini shows representative static controls.

## Continuity

Anchor by stable visible item ID, section or selected date. Find the new page containing that anchor after refresh, resize or a design change. If removed, prefer the nearest remaining item and clamp the page. Remove expired departures. Reset to page one on source or display-mode changes. Handle zero results before calculating indexes.

Dashboard modules stay free of scrollbars. Clamp secondary text and offer full announcement or event details. Use overflow counts for calendar cells. Preserve critical temperatures and departure times without ambiguous truncation. Permit vertical scrolling in settings and detail dialogs.
