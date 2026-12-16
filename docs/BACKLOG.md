# Backlog

Remaining work and acceptance checks from the December 14 snapshot.

## Bugs and UI fixes

- [ ] Verify the written guest dashboard fix (virtual user id 0).
- [ ] Calendar: replace the two separate start and end inputs with one range picker.
- [ ] Tags section: remove the unnecessary line break.

## Administrator features

- Administrator-editable defaults are deferred (decision 31).
- [ ] Guest layout selection/building via the saved-layout library.

## Accounts and networks

- [ ] New users get a one-time password and set their own at first login.
- [ ] "Alone" state: a user created by the Administrator belongs to no network unless one is chosen at creation.
      Note: the app currently expects a network on every request, so it needs a screen for this state.
- [ ] The Administrator has no "main" network and can move between all networks.
      Note: check how login picks the starting network and what depends on the `Default` network (id 1).
- [ ] A user created by a Moderator joins that Moderator's network.
- [ ] Permissions: the Administrator can go to any network and do anything.
      A Moderator can rename their own network, add sub-networks to it, and manage it and its sub-networks.
      A Moderator can't edit the Administrator or reach anything outside their own network.
- [x] Isolation (user and network management, untested): users and Managers of one network can't be seen or managed by another network's staff.
      Only an Administrator can add an outside account to a network or reset the password of an account shared with another network.
      Content endpoints (announcements, schedule and so on) haven't been audited.
- [ ] Verify implemented batch user creation and network attachment.

## Dashboard and deployment

- [ ] Saved-layout library and editor acceptance (see DASHBOARD_EDITOR_PROGRESS.md).
- [ ] Remaining shared-control migrations and module restyle.
- [ ] Resolve duplicate GUEST_LIMITER entries in Wrangler configuration.
- [ ] Confirm R2 bucket exists and verify icon upload.
- [ ] Verify guest write rejection and content isolation.

## How guest sessions pick a network

A guest session belongs to the network that was active for the person who created it.
Sub-networks of that network are included only if chosen, and only for sessions that expire.
