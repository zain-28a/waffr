# lib/widgets/glass

The glass material and the light it bends. Glass is for chrome that floats
over content (header, bottom bar, selectors). Sheets, chart labels and content
cards use the solid `GlassContainer`, so money is always read on a plain
surface.

| File | Contents |
| --- | --- |
| `liquid_glass.dart` | `LiquidGlass` (the one live glass surface), `GlassPreset` (`crystal`, `liquid`, `frosted`), `LiquidGlassScope` (pause backdrop filters under a fading subtree), `LiquidGlassShader` (loads the lens program once). |
| `glass_quality.dart` | `GlassTier`, `GlassSetting`, `resolveGlassTier`, `GlassQualityController` (picks the tier, saves the setting and the test result) and `GlassQualityScope` (hands it to every `LiquidGlass`, mounted in `MaterialApp.builder`). |
| `glass_governor.dart` | `GlassGovernor`: judges raster times of scrolled frames. All thresholds are constants here. |
| `glass_device_signals.dart` | `GlassDeviceSignals`: battery saver, iOS reduce transparency, phone model and app version over the `waffr/device_signals` channel. |
| `glass_underlay.dart` | `GlassScrollWatch` and `glassCover`: how much content is under a bar. `kNothingUnderGlass` for headers of pushed pages. |
| `aurora_backdrop.dart` | `AuroraBackdrop` (slow soft green lights behind a page, redrawn about five times a second) and `AuroraPage` (a page body on that backdrop). |
| `tilt.dart` | `TiltBuilder` (a spring-smoothed lean from touch and the accelerometer) and `TiltSettings` (the "follow the phone" switch, kept in prefs). Apply the lean as the outermost transform of the surface, outside its clip and shadow, so the whole object turns and no edge is left behind. |

How the glass is built, back to front: the lens, which displaces the
backdrop along the outline; blur and saturation of the bent backdrop; a thin
surface tint; rim light and sheen; then the child, which is never distorted.

- **The lens** is `shaders/liquid_glass.frag`, run as an
  `ImageFilter.shader` on the backdrop (Impeller only). The displacement
  follows the shape: the rounded-rect signed distance gives how far a pixel
  is from the outline and which way the outline faces. In a band along the
  outline (`GlassPreset.thickness` deep) each pixel shows the backdrop from
  further in: `GlassPreset.refraction` pixels at the outline, easing to
  nothing where the band ends. The flat middle is untouched. One texture
  read per pixel; no color fringe.
- **Smooth corners.** Inside the band the lens follows a shape whose corners
  are at least as round as the band is deep, so the direction of the shift
  never jumps along a corner's diagonal.
- **Order.** The lens runs before the blur. The other way round it would
  stretch the blur's low-resolution image, which shows as steps at the rim.
- **Tuning.** Keep `refraction` at about two thirds of `thickness` or less;
  more folds the backdrop over itself at the rim. How visible the bend is
  depends on the rest of the preset: clear under light blur and a thin tint
  (bars and pills), faint under heavy frost and a near-opaque tint.
- **Tiers.** `refractive` is the lens. `frosted` is a plain blur of the same
  sigma with no lens or saturation. `solid` is the opaque surface color with
  no backdrop filter. Shape, tint color, rim and sheen are the same in all
  three, and the widget tree too, so a change of tier keeps the content's
  state.
- **Who picks.** A manual choice in Settings wins; without shader support
  (other renderers, web, a shader that throws) refractive becomes frosted.
  Automatic goes solid for high contrast or reduce transparency, and
  otherwise starts refractive and only steps down when the phone lags badly.
- **Governor.** Runs in automatic, in profile and release builds. After a
  2 second warm-up it samples 120 frames that scrolled content under glass. A
  frame is slow over 1.5 frame budgets, and never under 16.67 ms. Two samples
  in a row with more than 25% slow frames step down one tier; one good sample
  ends the test. It never steps up in a session. The result is kept with the
  app version and phone model, and tested again when either changes. Battery
  saver does not lower the glass; a step down while it is on is not saved.
  `rasterDuration` is raster thread time, not GPU time, so a phone limited by
  its GPU can lag without tripping it.
- **Cost.** Pass `underlay` for a bar that content scrolls under: at 0 the
  backdrop filter is not drawn at all. Never animate the blur sigma, and
  never fade glass with `Opacity`; wrap the fade in a `LiquidGlassScope`.
- **Position.** The lens works in screen pixels, so it is only exact while
  the surface is settled. `LiquidGlass` fades refraction out while its route
  animates or a `LiquidGlassScope` says so, and a frame callback repaints a
  lens whose place on screen changed without a repaint.
- **Edges.** `bleed` pushes the optical outline past the widget on sides
  attached to a screen edge: the header has no top bezel, a sheet no bottom
  one.

Do not stack glass on glass, and do not put body text on the `liquid` or
`crystal` presets; use `frosted` for anything with text on it.

Tests: `test/widgets/containers/glass_sheet_keypad_test.dart` covers the
sheet, which uses `GlassContainer`; `test/widgets/glass/` covers the tiers, the
controller and the governor. Flutter's test renderer has no shader filters
unless tests run with `--enable-impeller`, so widget tests normally exercise
the frosted tier.
