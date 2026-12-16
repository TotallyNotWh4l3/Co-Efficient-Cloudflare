# Backlog

Added December 13, 2026. Nothing here has been started.

## Bugs and UI fixes

- [ ] Guest session: "Use current dashboard layout" doesn't work.
- [ ] Calendar: replace the two separate start and end inputs with one range picker.
- [ ] Tags section: remove the unnecessary line break.

## Administrator features

- [ ] Change the defaults that new users get.
- [ ] Change the guest layout.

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
- [ ] Create users in batches.
- [ ] Select several users at once to add to a network.

## How guest sessions pick a network

A guest session belongs to the network that was active for the person who created it.
Sub-networks of that network are included only if chosen, and only for sessions that expire.
