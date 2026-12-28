// Tells glass chrome how much content is scrolled under it, so a bar with
// nothing beneath it can skip its backdrop filter altogether.

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:waffr/widgets/glass/glass_quality.dart';

/// For glass that never has content under it (headers of pushed pages).
const ValueListenable<double> kNothingUnderGlass = AlwaysStoppedAnimation(0);

/// Scroll distance over which the glass eases to its full effect.
const double _ramp = 24;

/// 0 with nothing under the glass, 1 once [pixels] of content have passed
/// far enough beneath it.
double glassCover(double pixels) => (pixels / _ramp).clamp(0.0, 1.0);

/// Reports the vertical scroll position of the page in [child], including
/// size changes without a scroll, and tells the quality governor which
/// frames moved content under glass.
class GlassScrollWatch extends StatelessWidget {
  /// Called with the page's current metrics.
  final ValueChanged<ScrollMetrics> onMetrics;

  /// The page; its outermost vertical scroll view is the one watched.
  final Widget child;

  /// Creates a [GlassScrollWatch].
  const GlassScrollWatch({
    super.key,
    required this.onMetrics,
    required this.child,
  });

  bool _onNotification(
    GlassQualityController quality,
    Notification notification,
  ) {
    if (notification is ScrollUpdateNotification) {
      final metrics = notification.metrics;
      if (notification.depth != 0 || metrics.axis != Axis.vertical) {
        return false;
      }
      onMetrics(metrics);
      if (metrics.extentBefore > 0 || metrics.extentAfter > 0) {
        quality.noteScrollUnderGlass();
      }
    } else if (notification is ScrollMetricsNotification) {
      if (notification.depth == 0 &&
          notification.metrics.axis == Axis.vertical) {
        onMetrics(notification.metrics);
      }
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final quality = GlassQualityScope.of(context);
    return NotificationListener<Notification>(
      onNotification: (notification) => _onNotification(quality, notification),
      child: child,
    );
  }
}
