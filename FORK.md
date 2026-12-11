# Wolfsteno/phonebox: the desk-panel fork

A personal fork of [ersinkoc/phonebox](https://github.com/ersinkoc/phonebox), branched from the `v0.11.0` release
(`731ca2b2`) on the `desk-panel` branch, for one Redmi 5 Plus used as a desk panel.

## The rule: every change can be switched off

Each change ships behind a setting, and that setting's default is upstream's behaviour. Choosing the default brings
back the previous state; nothing else has to be undone. A new change follows the same rule, and is listed below with
its switch.

| Change | Where to switch it | Default (upstream look) | Files |
|---|---|---|---|
| Fading page dots: the dots show while the page changes or a finger is on them, then fade out; the first touch on faded dots only brings them back | Settings › General › Page navigation › "Fading dots: shown when the page changes" (`display.pageBar: "fade"`) | "Dots" | `www/main.js`, `www/style.css`, `agent/PhoneBox.Agent/settings.html`, `Config.cs`, `ConfigTests.cs` |
| AI quotas "Rows" layout: one row per limit, the ring at the start and its text beside it, so the card's free height is used and the pace line no longer wraps | Settings › Pages › the AI quotas widget › Settings › Layout › "Rows: each ring beside its text" (widget option `layout: "rows"`) | "Rings side by side (default)" | `www/widgets/basic.js`, `www/style.css`, `agent/PhoneBox.Agent/widgets.json` |

`www` is `android/app/src/main/assets/www`, which the agent also serves to its settings page and preview.

## How the changes are kept apart from upstream

- **Translations** of the fork's labels live in one pack, `www/locale-zz-desk-panel.js` (all 24 interface languages),
  loaded by `www/index.html` and `agent/PhoneBox.Agent/settings.html` before `i18n.js`. Upstream's dictionaries are not
  edited, so upstream updates merge cleanly.
- **CSS** for a change sits in its own commented block next to the upstream rules it extends, scoped to a class that
  only that change's setting adds (`body.dots-fade`, `.q-layout-rows`). With the default chosen, none of it matches.
- **Tests**: `tools/ui-tests/page-dots-fade.spec.js` and `tools/ui-tests/quota-rows.spec.js` check both the new look and
  that the default is still upstream's; `ConfigTests` checks that `fade` survives a save.

## Checks run before a release of the fork

| Check | Command |
|---|---|
| Agent unit tests | `dotnet test agent/PhoneBox.Agent.Tests` |
| Release metadata, language lists | `python tools/check-release.py` |
| UI tests against the web demo | `npx playwright test` in `tools/ui-tests` |

## Going back entirely

- Panel (phone): uninstall the fork's APK and install the upstream release APK again (the two are signed with
  different keys, so the phone needs an uninstall in between).
- Agent (PC): put back the copy of the upstream install folder (`%LOCALAPPDATA%\PhoneBox\app`) taken before the swap,
  or reinstall the upstream release. Saved settings live apart from it (`%APPDATA%\PhoneBox\config.json`) and stay.
- Settings saved with a fork value fall back by themselves on upstream: an unknown `pageBar` reads as "Dots", and an
  unknown widget option is ignored.

## Keeping up with upstream

```sh
git fetch upstream --tags
git merge v0.12.0   # or whichever release; the fork's changes are small and in their own blocks
```
