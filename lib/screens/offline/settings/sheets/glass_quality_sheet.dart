// Glass quality sheet: let the app choose the glass, or fix one kind.
// Backed by GlassQualityController; stays on this device.

import 'package:flutter/material.dart';
import 'package:waffr/core/theme/app_icons.dart';
import 'package:waffr/core/theme/app_palette.dart';
import 'package:waffr/widgets/containers/glass_sheet.dart';
import 'package:waffr/widgets/glass/glass_quality.dart';

/// Opens the glass quality sheet (from settings).
Future<void> showGlassQualitySheet(BuildContext context) {
  return showGlassSheet<void>(
    context: context,
    builder: (context) => const _GlassQualitySheet(),
  );
}

/// Name and one-line meaning of each choice.
(String, String) _textOf(GlassSetting setting) => switch (setting) {
  GlassSetting.automatic => (
    'تلقائي',
    'أفضل شكل، ويتبسّط فقط إذا علّق الهاتف بوضوح',
  ),
  GlassSetting.refractive => ('انكساري', 'ينحني ما خلفه عند الحواف'),
  GlassSetting.frosted => ('ضبابي', 'تمويه ناعم بلا انحناء'),
  GlassSetting.solid => ('معتم', 'سطح كامل بلا شفافية'),
};

/// The settings row's second line: the choice, and for automatic also the
/// glass in use.
String glassQualitySummary(GlassQualityController quality) {
  final name = _textOf(quality.setting).$1;
  final inUse = _textOf(switch (quality.tier) {
    GlassTier.refractive => GlassSetting.refractive,
    GlassTier.frosted => GlassSetting.frosted,
    GlassTier.solid => GlassSetting.solid,
  }).$1;
  return name == inUse ? name : '$name (الحالي: $inUse)';
}

/// The four choices, the selected one marked.
class _GlassQualitySheet extends StatelessWidget {
  const _GlassQualitySheet();

  @override
  Widget build(BuildContext context) {
    final palette = AppPalette.of(context);
    final quality = GlassQualityController.instance;
    return ListenableBuilder(
      listenable: quality,
      builder: (context, _) => GlassSheetBody(
        children: [
          const GlassSheetHeader(
            title: 'جودة الزجاج',
            subtitle: 'شكل الأشرطة الزجاجية في التطبيق.',
          ),
          const SizedBox(height: 16),
          for (final setting in GlassSetting.values) ...[
            Semantics(
              selected: setting == quality.setting,
              child: SheetOptionTile(
                icon: setting == quality.setting
                    ? AppIcons.checkCircle
                    : AppIcons.circle,
                label: _textOf(setting).$1,
                hint: setting == GlassSetting.refractive && !quality.canRefract
                    ? 'هاتفك لا يدعمه، فيظهر الضبابي بدلاً منه'
                    : _textOf(setting).$2,
                onTap: () => quality.setSetting(setting),
              ),
            ),
            const SizedBox(height: 8),
          ],
          const SizedBox(height: 4),
          Text(
            'الزجاج الانكساري يستهلك بطارية أكثر.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: 'Outfit',
              fontFamilyFallback: const ['Tajawal'],
              fontSize: 13,
              color: palette.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
