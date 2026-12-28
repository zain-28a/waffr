// The runtime check behind the automatic glass setting: watches how long
// frames take to raster while content scrolls under glass, and says when the
// phone is clearly struggling. Pure logic over FrameTiming data; the
// controller in glass_quality.dart feeds it and acts on the verdict.

import 'dart:math' as math;
import 'dart:ui' show FramePhase, FrameTiming;

/// What [GlassGovernor] concluded about the tier on screen.
enum GlassVerdict {
  /// The phone draws this tier well enough; stop testing.
  keep,

  /// The phone lags badly and repeatedly; use a cheaper tier.
  stepDown,
}

/// Judges one glass tier from the raster times of scrolled frames.
///
/// Deliberately slow to complain, because a lower tier changes the design: a
/// few late frames, or a 120 Hz phone that settles at 60, are not enough.
/// The numbers are starting points to be tuned on a real mid-range phone.
class GlassGovernor {
  /// Frames in this first stretch are ignored (shaders and caches warm up).
  static const Duration warmUp = Duration(seconds: 2);

  /// Scrolled frames in one sample.
  static const int window = 120;

  /// A sample is bad when more than this share of its frames is slow.
  static const double slowShare = 0.25;

  /// Bad samples in a row needed to step down; one good sample passes.
  static const int badWindows = 2;

  /// A frame is slow when it takes this many times the frame budget...
  static const double slowFactor = 1.5;

  /// ...and also misses 60 frames a second, whatever the display runs at.
  static const Duration slowFloor = Duration(microseconds: 16667);

  final Set<int> _scrolled = {};
  int _ignoreUpTo = -1;
  int? _firstVsync;
  int _sampled = 0;
  int _slow = 0;
  int _bad = 0;

  /// Time one frame has at [refreshRate] (16.67 ms at 60 Hz, 8.33 at 120).
  static Duration frameBudget(double refreshRate) {
    final rate = refreshRate.isFinite && refreshRate >= 1 ? refreshRate : 60.0;
    return Duration(microseconds: (1000000 / rate).round());
  }

  /// Raster time above which a frame counts as slow at [refreshRate].
  static Duration slowLimit(double refreshRate) {
    final budget = frameBudget(refreshRate).inMicroseconds * slowFactor;
    return Duration(
      microseconds: math.max(budget.round(), slowFloor.inMicroseconds),
    );
  }

  /// Starts over with a new warm-up. Frames up to [afterFrame] belong to
  /// what was on screen before and are ignored when they are reported.
  void restart({int afterFrame = -1}) {
    _scrolled.clear();
    _ignoreUpTo = afterFrame;
    _firstVsync = null;
    _sampled = _slow = _bad = 0;
  }

  /// Frame [frameNumber] moved content under a glass surface.
  void markScrolled(int frameNumber) {
    if (frameNumber >= 0) _scrolled.add(frameNumber);
  }

  /// Takes a batch of reported frames, oldest first. Null while undecided.
  GlassVerdict? add(Iterable<FrameTiming> timings, double refreshRate) {
    final limit = slowLimit(refreshRate);
    for (final timing in timings) {
      if (timing.frameNumber <= _ignoreUpTo) continue;
      final vsync = timing.timestampInMicroseconds(FramePhase.vsyncStart);
      final first = _firstVsync ??= vsync;
      final scrolled = _scrolled.remove(timing.frameNumber);
      if (!scrolled || vsync - first < warmUp.inMicroseconds) continue;

      _sampled++;
      if (timing.rasterDuration > limit) _slow++;
      if (_sampled < window) continue;

      final bad = _slow > window * slowShare;
      _sampled = _slow = 0;
      if (!bad) return GlassVerdict.keep;
      if (++_bad >= badWindows) return GlassVerdict.stepDown;
    }
    return null;
  }
}
