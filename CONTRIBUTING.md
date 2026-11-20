# Working on Algorithm Laboratory

## Workflow (GitHub Flow)

- `main` is always releasable: it typechecks, passes every test and builds.
- Every change happens on a short-lived branch off `main`, and comes back through a pull request.
- CI (`.github/workflows/ci.yml`) runs typecheck, tests and build on every pull request. Merge only when it's green.
- After merging, delete the branch. Releases are tags on `main`: `v0.5.0`, `v0.6.0`, …

```
git checkout main
git pull
git checkout -b feature/union-find
# work, commit
git push -u origin feature/union-find
# open a pull request on GitHub → CI green → merge → delete branch
```

## Branch names

| Prefix      | For                                   | Example                     |
|-------------|---------------------------------------|-----------------------------|
| `feature/`  | new algorithms, views, capabilities   | `feature/disjoint-sets`     |
| `fix/`      | bugs                                  | `fix/compare-table-overflow`|
| `chore/`    | tooling, dependencies, CI             | `chore/upgrade-vite`        |
| `docs/`     | README, guides                        | `docs/tree-lab`             |
| `refactor/` | restructuring without behaviour change| `refactor/shared-lab-shell` |

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): `feat: add union by rank`, `fix: …`,
`test: …`, `docs: …`, `chore: …`, `refactor: …`. One logical change per commit.

## Definition of done

- Correctness tests, compared against an independent reference implementation where possible,
  and invariants checked at every step (see `tests/`). Make sure a deliberately broken version fails them.
- Every visual step is a valid state: make each structural change a single event.
- New algorithms come with pseudocode, and `ctx.line(...)` marks before each operation. `tests/pseudocode.test.ts`
  must reach every step line; add an input that takes the missing branch rather than marking the line `_`.
- Checked in the browser, including a large input and dark mode.
- README and CHANGELOG updated.
