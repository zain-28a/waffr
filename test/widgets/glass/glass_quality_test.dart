// GlassQualityController: which tier wins for every mix of setting, shader
// support and accessibility, and what the governor's result does to it.

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' show AppLifecycleState;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:waffr/widgets/glass/glass_device_signals.dart';
import 'package:waffr/widgets/glass/glass_quality.dart';

import '../../helpers/store_harness.dart';
import 'frame_timings.dart';

void main() {
  group('resolveGlassTier', () {
    for (final setting in GlassSetting.values) {
      for (final supported in [true, false]) {
        for (final contrast in [true, false]) {
          for (final reduce in [true, false]) {
            for (final governed in GlassTier.values) {
              final best = supported ? GlassTier.refractive : GlassTier.frosted;
              final expected = switch (setting) {
                GlassSetting.refractive => best,
                GlassSetting.frosted => GlassTier.frosted,
                GlassSetting.solid => GlassTier.solid,
                GlassSetting.automatic when contrast || reduce =>
                  GlassTier.solid,
                GlassSetting.automatic when governed == GlassTier.refractive =>
                  best,
                GlassSetting.automatic => governed,
              };
              test('${setting.name}, shader $supported, contrast $contrast, '
                  'reduce $reduce, governed ${governed.name} '
                  'is ${expected.name}', () {
                expect(
                  resolveGlassTier(
                    setting: setting,
                    shaderSupported: supported,
                    highContrast: contrast,
                    reduceTransparency: reduce,
                    governed: governed,
                  ),
                  expected,
                );
              });
            }
          }
        }
      }
    }
  });

  group('controller', () {
    late SharedPreferences prefs;
    late GlassDeviceSignals signals;
    late bool contrast;
    late FrameFeed feed;

    setUp(() async {
      prefs = await setUpStores();
      signals = const GlassDeviceSignals(model: 'A', appVersion: '1.0+1');
      contrast = false;
      feed = FrameFeed();
    });

    Future<GlassQualityController> launch({bool shader = true}) async {
      final quality = GlassQualityController(
        shaderSupported: () => shader,
        highContrast: () => contrast,
        readSignals: () async => signals,
        refreshRate: () => 60,
        governorEnabled: true,
      );
      addTearDown(quality.dispose);
      await quality.start();
      quality.surfaceShown();
      return quality;
    }

    /// Warm-up, then [windows] samples with [slowShare] slow frames.
    void scroll(
      GlassQualityController quality, {
      required double slowShare,
      int windows = 2,
    }) {
      quality.onTimings(feed.frames(130, slowShare: 0));
      for (var i = 0; i < windows; i++) {
        final timings = feed.frames(120, slowShare: slowShare);
        for (final timing in timings) {
          quality.governor.markScrolled(timing.frameNumber);
        }
        quality.onTimings(timings);
      }
    }

    test('starts with the best glass and keeps it on a good phone', () async {
      final quality = await launch();
      expect(quality.tier, GlassTier.refractive);
      scroll(quality, slowShare: 0.1, windows: 1);
      expect(quality.tier, GlassTier.refractive);
      expect(quality.isSampling, isFalse);
      await pumpEventQueue();
      final again = await launch();
      expect(again.isSampling, isFalse, reason: 'tested already');
    });

    test('heavy lag steps down one tier at a time, never up', () async {
      final quality = await launch();
      final seen = <GlassTier>[];
      quality.addListener(() => seen.add(quality.tier));
      scroll(quality, slowShare: 0.6);
      expect(quality.tier, GlassTier.frosted);
      scroll(quality, slowShare: 0.6);
      expect(quality.tier, GlassTier.solid);
      expect(quality.isSampling, isFalse);
      scroll(quality, slowShare: 0);
      expect(quality.tier, GlassTier.solid);
      expect(seen, [GlassTier.frosted, GlassTier.solid]);
    });

    test('without shaders the first step is frosted to solid', () async {
      final quality = await launch(shader: false);
      expect(quality.tier, GlassTier.frosted);
      scroll(quality, slowShare: 0.6);
      expect(quality.tier, GlassTier.solid);
    });

    test(
      'the result is reloaded, and testing continues where it was',
      () async {
        scroll(await launch(), slowShare: 0.6);
        await pumpEventQueue();
        expect(prefs.getStringList(GlassQualityController.resultKey), [
          '1.0+1',
          'A',
          'frosted',
          'testing',
        ]);
        final next = await launch();
        expect(next.tier, GlassTier.frosted);
        expect(next.isSampling, isTrue);
        scroll(next, slowShare: 0, windows: 1);
        await pumpEventQueue();
        final last = await launch();
        expect(last.tier, GlassTier.frosted);
        expect(last.isSampling, isFalse);
      },
    );

    test('an app update or another phone tests again', () async {
      scroll(await launch(), slowShare: 0.6);
      await pumpEventQueue();
      signals = const GlassDeviceSignals(model: 'A', appVersion: '1.1+2');
      final updated = await launch();
      expect(updated.tier, GlassTier.refractive);
      expect(updated.isSampling, isTrue);
      signals = const GlassDeviceSignals(model: 'B', appVersion: '1.0+1');
      expect((await launch()).tier, GlassTier.refractive);
    });

    test('battery saver alone changes nothing; lag under it is not '
        'remembered', () async {
      signals = const GlassDeviceSignals(
        powerSave: true,
        model: 'A',
        appVersion: '1.0+1',
      );
      final quality = await launch();
      expect(quality.tier, GlassTier.refractive);
      scroll(quality, slowShare: 0.6);
      expect(quality.tier, GlassTier.frosted);
      signals = const GlassDeviceSignals(model: 'A', appVersion: '1.0+1');
      await quality.refreshSignals();
      expect(quality.tier, GlassTier.frosted, reason: 'no step up');
      scroll(quality, slowShare: 0, windows: 1);
      await pumpEventQueue();
      expect(prefs.getStringList(GlassQualityController.resultKey), isNull);
    });

    test('a manual choice is saved and is not judged', () async {
      final quality = await launch();
      await quality.setSetting(GlassSetting.refractive);
      expect(quality.isSampling, isFalse);
      contrast = true;
      expect(quality.tier, GlassTier.refractive);
      expect((await launch()).setting, GlassSetting.refractive);
      await quality.setSetting(GlassSetting.automatic);
      expect(quality.tier, GlassTier.solid);
      expect(quality.isSampling, isFalse);
    });

    test(
      'accessibility changes apply at once and when the app returns',
      () async {
        final quality = await launch();
        var changes = 0;
        quality.addListener(() => changes++);
        contrast = true;
        quality.didChangeAccessibilityFeatures();
        expect(changes, 1);
        expect(quality.tier, GlassTier.solid);
        contrast = false;
        quality.didChangeAccessibilityFeatures();
        signals = const GlassDeviceSignals(
          reduceTransparency: true,
          model: 'A',
          appVersion: '1.0+1',
        );
        quality.didChangeAppLifecycleState(AppLifecycleState.resumed);
        await pumpEventQueue();
        expect(quality.tier, GlassTier.solid);
      },
    );

    testWidgets('a shader that fails turns refraction off for good', (
      tester,
    ) async {
      final quality = GlassQualityController(
        shaderSupported: () => true,
        highContrast: () => false,
      );
      addTearDown(quality.dispose);
      var changes = 0;
      quality.addListener(() => changes++);
      quality.reportShaderFailure('boom');
      quality.reportShaderFailure('boom');
      expect(quality.canRefract, isFalse);
      expect(quality.tier, GlassTier.frosted);
      await tester.pump();
      expect(changes, 1);
    });
  });

  test('signals come from the platform, or are all off without it', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    expect((await GlassDeviceSignals.read()).appVersion, isNull);
    const channel = MethodChannel('waffr/device_signals');
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(
      channel,
      (call) async => {
        'power_save': true,
        'reduce_transparency': true,
        'model': 'M',
        'app_version': '2+3',
      },
    );
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    final read = await GlassDeviceSignals.read();
    expect(read.powerSave && read.reduceTransparency, isTrue);
    expect((read.model, read.appVersion), ('M', '2+3'));
  });
}
