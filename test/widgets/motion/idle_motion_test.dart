// Ambient motion lets the screen rest: the goal vessel's wave settles and
// starts again on a new ratio, the slow clock follows the app lifecycle, and
// the balance card ignores the tremor of a hand.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
// The platform interface comes with sensors_plus; only this fake needs it.
// ignore: depend_on_referenced_packages
import 'package:sensors_plus_platform_interface/sensors_plus_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:waffr/widgets/glass/tilt.dart';
import 'package:waffr/widgets/motion/liquid_vessel.dart';
import 'package:waffr/widgets/motion/slow_clock.dart';

class _FakeSensors extends SensorsPlatform {
  final StreamController<AccelerometerEvent> events =
      StreamController<AccelerometerEvent>.broadcast(sync: true);

  @override
  Stream<AccelerometerEvent> accelerometerEventStream({
    Duration samplingPeriod = SensorInterval.normalInterval,
  }) => events.stream;
}

void main() {
  testWidgets('the vessel wave rests and restarts on a new ratio', (
    tester,
  ) async {
    Widget view(double ratio) => MaterialApp(
      home: Center(
        child: LiquidVessel(
          ratio: ratio,
          color: Colors.green,
          track: Colors.grey,
        ),
      ),
    );
    await tester.pumpWidget(view(0.4));
    await tester.pump(const Duration(seconds: 1));
    expect(tester.binding.transientCallbackCount, greaterThan(0));
    await tester.pump(const Duration(seconds: 9));
    await tester.pump(const Duration(milliseconds: 100));
    expect(tester.binding.transientCallbackCount, 0);

    await tester.pumpWidget(view(0.6));
    await tester.pump(const Duration(seconds: 2));
    expect(tester.binding.transientCallbackCount, greaterThan(0));
    await tester.pumpAndSettle();
    expect(tester.binding.transientCallbackCount, 0);
  });

  testWidgets('the slow clock stops when told to and in the background', (
    tester,
  ) async {
    final clock = SlowClock(step: const Duration(milliseconds: 200));
    await tester.pump(const Duration(seconds: 1));
    expect(clock.value, 0);
    clock.running = true;
    await tester.pump(const Duration(seconds: 1));
    expect(clock.value, closeTo(1, 0.001));

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    await tester.pump(const Duration(seconds: 1));
    expect(clock.value, closeTo(1, 0.001));
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump(const Duration(seconds: 1));
    expect(clock.value, closeTo(2, 0.001));

    clock.running = false;
    await tester.pump(const Duration(seconds: 1));
    expect(clock.value, closeTo(2, 0.001));
    clock.dispose();
  });

  testWidgets('hand tremor does not move the card, a real lean does', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final original = SensorsPlatform.instance;
    final sensors = _FakeSensors();
    SensorsPlatform.instance = sensors;
    addTearDown(() {
      SensorsPlatform.instance = original;
      sensors.events.close();
    });
    var tilt = Offset.zero;
    await tester.pumpWidget(
      MaterialApp(
        home: TiltBuilder(
          builder: (context, value, _) {
            tilt = value;
            return const SizedBox(width: 200, height: 100);
          },
        ),
      ),
    );
    await tester.pump();
    void sense(double x) =>
        sensors.events.add(AccelerometerEvent(x, 5, 8, DateTime(2026)));

    for (var i = 0; i < 100; i++) {
      sense(i.isEven ? 0.08 : -0.08);
    }
    await tester.pump();
    expect(tilt, Offset.zero);

    for (var i = 0; i < 40; i++) {
      sense(-2);
    }
    await tester.pump();
    expect(tilt.dx, greaterThan(0.2));
    await tester.pumpWidget(const SizedBox());
  });
}
