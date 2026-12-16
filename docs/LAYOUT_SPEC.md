# Dashboard layout JSON

Source of truth: `workers/src/modules/dashboard/routes.js` and `shared/utils/grid.js`.

## Response of `GET /api/dashboard`

```json
{
  "id": "main",
  "name": "Main Dashboard",
  "device": "desktop",
  "layout": { "columns": 11, "rows": 20, "gridSize": 1, "gap": 16, "padding": 16 },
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

In D1, `layouts.data` holds `{ columns, rows, gridSize, gap, padding, modules }`; the name is its own column.

## Fields

| Field | Rule |
|---|---|
| `columns` | 1 to 12 |
| `rows` | 1 to 50 through the API; placement adds rows when nothing fits |
| `gridSize` | Integer 1–12; cell side = 8 px × multiplier; missing values use 1 |
| `gap`, `padding` | 0 to 200 |
| `modules` | At most 40; returned sorted by `cellIndex` |
| `type` | String up to 40 characters. Module types include `clock`, `weather`, `schedule`, `todaySchedule`, `announcement`, `transit`, `placeholder`; defaults are empty |
| `cellIndex` | Top-left cell, row-major: `row * columns + column` |
| `w`, `h` | Size in cells |
| `hc`, `hr` | "Home" column and row. Set by add, move and resize; kept when the grid changes |
| `settings` | Object, up to 8 KB; keys depend on the module type |

## Reflow

When stored column or row bounds change, modules whose home still fits stay there. The rest move to the free cell nearest their home. Enlarging the grid again restores them.

Changing `gridSize` alone preserves positions and spans. Visible tracks follow the viewport; stored bounds still govern placement. New dashboards start with 3 columns, 3 rows, gridSize 1, gap 16 and padding 16. Saved-layout library is not implemented.

## Devices and sessions

- `desktop` and `phone` are stored separately. Both currently start from the same default, so Phone Mode needs its own default.
- A guest or display session with a fixed layout always receives that layout, unchanged.
- The `guest` role never writes: changes from reflow are returned but not saved.

The Weather page has its own layout (`preferences.weatherLayout`, an 18 x 18 grid); see `frontend/src/modules/weather/layout/weatherLayout.js`.
