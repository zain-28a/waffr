// A clock for slow ambient motion. An AnimationController draws a frame on
// every refresh of the screen; this ticks a few times a second instead, so a
// drift or a breath leaves the screen idle in between.

import 'dart:async';

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

/// Seconds of motion so far, advanced once per [step] while [running] is
/// true and the app is in the foreground. Pass it to a painter's `repaint`
/// or an [AnimatedBuilder].
class SlowClock extends ValueNotifier<double> with WidgetsBindingObserver {
  /// Time between two ticks.
  final Duration step;

  Timer? _timer;
  bool _running = false;

  /// Creates a stopped [SlowClock].
  SlowClock({required this.step}) : super(0) {
    WidgetsBinding.instance.addObserver(this);
  }

  /// Whether the owner wants the clock to run.
  bool get running => _running;
  set running(bool value) {
    _running = value;
    _sync();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) => _sync();

  void _sync() {
    final lifecycle = SchedulerBinding.instance.lifecycleState;
    final foreground =
        lifecycle == null || lifecycle == AppLifecycleState.resumed;
    if (_running && foreground) {
      _timer ??= Timer.periodic(
        step,
        (_) => value += step.inMicroseconds / Duration.microsecondsPerSecond,
      );
    } else {
      _timer?.cancel();
      _timer = null;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }
}
