// LiquidGlass in each tier: it draws its child in light and dark, filters
// the backdrop only when it should, and survives a change of tier.
//
// The lens needs Impeller, so the refraction tests are skipped in a plain
// run; `flutter test --enable-impeller test/widgets/glass` runs them too.

import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:waffr/core/theme/app_color.dart';
import 'package:waffr/widgets/containers/pinned_period_scroll_view.dart';
import 'package:waffr/widgets/glass/glass_quality.dart';
import 'package:waffr/widgets/glass/liquid_glass.dart';

import '../../helpers/store_harness.dart';
import '../../helpers/widget_harness.dart';

final bool _impeller = ui.ImageFilter.isShaderFilterSupported;

/// Backdrop filters in the composited frame.
List<BackdropFilterLayer> backdrops(WidgetTester tester) {
  final found = <BackdropFilterLayer>[];
  void visit(Layer? layer) {
    if (layer is BackdropFilterLayer) found.add(layer);
    if (layer is ContainerLayer) {
      for (var c = layer.firstChild; c != null; c = c.nextSibling) {
        visit(c);
      }
    }
  }

  visit(tester.binding.renderViews.first.debugLayer);
  return found;
}

void main() {
  final quality = GlassQualityController.instance;
  setUp(() async {
    await setUpStores();
  });
  tearDown(quality.resetCache);

  Widget page(
    Widget glass, {
    Brightness brightness = Brightness.light,
    bool settled = true,
  }) => wrapInApp(
    Scaffold(
      body: LiquidGlassScope(
        settled: settled,
        child: Center(child: glass),
      ),
    ),
    brightness: brightness,
  );
  const label = SizedBox(width: 200, height: 80, child: Text('زجاج'));

  for (final brightness in Brightness.values) {
    for (final setting in [
      GlassSetting.refractive,
      GlassSetting.frosted,
      GlassSetting.solid,
    ]) {
      testWidgets('${setting.name} shows its child in ${brightness.name}', (
        tester,
      ) async {
        await tester.runAsync(() async {
          await LiquidGlassShader.ensureLoaded();
          await quality.setSetting(setting);
        });
        await tester.pumpWidget(
          page(const LiquidGlass(child: label), brightness: brightness),
        );
        await tester.pump(const Duration(seconds: 1));
        expect(tester.takeException(), isNull);
        expect(find.text('زجاج'), findsOneWidget);
        final filters = backdrops(tester);
        expect(filters, hasLength(setting == GlassSetting.solid ? 0 : 1));
        if (filters.isNotEmpty) {
          expect(
            '${filters.single.filter}'.contains('shader'),
            setting == GlassSetting.refractive && _impeller,
          );
        }
        final fill = tester.widget<ColoredBox>(
          find
              .descendant(
                of: find.byType(LiquidGlass),
                matching: find.byType(ColoredBox),
              )
              .first,
        );
        final surface = brightness == Brightness.light
            ? AppColors.lightSurface
            : AppColors.darkSurface;
        expect(
          fill.color,
          surface.withValues(
            alpha: setting == GlassSetting.solid
                ? 1
                : GlassPreset.liquid.opacity,
          ),
        );
      });
    }
  }

  testWidgets('no backdrop filter with nothing under it or in a fade', (
    tester,
  ) async {
    final under = ValueNotifier<double>(0);
    addTearDown(under.dispose);
    final glass = LiquidGlass(underlay: under, child: label);
    await tester.pumpWidget(page(glass));
    expect(backdrops(tester), isEmpty);
    under.value = 0.1;
    await tester.pump();
    expect(backdrops(tester), hasLength(1));
    under.value = 0;
    await tester.pump();
    expect(backdrops(tester), isEmpty);
    under.value = 1;
    await tester.pumpWidget(page(glass, settled: false));
    expect(backdrops(tester), isEmpty);
  });

  testWidgets('changing tier keeps the state of the content', (tester) async {
    await tester.pumpWidget(
      page(const LiquidGlass(child: SizedBox(width: 200, child: TextField()))),
    );
    await tester.enterText(find.byType(TextField), '1500');
    for (final setting in GlassSetting.values.reversed) {
      await tester.runAsync(() => quality.setSetting(setting));
      await tester.pump();
      expect(find.text('1500'), findsOneWidget);
    }
  });

  testWidgets('the period selector filters only while scrolled over', (
    tester,
  ) async {
    usePhoneView(tester);
    await tester.pumpWidget(
      wrapInApp(
        Scaffold(
          body: PinnedPeriodScrollView(
            options: const ['أ', 'ب'],
            selected: 'أ',
            onSelected: (_) {},
            child: const SizedBox(height: 3000),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(backdrops(tester), isEmpty);
    await tester.drag(find.byType(CustomScrollView), const Offset(0, -300));
    await tester.pump();
    expect(backdrops(tester), hasLength(1));
    tester
        .state<ScrollableState>(find.byType(Scrollable).first)
        .position
        .jumpTo(0);
    await tester.pump();
    await tester.pump();
    expect(backdrops(tester), isEmpty);
  });

  testWidgets('a lens that throws while painting falls back to frosted', (
    tester,
  ) async {
    await tester.runAsync(LiquidGlassShader.ensureLoaded);
    final build = LiquidGlassShader.buildFilter;
    LiquidGlassShader.buildFilter = (_) => throw UnsupportedError('no lens');
    addTearDown(() => LiquidGlassShader.buildFilter = build);
    await tester.pumpWidget(page(const LiquidGlass(child: label)));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(quality.tier, GlassTier.frosted);
    expect(backdrops(tester), hasLength(1));
    expect(find.text('زجاج'), findsOneWidget);
    // Last test of the file: the failure lasts for the whole process.
  }, skip: !_impeller);
}
