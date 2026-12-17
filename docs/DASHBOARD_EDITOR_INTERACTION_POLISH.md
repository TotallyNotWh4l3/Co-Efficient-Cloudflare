# Editor interaction polish

- Modifier precedence: Shift+Alt drag, Alt drag, Shift click, normal drag. One gesture per pointer-down; duplicate IDs allocated once.
- Module movement and resize take precedence over pan; empty canvas pans in Pan mode or with Space held.
- Future polish: translucent duplicate ghost follows pointer even in invalid locations; valid release commits once, invalid release cancels. Animate duplicate appearance and transitions, respecting reduced motion.

Modifier rules: Alt held at pointer-down duplicates; Alt pressed during normal movement locks the dominant axis relative to the original drag position. Release Alt to resume free movement. Shift-click toggles selection.
