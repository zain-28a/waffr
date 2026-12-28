// GlassGovernor on synthetic frame timings: it complains only about heavy,
// repeated lag in frames that scrolled content under glass.

import 'dart:ui' show FrameTiming;

import 'package:flutter_test/flutter_test.dart';
import 'package:waffr/widgets/glass/glass_governor.dart';

import 'frame_timings.dart';

void main() {
  test('budget and slow limit follow the refresh rate', () {
    expect(GlassGovernor.frameBudget(60).inMicroseconds, 16667);
    expect(GlassGovernor.frameBudget(120).inMicroseconds, 8333);
    expect(GlassGovernor.frameBudget(0).inMicroseconds, 16667);
    expect(GlassGovernor.slowLimit(60).inMicroseconds, closeTo(25000, 1));
    // A 120 Hz phone that settles at 60 frames a second is not lagging.
    expect(GlassGovernor.slowLimit(120).inMicroseconds, 16667);
  });

  late FrameFeed feed;
  late GlassGovernor governor;
  setUp(() {
    feed = FrameFeed();
    governor = GlassGovernor();
  });

  GlassVerdict? run(
    int frames, {
    required double slowShare,
    double slowMs = 40,
    double rate = 60,
    bool scrolled = true,
  }) {
    final timings = feed.frames(frames, slowShare: slowShare, slowMs: slowMs);
    if (scrolled) {
      for (final FrameTiming timing in timings) {
        governor.markScrolled(timing.frameNumber);
      }
    }
    return governor.add(timings, rate);
  }

  test('two bad samples in a row step down, one is not enough', () {
    run(130, slowShare: 0, scrolled: false); // Warm-up.
    expect(run(120, slowShare: 0.5), isNull);
    expect(run(119, slowShare: 0.5), isNull);
    expect(run(1, slowShare: 1), GlassVerdict.stepDown);
  });

  test('a good sample passes, also after a bad one', () {
    run(130, slowShare: 0, scrolled: false);
    expect(run(120, slowShare: 0.5), isNull);
    expect(run(120, slowShare: 0.1), GlassVerdict.keep);
  });

  test('exactly a quarter of slow frames is still fine', () {
    run(130, slowShare: 0, scrolled: false);
    expect(run(120, slowShare: 0.25), GlassVerdict.keep);
  });

  test('slightly late frames are not lag', () {
    run(130, slowShare: 0, scrolled: false);
    expect(run(120, slowShare: 1, slowMs: 20), GlassVerdict.keep);
    governor.restart();
    run(130, slowShare: 0, scrolled: false);
    expect(run(120, slowShare: 1, slowMs: 14, rate: 120), GlassVerdict.keep);
  });

  test('warm-up frames and frames without scrolling are ignored', () {
    expect(run(119, slowShare: 1), isNull); // Inside the first 2 seconds.
    expect(run(400, slowShare: 1, scrolled: false), isNull);
    expect(run(120, slowShare: 0), GlassVerdict.keep);
  });

  test('restart drops late reports of the previous tier', () {
    run(130, slowShare: 0, scrolled: false);
    run(200, slowShare: 1);
    governor.restart(afterFrame: feed.last + 50);
    expect(run(50, slowShare: 1), isNull);
    run(130, slowShare: 0, scrolled: false);
    expect(run(120, slowShare: 0), GlassVerdict.keep);
  });
}
