# Dashboard layout JSON

Source of truth: `workers/src/modules/dashboard/routes.js` and `shared/utils/grid.js`.

## Response of `GET /api/dashboard`

```json
{
  "id": "main",
  "name": "Main Dashboard",
  "device": "desktop",
  "layout": { "columns": 11, "rows": 20, "gap": 16, "padding": 16 },
  "modules": [
    {
      "id": "uuid",
      "type": "weather",
      "cellIndex": 113,
      "layout": { "w": 3, "h": 3, "hc": 3, "hr": 10 },
      "settings": { "title": "Weather", "view": "current", "location": "default-location" }
    }
  ]
}
```

In D1, `layouts.data` holds `{ columns, rows, gap, padding, modules }`; the name is its own column.

## Fields

| Field | Rule |
|---|---|
| `columns` | 1 to 12 |
| `rows` | 1 to 50 through the API; placement adds rows when nothing fits |
| `gap`, `padding` | 0 to 200 |
| `modules` | At most 40; returned sorted by `cellIndex` |
| `type` | String up to 40 characters. Defaults use `clock`, `weather`, `schedule`, `todaySchedule`, `announcement`, `transit` |
| `cellIndex` | Top-left cell, row-major: `row * columns + column` |
| `w`, `h` | Size in cells |
| `hc`, `hr` | "Home" column and row. Set by add, move and resize; kept when the grid changes |
| `settings` | Object, up to 8 KB; keys depend on the module type |

## Reflow

When the grid size changes, modules whose home still fits stay there. The rest move to the free cell nearest their home. Enlarging the grid again restores them.

## Devices and sessions

- `desktop` and `phone` are stored separately. Both currently start from the same default, so Phone Mode needs its own default.
- A guest or display session with a fixed layout always receives that layout, unchanged.
- The `guest` role never writes: changes from reflow are returned but not saved.

The Weather page has its own layout (`preferences.weatherLayout`, an 18 x 18 grid); see `frontend/src/modules/weather/layout/weatherLayout.js`.
