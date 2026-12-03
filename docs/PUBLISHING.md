# Publishing to Skill Hubs

Checklist for listing this repository on Agent Skill hubs / marketplaces
(Claude Code plugin marketplaces, skills directories, awesome-skills lists, etc.).

## What this repo ships

| Surface | Path | Notes |
| --- | --- | --- |
| Agent Skill | `skills/apkpure/SKILL.md` | YAML frontmatter: `name`, `description` only |
| Slash command | `commands/apkpure.md` | `/apkpure` in Claude Code |
| CLI launcher | `bin/apkpure` | Self-contained; resolves symlinks; runs `dist/cli.cjs` |
| Skill installer | `skills/apkpure/scripts/install-skill.sh` | `curl \| bash` one-liner used by the prompt in the README |
| Installer launcher | `bin/install-skill.sh` | Same installer, run from a plugin/checkout without downloading |
| Bundled CLI | `dist/cli.cjs` | Committed; no build or runtime deps needed |
| SDK | `dist/index.js` / `dist/index.cjs` | ESM + CJS + types |
| HTTP server | `apkpure serve` | GUI + JSON API + SSE |
| Plugin manifest | `.claude-plugin/plugin.json` | Claude Code plugin |
| Marketplace manifest | `.claude-plugin/marketplace.json` | Repo as its own marketplace |
| Hub manifest | `skill-manifest.json` | Machine-readable summary for indexes |

## Frontmatter rules (most hubs)

- `name`: lowercase, alphanumeric + hyphen/open; **directory name** of the skill
  should match (`skills/apkpure/` → `name: apkpure`).
- `description`: single line, third-person; state **what** and **when** to use
  it (the trigger phrases). Keep it well under 1024 chars. The current value is
  ~626 chars and lists the six use cases.

## Pre-publish checklist (run before every release)

```bash
npm run lint          # tsc --noEmit
npm test              # 277 unit tests
npm run verify:live   # ~74 live cases vs real API/CDN
node dist/cli.cjs doctor    # transport + mobile API + contracts, all OK
```

Also verify, by hand, the three things a listing promises:

```bash
node dist/cli.cjs info com.whatsapp --json | head -3   # search/info works
node dist/cli.cjs download org.videolan.vlc --json     # sha256 + size match API
apkpure contracts                                      # no protocol drift
```

## Version consistency

A release bumps the same version in **all** of:

- `package.json`
- `.claude-plugin/plugin.json`
- `.claude-plugin/marketplace.json`
- `skill-manifest.json`
- `src/cli.ts` (`program.version(...)`)

They must match; the CLI prints the package version.

## Distribution modes supported

1. **Claude Code marketplace (native)**
   ```bash
   claude plugin marketplace add android-security-engineer/ApkPureSkills
   claude plugin install apkpure@ApkPureSkills
   ```
2. **Clone + run** — `./bin/apkpure …` or `./install.sh` (no npm, no npx).
3. **Any other hub** — one line installs a self-contained copy (bundled CLI
   included) into the hub's skills directory and links `apkpure` onto PATH:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
   # customise: | bash -s -- --dest <skills-root> --bin-dir <dir> --ref <tag> --no-link
   ```
   The README carries the same command as a copy-paste prompt for agents. No
   login, env vars, or proxy are needed to start; **do not** `npm install -g
   apkpure` or `npx apkpure` (the npm name is an unrelated package).

## READMEs and the installer

- `README.md` is the default (English); `README.zh-CN.md` is the Simplified
  Chinese translation. Keep their section order identical and update both in the
  same commit. Both are referenced from `plugin.json`/`marketplace.json` via the
  homepage, so no version bump is needed for docs.
- When the CLI's commands or the installer flags change, update both READMEs and
  run the installer once end-to-end (`bash bin/install-skill.sh --dest /tmp/x`).
- `install-skill.sh` must stay a single self-contained file: it is fetched and
  piped to `bash`, so it cannot source helpers from the repo.

## Naming caveat

The npm package `apkpure` is owned by an unrelated project. This repo therefore
never relies on npm for distribution and says so in the README and skill.

## Legal / responsible-use note

The tool speaks the same public endpoints as the APKPure Android app. The README
FAQ states users must respect APKPure's terms and the downloaded apps' licenses.
