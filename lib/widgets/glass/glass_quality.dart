// Which glass this phone gets. Three tiers (refractive, frosted, solid), one
// place that picks between them, and the scope that hands the choice to every
// LiquidGlass. The runtime check itself is in glass_governor.dart.

import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:waffr/core/prefs/app_prefs.dart';
import 'package:waffr/widgets/glass/glass_device_signals.dart';
import 'package:waffr/widgets/glass/glass_governor.dart';

/// How a glass surface is drawn, best first.
enum GlassTier {
  /// The lens shader: the backdrop bends along the edge.
  refractive,

  /// Plain backdrop blur under the same tint and light.
  frosted,

  /// Opaque surface color under the same light; no backdrop filter.
  solid,
}

/// The user's choice in Settings.
enum GlassSetting {
  /// The app decides ([GlassQualityController]).
  automatic,

  /// Always the lens, where the phone supports it.
  refractive,

  /// Always plain blur.
  frosted,

  /// Never translucent.
  solid,
}

/// Picks the tier. A manual [setting] wins; only missing shader support can
/// lower it. Automatic goes solid for accessibility, and otherwise uses the
/// tier the governor has settled on ([governed]).
///
/// Battery saver does not lower the tier by itself: glass only gets simpler
/// when the phone really lags.
GlassTier resolveGlassTier({
  required GlassSetting setting,
  required bool shaderSupported,
  required bool highContrast,
  required bool reduceTransparency,
  required GlassTier governed,
}) {
  final wanted = switch (setting) {
    GlassSetting.refractive => GlassTier.refractive,
    GlassSetting.frosted => GlassTier.frosted,
    GlassSetting.solid => GlassTier.solid,
    GlassSetting.automatic =>
      highContrast || reduceTransparency ? GlassTier.solid : governed,
  };
  return wanted == GlassTier.refractive && !shaderSupported
      ? GlassTier.frosted
      : wanted;
}

/// Holds the setting, the phone's signals and the governor's result, and
/// notifies when the tier changes.
///
/// The governor's result is kept in prefs with the app version and phone
/// model (a backup can carry prefs to another phone), so each phone is tested
/// again after an app update. None of this is synced.
class GlassQualityController extends ChangeNotifier
    with WidgetsBindingObserver {
  /// Creates a controller. The parameters replace the platform in tests.
  GlassQualityController({
    bool Function()? shaderSupported,
    bool Function()? highContrast,
    Future<GlassDeviceSignals> Function()? readSignals,
    double Function()? refreshRate,
    this._governorEnabled = !kDebugMode,
  }) : _shaderSupported = shaderSupported ?? _platformShaders,
       _highContrast = highContrast ?? _platformHighContrast,
       _readSignals = readSignals ?? GlassDeviceSignals.read,
       _refreshRate = refreshRate ?? _platformRefreshRate;

  /// The app-wide controller.
  static final GlassQualityController instance = GlassQualityController();

  /// Prefs key of [setting].
  static const String settingKey = 'glass_quality';

  /// Prefs key of the governor's result: app version, model, tier, and
  /// whether that tier has been tested.
  static const String resultKey = 'glass_auto_result';

  static bool _platformShaders() =>
      !kIsWeb && ui.ImageFilter.isShaderFilterSupported;

  static bool _platformHighContrast() =>
      ui.PlatformDispatcher.instance.accessibilityFeatures.highContrast;

  static double _platformRefreshRate() =>
      ui.PlatformDispatcher.instance.views.firstOrNull?.display.refreshRate ??
      60;

  final bool Function() _shaderSupported;
  final bool Function() _highContrast;
  final Future<GlassDeviceSignals> Function() _readSignals;
  final double Function() _refreshRate;

  /// Debug frames are far slower than release ones, so nothing is judged
  /// there.
  final bool _governorEnabled;

  final GlassGovernor _governor = GlassGovernor();

  GlassSetting _setting = GlassSetting.automatic;
  GlassTier _governed = GlassTier.refractive;
  bool _tested = false;
  bool _shaderFailed = false;
  GlassDeviceSignals? _signals;

  /// A step down under battery saver says little about the phone at full
  /// speed: it holds for this session and is not saved.
  bool _sessionOnly = false;

  Future<void>? _starting;
  int _surfaces = 0;
  bool _listening = false;
  bool _marking = false;
  bool _disposed = false;
  late GlassTier _lastTier = tier;

  /// The user's choice.
  GlassSetting get setting => _setting;

  /// True when the lens can run on this phone.
  bool get canRefract => !_shaderFailed && _shaderSupported();

  /// The tier every glass surface uses now.
  GlassTier get tier => resolveGlassTier(
    setting: _setting,
    shaderSupported: canRefract,
    highContrast: _highContrast(),
    reduceTransparency: _signals?.reduceTransparency ?? false,
    governed: _governed,
  );

  /// Reads the saved choice and the phone's signals; called once at launch.
  Future<void> start() => _starting ??= _start();

  Future<void> _start() async {
    WidgetsBinding.instance.addObserver(this);
    final cached = AppPrefs.cached;
    final prefs = cached ?? await AppPrefs.instance;
    _setting =
        GlassSetting.values.asNameMap()[prefs.getString(settingKey)] ??
        GlassSetting.automatic;
    // Used for the first frames already; dropped below if it turns out to
    // be from another app version or phone.
    final saved = prefs.getStringList(resultKey);
    final savedTier = saved?.length == 4
        ? GlassTier.values.asNameMap()[saved![2]]
        : null;
    if (savedTier != null) {
      _governed = savedTier;
      _tested = saved![3] == 'tested';
    }
    _changed();

    final signals = await _readSignals();
    if (_disposed) return;
    if (savedTier != null &&
        signals.appVersion != null &&
        (saved![0] != signals.appVersion ||
            saved[1] != (signals.model ?? ''))) {
      _governed = GlassTier.refractive;
      _tested = false;
    }
    _signals = signals;
    _changed();
  }

  /// Reads the phone's signals again; they can change while the app is away.
  Future<void> refreshSignals() async {
    if (_signals == null) return;
    final signals = await _readSignals();
    if (_disposed) return;
    final powerChanged = signals.powerSave != _signals!.powerSave;
    _signals = signals;
    // Do not judge frames from before and after the switch together.
    if (powerChanged) _restartGovernor();
    _changed();
  }

  /// Applies and saves the user's choice.
  Future<void> setSetting(GlassSetting value) async {
    if (_setting == value) return;
    _setting = value;
    _changed();
    final prefs = await AppPrefs.instance;
    await prefs.setString(settingKey, value.name);
  }

  /// After a local data wipe the setting is automatic again. The tier found
  /// for this phone stays for the session; the next launch tests again.
  void resetCache() {
    _setting = GlassSetting.automatic;
    _changed();
  }

  /// The lens could not be loaded or built: no refraction from here on.
  /// Safe to call while painting.
  void reportShaderFailure(Object error) {
    if (_shaderFailed) return;
    _shaderFailed = true;
    debugPrint('Liquid glass shader unavailable: $error');
    SchedulerBinding.instance
      ..addPostFrameCallback((_) => _changed())
      ..ensureVisualUpdate();
  }

  /// A glass surface came on screen.
  void surfaceShown() {
    _surfaces++;
    _syncGovernor();
  }

  /// A glass surface left the screen.
  void surfaceHidden() {
    _surfaces--;
    _syncGovernor();
  }

  /// Content moved under glass; the frame that shows it will be sampled.
  void noteScrollUnderGlass() {
    if (!_listening || _marking) return;
    _marking = true;
    SchedulerBinding.instance.addPostFrameCallback((_) {
      _marking = false;
      if (_listening) _governor.markScrolled(_frameNumber);
    });
  }

  static int get _frameNumber =>
      ui.PlatformDispatcher.instance.frameData.frameNumber;

  /// Test access to the scroll marks, which need real frame numbers.
  @visibleForTesting
  GlassGovernor get governor => _governor;

  /// True while frames are being judged.
  @visibleForTesting
  bool get isSampling => _listening;

  /// Feeds reported frames to the governor. The engine calls it.
  @visibleForTesting
  void onTimings(List<ui.FrameTiming> timings) {
    if (!_listening) return;
    switch (_governor.add(timings, _refreshRate())) {
      case null:
        return;
      case GlassVerdict.keep:
        _tested = true;
      case GlassVerdict.stepDown:
        // From the tier on screen, which support may already have lowered.
        _governed = GlassTier.values[tier.index + 1];
        _tested = _governed == GlassTier.solid;
        if (_signals!.powerSave) _sessionOnly = true;
        _restartGovernor();
    }
    unawaited(_saveResult());
    _changed();
  }

  void _restartGovernor() => _governor.restart(afterFrame: _frameNumber);

  Future<void> _saveResult() async {
    final signals = _signals!;
    final version = signals.appVersion;
    if (_sessionOnly || signals.powerSave || version == null) return;
    final result = [
      version,
      signals.model ?? '',
      _governed.name,
      _tested ? 'tested' : 'testing',
    ];
    final prefs = await AppPrefs.instance;
    await prefs.setStringList(resultKey, result);
  }

  /// Listens to frame timings only while there is something to find out.
  void _syncGovernor() {
    final wanted =
        _governorEnabled &&
        !_disposed &&
        _signals != null &&
        !_tested &&
        _surfaces > 0 &&
        _setting == GlassSetting.automatic &&
        tier != GlassTier.solid;
    if (wanted == _listening) return;
    _listening = wanted;
    if (wanted) {
      _restartGovernor();
      SchedulerBinding.instance.addTimingsCallback(onTimings);
    } else {
      SchedulerBinding.instance.removeTimingsCallback(onTimings);
    }
  }

  void _changed() {
    if (_disposed) return;
    _syncGovernor();
    _lastTier = tier;
    notifyListeners();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(refreshSignals());
  }

  @override
  void didChangeAccessibilityFeatures() {
    if (tier != _lastTier) _changed();
  }

  @override
  void dispose() {
    _disposed = true;
    _syncGovernor();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}

/// Provides the [GlassQualityController] near the app root; glass below it
/// redraws when the tier changes.
class GlassQualityScope extends InheritedNotifier<GlassQualityController> {
  /// Creates a [GlassQualityScope].
  const GlassQualityScope({
    super.key,
    required GlassQualityController controller,
    required super.child,
  }) : super(notifier: controller);

  /// The controller above [context], or the app-wide one.
  static GlassQualityController of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<GlassQualityScope>()
          ?.notifier ??
      GlassQualityController.instance;

  /// The tier to draw at [context].
  static GlassTier tierOf(BuildContext context) => of(context).tier;
}
