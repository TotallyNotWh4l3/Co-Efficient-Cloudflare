# Configuration and layout ownership

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Migration](MIGRATION.md)

## Resolution contract

Resolve each allowed property in increasing priority. A missing key inherits. Explicit false, zero and schema-approved null remain values. Track the winning scope separately from the effective value.

| Priority | Stored value | Who edits it |
|---|---|---|
| 1 | Module schema default | Application |
| 2 | `user_settings.data.moduleDefaults[type]` | User across networks |
| 3 | Layout module's `settings` | Authorized layout editor |
| 4 | `user_layout_module_settings` | User within network, layout and module ID |

Keep keys flat. Group controls visually under General, Appearance, Display and Data. Declare category, input type, default, allowed scopes, value constraints, option IDs, localized labels, visibility and any custom control in each field schema. Validate on the Worker as well as the client.

| Property | Personal | Layout | Instance |
|---|---|---|---|
| Title | — | Yes | Yes |
| Design, mode, orientation, pagination | Yes | Yes | Yes |
| Background, header visibility | Yes | — | Yes |
| Authorized location, stop, direction | — | Yes | Yes |
| Position and size | — | Yes | — |

Theme and language stay global. Permissions always constrain data access. A setting cannot grant access to a source. The layout editor resolves authored values without baking in the viewer's private changes.

## Editing and restore

- Dashboard → Modules edits personal defaults or individual instances. Use sample previews, real layout geometry and highlighted targets. Selecting a box targets that instance. Mark overrides when showing all instances of a type.
- The layout inspector edits allowed layout properties and geometry through the editor draft, history and versioned Save. Replace ordinary JSON editing with validated fields.
- Dashboard quick settings change personal instance preferences only. Provide a shortcut to the full settings page.
- New modules start with sparse settings. Do not clone personal defaults into a layout. Compare a user's edited field to its lower-layer result. Matching values remove that override and release the field to inheritance. Do not sweep unrelated stored overrides when a lower layer changes.
- Restore removes a single current-layer key. Clear instance overrides removes that user's fields for one network/layout/module. Restore built-ins clears personal defaults for one type. Keep the action slot stable.
- For example, personal Weather design Briefing, layout Atmosphere and instance Instrument resolve to Instrument. Restoring that instance reveals Atmosphere. Removing the layout design then reveals Briefing.

## Persistence

Apply all validates the entire draft, including every scope and source, before committing. Use an atomic D1 batch for related writes, scoped updates to avoid overwriting unrelated preferences, and stale-version protection. Keep drafts available on failure. Discard restores the last committed snapshot. Keep layout Save separate from personal Apply.

The baseline layout list returns overrides only for the active layout. Fetch the appropriate scoped values before editing another layout, or restrict instance editing to the active layout. Never apply another layout's overrides based on module ID alone. Extend the current per-key PATCH with single-key deletion, bulk clearing and batch apply. Use explicit set and remove operations so null stays unambiguous.

## Layout behavior

| Scope | Visibility | Definition editing |
|---|---|---|
| Preset | Available across networks | Application only |
| Private | Owner across networks | Owner |
| Network, labeled Shared | Active network | Manager or above in that network |

Authenticated users can personalize accessible layouts. Guest and display sessions retain their read-only restrictions. Show a shared-resource warning before editing. Recheck the current role on every write.

Keep one preferred layout per user and device type. If unavailable, show the built-in fallback without replacing the preference. Switching back restores the preferred layout unless the user applied another. Gap and padding follow the user and layout. Instance overrides follow the user, network, layout and module. If a source is unavailable, retain its reference and show a localized unavailable state with Select source where authorized. Never display data from the previous network.

## Copies, conflicts and deletion

- Create Layout defaults to Private, based on the selected layout. Blank starts empty. Include my customizations is off by default and unavailable for Blank.
- Copy authorized definitions and geometry with fresh layout and module IDs. Map old IDs to new IDs. Optional customization copies authorized personal overrides and spacing into the new owner's personal records only. Exclude theme, original ownership and permissions. Validate references in the destination scope.
- Preserve IDs for moves, resizing, rename, source, mode and design changes. Allocate fresh IDs for duplicate, replacement and delete/recreate. The legacy Upcoming conversion explicitly preserves identity.
- Keep valid personal overrides during shared edits. Remove obsolete records only after permanent deletion succeeds, across affected users and networks. Never clean them on temporary loss of access. Confirm shared deletion with an impact warning. Permanently deleted active layouts fall back to the built-in default.
- On HTTP 409 preserve the draft. Offer reload latest, save as private copy where authorized, or continue editing. No automatic merge. Loss of management permission ends shared writes while preserving permitted viewing.
