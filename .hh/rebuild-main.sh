#!/usr/bin/env bash
#
# Rebuild this fork's `main` branch from scratch:
#
#   main = upstream develop
#        + every branch listed in .hh/main-branches.txt (in order)
#        + hh/main-tooling
#        + each patch in .hh/fixups/ (in name order)
#
# The branch list is read from origin/hh/main-tooling, not the working tree, so
# the script always builds what the published list says.
#
# Usage: .hh/rebuild-main.sh [--sync-develop] [--push]
#
#   --sync-develop  Fast-forward origin/develop to upstream develop first.
#   --push          Force-push the result to origin/main (with lease).
#                   Without it, the result is left on the local branch
#                   `main-rebuild` for inspection and nothing is pushed.
#
# Fixups: two PR branches can merge without a conflict and still clash, such
# as both adding the same type field. Each PR stays correct on its own, so the
# fix belongs to main only: a patch in .hh/fixups/, applied after the merges.
# Delete a fixup once one of its PRs has merged upstream.
#
# Merges skip commit hooks (--no-verify): the forks' hooks would reject merge commits.
#
# Conflicts: rerere is enabled, so a conflict resolved once is replayed on the
# next rebuild. If a merge stops on a conflict rerere cannot resolve, fix the
# files, `git commit --no-edit`, then run the script again.

set -euo pipefail

SYNC_DEVELOP=0
PUSH=0
for arg in "$@"; do
  case "$arg" in
    --sync-develop) SYNC_DEVELOP=1 ;;
    --push) PUSH=1 ;;
    -h|--help) sed -n '2,28p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

TOOLING=hh/main-tooling
WORK=main-rebuild

die() { echo "error: $*" >&2; exit 1; }

git rev-parse --git-dir >/dev/null 2>&1 || die "run this inside a clone of the fork"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "working tree has uncommitted changes"

origin_url=$(git remote get-url origin)
case "$origin_url" in
  *mainsail-happy-hare-edition*) upstream_url=https://github.com/mainsail-crew/mainsail.git ;;
  *fluidd-happy-hare-edition*) upstream_url=https://github.com/fluidd-core/fluidd.git ;;
  *) die "origin ($origin_url) is not one of the Happy Hare UI forks" ;;
esac
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream "$upstream_url"

echo "Fetching origin and upstream..."
git fetch --prune origin
git fetch upstream develop
upstream_develop=$(git rev-parse FETCH_HEAD)
origin_develop=$(git rev-parse origin/develop)

if [ "$upstream_develop" != "$origin_develop" ]; then
  if [ "$SYNC_DEVELOP" = 1 ]; then
    git merge-base --is-ancestor "$origin_develop" "$upstream_develop" \
      || die "origin/develop has commits upstream lacks; it must only mirror upstream"
    echo "Fast-forwarding origin/develop to upstream ${upstream_develop:0:8}"
    git push origin "$upstream_develop:refs/heads/develop"
    git fetch origin develop
  else
    die "origin/develop (${origin_develop:0:8}) differs from upstream (${upstream_develop:0:8}); rerun with --sync-develop"
  fi
fi

git rev-parse --verify -q "origin/$TOOLING" >/dev/null || die "origin/$TOOLING not found"
mapfile -t BRANCHES < <(git show "origin/$TOOLING:.hh/main-branches.txt" | sed -e 's/#.*//' -e 's/[[:space:]]*$//' -e '/^$/d')

git config rerere.enabled true
git config rerere.autoupdate true

merge_one() {
  local ref=$1 name=$2
  git rev-parse --verify -q "$ref" >/dev/null || die "$ref not found on origin"
  echo "Merging $name"
  if ! git merge --no-ff --no-verify --no-edit -m "Merge branch '$name' into main" "$ref"; then
    if [ -z "$(git diff --name-only --diff-filter=U)" ]; then
      echo "  rerere resolved the conflict"
      git commit --no-verify --no-edit
    else
      echo >&2
      echo "Conflict merging $name. Resolve it on $WORK, 'git commit --no-edit'," >&2
      echo "then rerun this script; rerere will remember the resolution." >&2
      exit 1
    fi
  fi
}

git checkout -q -B "$WORK" origin/develop
for b in "${BRANCHES[@]}"; do
  merge_one "origin/$b" "$b"
done
merge_one "origin/$TOOLING" "$TOOLING"

for fixup in .hh/fixups/*.patch; do
  [ -e "$fixup" ] || continue
  name=$(basename "$fixup" .patch)
  echo "Applying fixup $name"
  git apply --index "$fixup" || die "fixup $name no longer applies; update or remove it on $TOOLING"
  git commit -q --no-verify -m "chore(main): apply fixup $name"
done

echo
echo "Built $WORK at $(git rev-parse --short HEAD): develop + ${#BRANCHES[@]} PR branch(es) + $TOOLING"
for b in "${BRANCHES[@]}"; do echo "  - $b"; done

if git rev-parse --verify -q origin/main >/dev/null; then
  old_main=$(git rev-parse origin/main)
  if [ "$(git rev-parse "origin/main^{tree}")" = "$(git rev-parse "HEAD^{tree}")" ]; then
    echo "origin/main already has the same content; nothing to push."
    exit 0
  fi
else
  old_main=""
fi

if [ "$PUSH" = 1 ]; then
  echo "Force-pushing $WORK to origin/main"
  git push --force-with-lease="main:$old_main" origin "HEAD:refs/heads/main"
else
  echo "Not pushed. Inspect with: git diff origin/main $WORK"
  echo "Push with: $0 --push"
fi
