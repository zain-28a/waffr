// What the phone itself says that matters for glass and that Flutter does
// not report: battery saver, the iOS "reduce transparency" setting, and
// which phone and app build this is.

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// One reading of the phone's own switches.
@immutable
class GlassDeviceSignals {
  /// Battery saver (Android) or low power mode (iOS) is on.
  final bool powerSave;

  /// "Reduce transparency" is on. Android has no such setting.
  final bool reduceTransparency;

  /// Phone model, or null when unknown.
  final String? model;

  /// App version with its build number, or null when unknown.
  final String? appVersion;

  /// Creates a [GlassDeviceSignals].
  const GlassDeviceSignals({
    this.powerSave = false,
    this.reduceTransparency = false,
    this.model,
    this.appVersion,
  });

  static const MethodChannel _channel = MethodChannel('waffr/device_signals');

  /// Asks the platform. Everything is off or unknown where the channel does
  /// not exist (desktop, web, tests).
  static Future<GlassDeviceSignals> read() async {
    try {
      final map = await _channel.invokeMapMethod<String, Object?>('read');
      return GlassDeviceSignals(
        powerSave: map?['power_save'] == true,
        reduceTransparency: map?['reduce_transparency'] == true,
        model: map?['model'] as String?,
        appVersion: map?['app_version'] as String?,
      );
    } on MissingPluginException {
      return const GlassDeviceSignals();
    } on PlatformException {
      return const GlassDeviceSignals();
    }
  }
}
