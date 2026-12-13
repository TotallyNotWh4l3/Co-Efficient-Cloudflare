# Design tokens

Defined in `frontend/src/shared/styles/variable.css`. Each value is a multiple of `--u`, so it scales with the dashboard cell.

| Step | `--ui-space-*` | `--ui-radius-*` | `--ui-text-*` |
|---|---|---|---|
| 2xs | 0.125 | | |
| xs | 0.25 | 0.25 | 0.5625 |
| sm | 0.375 | 0.375 | 0.625 |
| md | 0.5 | 0.5 | 0.6875 |
| lg | 0.625 | 0.625 | 0.75 |
| xl | 0.75 | 0.75 | 0.8125 |
| 2xl | 1 | 1 | 0.875 |

Use a token when a value matches a step. Other `calc()` values, and older `rem`/`px` values, are left for the module restyle.
The older `--space-xs` to `--space-xl` are fixed pixel sizes and do not scale.
