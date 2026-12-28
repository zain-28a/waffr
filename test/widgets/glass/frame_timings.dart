// Synthetic FrameTiming data for the glass governor tests.

import 'dart:ui' show FrameTiming;

/// Makes numbered 60 Hz frames, continuing where the last call stopped.
class FrameFeed {
  int _next = 1;

  /// Number of the last frame made.
  int get last => _next - 1;

  /// [count] frames, of which the first [slowShare] take [slowMs] to raster
  /// and the rest 5 ms.
  List<FrameTiming> frames(
    int count, {
    required double slowShare,
    double slowMs = 40,
  }) => [
    for (var i = 0; i < count; i++)
      _frame(i < (count * slowShare).round() ? slowMs : 5),
  ];

  FrameTiming _frame(double rasterMs) {
    final number = _next++;
    final vsync = number * 16667;
    final raster = vsync + 2000;
    final finish = raster + (rasterMs * 1000).round();
    return FrameTiming(
      vsyncStart: vsync,
      buildStart: vsync,
      buildFinish: raster,
      rasterStart: raster,
      rasterFinish: finish,
      rasterFinishWallTime: finish,
      frameNumber: number,
    );
  }
}
