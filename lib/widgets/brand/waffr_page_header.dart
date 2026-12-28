// Shared top app bar for the shell and settings-style screens.
import 'package:waffr/core/theme/app_icons.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:waffr/core/theme/app_palette.dart';
import 'package:waffr/widgets/glass/glass_underlay.dart';
import 'package:waffr/widgets/glass/liquid_glass.dart';

/// Fixed-height liquid-glass page header. [elevated] thickens the glass
/// while content is scrolled beneath it.
class WaffrPageHeader extends StatelessWidget implements PreferredSizeWidget {
  /// Header height without the status bar.
  static const double height = 68;

  /// Title widget (usually text or the logo).
  final Widget title;

  /// Optional widget at the start (back arrow).
  final Widget? leading;

  /// Space kept for [leading].
  final double leadingWidth;

  /// Center the title instead of starting it after [leading].
  final bool centerTitle;

  /// Optional widget pinned to the exact middle of the bar (the shell's
  /// logo), independent of [leading] and [title].
  final Widget? center;

  /// When true the header casts its scroll shadow.
  final ValueListenable<bool>? elevated;

  /// Pad for the status bar.
  final bool applySafeArea;

  /// How much of the page is scrolled under the glass. By default nothing
  /// ever is: pages below a header end at its edge. Only the shell's pages
  /// pass beneath it.
  final ValueListenable<double> underlay;

  /// Creates a [WaffrPageHeader].
  const WaffrPageHeader({
    super.key,
    required this.title,
    this.leading,
    this.leadingWidth = 48,
    this.centerTitle = false,
    this.center,
    this.elevated,
    this.applySafeArea = true,
    this.underlay = kNothingUnderGlass,
  });

  @override
  Size get preferredSize => const Size.fromHeight(height);

  @override
  Widget build(BuildContext context) {
    if (elevated == null) {
      return _HeaderChrome(
        title: title,
        leading: leading,
        leadingWidth: leadingWidth,
        centerTitle: centerTitle,
        center: center,
        elevated: false,
        applySafeArea: applySafeArea,
        underlay: underlay,
      );
    }

    return ValueListenableBuilder<bool>(
      valueListenable: elevated!,
      builder: (context, isElevated, _) {
        return _HeaderChrome(
          title: title,
          leading: leading,
          leadingWidth: leadingWidth,
          centerTitle: centerTitle,
          center: center,
          elevated: isElevated,
          applySafeArea: applySafeArea,
          underlay: underlay,
        );
      },
    );
  }
}

/// Header of every pushed screen: back arrow and centered title. Use this
/// instead of building a [WaffrPageHeader] by hand so all screens match.
class WaffrBackHeader extends StatelessWidget implements PreferredSizeWidget {
  /// Centered title text.
  final String title;

  /// Defaults to popping the current route.
  final VoidCallback? onBack;

  /// False disables the back arrow (e.g. while a request is running).
  final bool enabled;

  /// False hides the back arrow on the first screen of a flow.
  final bool showBack;

  /// When true the header casts its scroll shadow.
  final ValueListenable<bool>? elevated;

  /// Pad for the status bar.
  final bool applySafeArea;

  /// Creates a [WaffrBackHeader].
  const WaffrBackHeader({
    super.key,
    required this.title,
    this.onBack,
    this.enabled = true,
    this.showBack = true,
    this.elevated,
    this.applySafeArea = true,
  });

  @override
  Size get preferredSize => const Size.fromHeight(WaffrPageHeader.height);

  @override
  Widget build(BuildContext context) {
    final palette = AppPalette.of(context);
    final textPrimary = palette.textPrimary;

    return WaffrPageHeader(
      centerTitle: true,
      elevated: elevated,
      applySafeArea: applySafeArea,
      leading: showBack
          ? IconButton(
              tooltip: 'رجوع',
              icon: Icon(AppIcons.chevronForward, color: textPrimary),
              onPressed: enabled
                  ? (onBack ?? () => Navigator.of(context).maybePop())
                  : null,
            )
          : null,
      title: Text(
        title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.headlineSmall,
      ),
    );
  }
}

/// Glass bar chrome and title/leading layout.
class _HeaderChrome extends StatelessWidget {
  final Widget title;
  final Widget? leading;
  final double leadingWidth;
  final bool centerTitle;
  final Widget? center;
  final bool elevated;
  final bool applySafeArea;
  final ValueListenable<double> underlay;

  const _HeaderChrome({
    required this.title,
    required this.leading,
    required this.leadingWidth,
    required this.centerTitle,
    required this.center,
    required this.elevated,
    required this.applySafeArea,
    required this.underlay,
  });

  /// A little more frost than floating pills: titles and the status bar
  /// icons must stay readable over anything that scrolls beneath.
  static const GlassPreset _resting = GlassPreset(
    blur: 12,
    refraction: 34,
    thickness: 48,
    opacity: 0.26,
    saturation: 1.4,
    specular: 0.8,
  );

  static const GlassPreset _raised = GlassPreset(
    blur: 14,
    refraction: 34,
    thickness: 48,
    opacity: 0.4,
    saturation: 1.4,
    specular: 0.8,
  );

  @override
  Widget build(BuildContext context) {
    // A glass bar hanging from the top edge: only its bottom edge and
    // corners are optical, the rest continues past the screen.
    return LiquidGlass(
      radius: const BorderRadius.vertical(bottom: Radius.circular(26)),
      bleed: const EdgeInsets.only(top: 96),
      preset: elevated ? _raised : _resting,
      light: const Alignment(-0.4, 1),
      underlay: underlay,
      child: SizedBox(
        width: double.infinity,
        child: applySafeArea ? SafeArea(bottom: false, child: _bar) : _bar,
      ),
    );
  }

  Widget get _bar {
    final row = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Row(
        children: [
          SizedBox(width: leadingWidth, child: leading),
          Expanded(
            child: centerTitle
                ? Center(child: title)
                : Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: Padding(
                      padding: const EdgeInsetsDirectional.only(end: 12),
                      child: title,
                    ),
                  ),
          ),
          if (centerTitle) SizedBox(width: leadingWidth),
        ],
      ),
    );
    final middle = center;
    return SizedBox(
      height: WaffrPageHeader.height,
      child: middle == null
          ? row
          : Stack(
              alignment: Alignment.center,
              children: [
                Positioned.fill(child: row),
                middle,
              ],
            ),
    );
  }
}
