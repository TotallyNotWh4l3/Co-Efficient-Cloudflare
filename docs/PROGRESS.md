# Co:Efficient module overhaul progress

Updated December 23, 2026 · [Current handoff](HANDOFF.md) · [Acceptance checklist](modules/IMPLEMENTATION_PLAN.md)

**Resume at Phase 6, Schedule and Upcoming Events.** The module phases below are separate from the [dashboard editor milestones](DASHBOARD_EDITOR_PROGRESS.md).

## Delivery status

| Phase | Work delivered | Evidence and outstanding checks |
| --- | --- | --- |
| 1 | Shared desktop controls and theme tokens | Patches delivered. CSS inconsistencies logged by the owner are deferred. |
| 2 | Registry, settings resolution, responsive host, Mini primitives, pagination and shared queries | Owner reported passing suites of 7, 6, 8 and 10 tests during this work. The remote registry still showed the Phase 2 implementation on December 23. |
| 3 | Clock renderer, responsive Mini and inspector | ZIP delivered. Local application, tests and commit unconfirmed. |
| 4 | Weather renderer, responsive Mini and inspector | ZIP delivered. Local application, tests and commit unconfirmed. |
| 5 | Transit board and line views, Mini, inspector and responsive pagination | ZIP delivered. Syntax and archive checks passed. Ten test cases supplied. Local results and commit unconfirmed. |
| 6 | Schedule and Upcoming Events | Next. Preserve existing data, permissions and saved layout identities. |
| 7–9 | Announcements, settings/editor integration, migration and verification | Pending. Keep compatibility paths until acceptance checks pass. |

## Reconstructing the working version

Check the latest owner changes first. If the branch still has the Phase 2 registry, use the following saved patches in order on a scratch copy. Skip changes already incorporated and reconcile overlapping edits before packaging. Never overwrite newer local work.

1. `co-efficient-phase3-clock-v01.zip`
2. `co-efficient-phase4-weather-v01.zip`
3. `co-efficient-phase5-transit-v01.zip`

Compare `frontend/src/shared/modules/moduleRegistry.js` and `frontend/src/common/ModuleHost/ModulePager.jsx` before editing. Preserve the three renderer switches, Weather's `singlePageItems` and Transit's `measurePages`. Transit uses timetable estimates and the shared clock. The legacy renderer remains available with `VITE_LEGACY_TRANSIT=true`.

## Open verification

- Owner can run `node --test frontend/src/modules/transit/transit.layout.test.mjs` from the repository root. Record results separately from syntax checks.
- Check the live dashboard and Mini at narrow, wide and tall sizes. Verify changing stops clears the previous direction, Restore stays in place, and paging adapts after resizing.
- Keep the owner's CSS notes open for the later visual pass. Micro components, Tasks and Phone Mode remain deferred.
