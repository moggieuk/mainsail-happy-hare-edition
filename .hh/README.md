# Happy Hare fork tooling

This directory exists only in this fork, on `hh/main-tooling` and on `main`. It
is never part of an upstream PR.

- `develop` mirrors upstream `develop` exactly.
- Each upstream PR has its own branch off `develop`.
- `main` (the default branch) is `develop` plus every branch in
  `main-branches.txt`, plus `hh/main-tooling`. It is rebuilt, not edited:
  `.hh/rebuild-main.sh`.
- Every push to `main` builds a release through
  `.github/workflows/hh-release.yml`, which is what Moonraker's
  `update_manager` (`type: web`) installs.

To change what goes into `main`, edit `main-branches.txt` on
`hh/main-tooling`, push it, then run the rebuild.

When two PR branches merge cleanly but clash (both add the same field, or one
changes what another's test expects), the fix goes in `.hh/fixups/` as a
patch that the rebuild applies after all merges. Each PR stays correct on its
own. Delete a fixup once one of its PRs has merged upstream.
