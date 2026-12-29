# Motion and performance continuation

Scope: finish the animation/speed work from the interrupted Claude session and
verify the wallet expression. The larger ten-part project refactor remains
deferred, as requested in the final instructions of that session.

## Corrected paths

| Path | Problem and correction |
| --- | --- |
| Shell and tab summaries | Kept-alive pages kept listening to stores. Each cached tab now has a visibility `TickerMode`; top-level summary builders disconnect while hidden and catch up on return. |
| Profile health | Every notification started another fact load. Refreshes now coalesce, run serially, and wait until the profile is visible. |
| Money animation | Glyph layout ran on each frame; separators ignored text scaling. Measurements are cached by style/scale, and rapid updates choose the number using the displayed animation curve. |
| Intro/streak effects | Delayed entrances survived disposal or accessibility changes. Owned timers/curves are canceled/disposed and reduced motion shows final values. |
| Smart effects | Idle/invisible glow kept ticking; stopping a spark could restart on rebuild or reset a newer spin. Explicit settling state and visible-page checks remove those paths. |
| Insight generation | Obsolete loads could still analyze; an uncancellable pause outlived navigation. Run guards and a cancellable pause stop obsolete work, and typing layouts are limited to about 30 updates/second. |
| Amount/currency menus | Curves were recreated in builds or not disposed. Curves now live with their controllers and honor reduced motion. |
| Wallet score | New savings history was always divided by three months. It now uses the existing observed-history average and the 20%-of-income target, without comparing savings to spending. |

## Validation

Run from the repository with Flutter 3.47.7:

```sh
flutter analyze --no-pub
flutter test --no-pub --concurrency=2
flutter build web --no-pub --no-web-resources-cdn
TEST_DATABASE_URL=postgresql://waffr@127.0.0.1:55432/waffr_test \
  /workspace/waffr-venv/bin/python -m pytest backend/tests -q
```

The database URL above is only for the disposable local test database: that
suite truncates its tables. Never point it at a user's production database.

Focused widget tests assert that hidden tabs skip data-triggered builds and
read the newest value on return, and that hidden/transparent/reduced-motion
effects schedule no animation callbacks once settled. They cover interruption,
disposal, rapid retargeting, text scaling and generation cancellation.

Verified in this cloud environment on 2026-10-11:

- Flutter static analysis: no issues; all 112 Flutter tests passed.
- Backend: all 40 PostgreSQL-backed security/API tests passed.
- Web release build succeeded. Chromium guest onboarding and two rounds of
  navigation through all five tabs completed with no page errors.
- The actual profile widget shows a smiling band for income 1,000, spending
  600 and savings 200, then updates its expression after withdrawing savings.
  This complements the isolated score tests and catches refresh regressions.

For the browser check, serve `build/web`, enable Flutter's accessibility
semantics, continue as a guest, complete theme selection, then select Reports,
Savings, Internet, Profile and Home twice. Confirm the profile renders and the
browser reports no unhandled exceptions.

These checks establish lifecycle correctness and removal of avoidable work.
They do not establish an FPS or battery improvement on a phone. Physical-device
profiling, native notification/home-widget behavior and Android/iOS packaging
remain separate checks. No APK build is part of this continuation.

## Follow-up: pinned period selection

Reports and Savings now keep their period picker in a pinned liquid-glass pill
below the shell header. Content scrolls beneath its clipped blur, and the
selected bubble moves in the reading direction. Navigation and period controls
share `FloatingGlass` and `FloatingGlassHighlight` so their visual chrome stays
consistent. Enlarged text uses horizontal scrolling with the selected period
kept visible; changing the range does not change the vertical scroll position.
Retained inactive tabs are excluded from accessibility to prevent duplicate
period controls. The report chart's empty state uses its compact variant so
it fits the minimum chart height on short screens.

All 115 Flutter tests pass, including both actual pages after scrolling and
the scaled RTL dark selector; static analysis is clean. The JavaScript web
release build (`--no-wasm-dry-run`) succeeds. Chromium confirms both controls
remain at the same vertical position after scrolling, stay clickable, and
switch periods without runtime errors.

## Product overhaul (November 2026)

Measured with `flutter test` micro-benchmarks on a generated ledger (JIT on
a desktop CPU, so absolute numbers are lower than on a phone; the ratios
are what matter). No device profiling was possible in the cloud session.

| Path | Before | After | Change |
| --- | --- | --- | --- |
| Home insight bar, per ledger change (3,000 expenses) | 12 full analyses, ~340 ms on the UI isolate | 1 analysis plus 11 reworded headlines, ~7 ms | `_insightLines` runs the engine once; only the headline (which depends on the findings alone) is reworded per seed. |
| One reports analysis (10,000 expenses) | ~96 ms | ~15 ms | `SmartFacts` sorts the expenses once and answers every span with a binary search over running totals; the 30-day, weekday and history figures are computed once per run. |
| Overall-view analysis (5,000 expenses) | ~104 ms | ~10 ms | Same cause: it runs the report and savings rules too. |
| Large-expense alert, per evaluation | Sorted the whole ledger on every store change | Only expenses not seen before and dated in the last 3 days are judged | Fewer alerts on old synced rows as well. |
| Home widget refresh | Sorted every expense and income to find the four newest | Merges the first four of each (both lists are newest first) | |

Other changes with a performance side:

- Settings pages no longer stagger their rows in (`Reveal` per row).
- The tutorial overlay dims with one even-odd path (no blur, no
  `saveLayer`) and only ticks while the tutorial is on screen.
- Android widgets refresh themselves every six hours from saved data only
  (no app wake-up); the app pushes new data only when the ledger changes,
  debounced by 800 ms.

Left as is on purpose: the liquid-glass header, bottom bar and period
picker (by request), and a per-currency cache of `expensesFor` (it would
save little and every ledger mutation would have to drop it before reading).

Validation: `flutter analyze` clean; the whole suite passes, including a
test that checks the indexed spans against a plain scan of a random ledger.
Physical-device profiling (DevTools, profile mode) is still open: see
DEVICE_TEST_PLAN.md.

## Lighter surfaces (December 2026)

By request, blur and transparency were cut wherever they cost rendering time,
except in the header, bottom bar and period picker, which are unchanged. No
device profiling was done; these remove or shrink GPU work by construction.

| Surface | Before | After |
| --- | --- | --- |
| Bottom sheets | Live backdrop blur, saturation and lens over the sheet's area | Opaque `GlassContainer`, the solid card surface |
| Chart label | Live blur that moved with the finger | Opaque `GlassContainer` |
| Content cards | 80% fill, path clip, two shadows (light theme) | 92% fill, rounded-rectangle clip, one shadow |
| Page light field | Redrawn about 15 times a second, three full-page fills | About 5 times a second at the same drift speed, each fill limited to its light |

Left as is: the streak celebration blur and the chart line glow (by request),
and the guests' blur over
the Internet tab (it is the sign-in gate).

### Letting the screen rest

A repeating animation redraws the whole screen, blurred bars included, on
every refresh. These now leave the screen idle.

| Motion | Before | After |
| --- | --- | --- |
| Goal vessel wave (home, savings) | Every frame for as long as the page was open (300 of 300 frames in a widget test) | About nine seconds on arrival and on a new ratio, then rests |
| Balance card lean | Followed every sensor event, hand tremor included | Moves only past a small tremor band; repaints in its own layer |
| Profile wallet breath | Every frame, blurring the mouth again each time | Ten steps a second (`SlowClock`) |
| Widget refresh and comeback reminders at launch | With the first frame | Two seconds later, or at once if the app is left first |

Tried and dropped: one shared backdrop copy for the header and bottom bar
(`BackdropKey`). Under Impeller it visibly changed the bottom bar's glass.

Still open: the ledger lives in SharedPreferences, so it is read whole before
the first screen and its file is rewritten several times per save. Moving it to
a database is a separate change with a data migration.
