// Wallet backdrop motion: animation runs only while the profile tab is
// active and motion is allowed.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:waffr/core/insights/smart/wallet_mood.dart';
import 'package:waffr/screens/offline/profile/wallet_backdrop.dart';

void main() {
  testWidgets(
    'wallet updates all expressions and stops motion when hidden or reduced',
    (tester) async {
      Widget view(
        SmileForm? form, {
        bool reduced = false,
        bool active = true,
      }) => MaterialApp(
        home: MediaQuery(
          data: MediaQueryData(disableAnimations: reduced),
          child: TickerMode(
            enabled: active,
            child: SizedBox(
              width: 400,
              height: 800,
              child: WalletBackdrop(
                page: const Size(400, 800),
                form: form,
                active: active,
              ),
            ),
          ),
        ),
      );
      await tester.pumpWidget(view(SmileForm.excellent));
      await tester.runAsync(
        () => precacheImage(
          const AssetImage('assets/brand/waffr_logo_backdrop.png'),
          tester.element(find.byType(WalletBackdrop)),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      Matrix4 pose() => tester
          .widget<Transform>(
            find
                .descendant(
                  of: find.byType(WalletBackdrop),
                  matching: find.byType(Transform),
                )
                .first,
          )
          .transform;
      // It breathes on a slow clock, without asking for every frame.
      expect(tester.binding.transientCallbackCount, 0);
      final before = pose();
      await tester.pump(const Duration(seconds: 1));
      expect(pose(), isNot(before));
      await tester.pumpWidget(view(SmileForm.happy, active: false));
      expect(tester.binding.transientCallbackCount, 0);
      final hidden = pose();
      await tester.pump(const Duration(seconds: 1));
      expect(pose(), hidden);
      for (final form in SmileForm.values) {
        await tester.pumpWidget(view(form, reduced: true));
        await tester.pumpAndSettle();
        expect(tester.binding.transientCallbackCount, 0);
        expect(tester.takeException(), isNull);
      }
      await tester.pumpWidget(view(null));
      await tester.pumpAndSettle();
      expect(tester.binding.transientCallbackCount, 0);
      await tester.pumpWidget(const SizedBox());
      expect(tester.takeException(), isNull);
    },
  );
}
