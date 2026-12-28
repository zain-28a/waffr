// The shell's glass bars: no backdrop filter over an unscrolled tab, one per
// bar once content passes beneath, and a repaint boundary around the page.

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:waffr/screens/offline/home/dashboard.dart';
import 'package:waffr/screens/shell/app_shell.dart';
import 'package:waffr/widgets/brand/waffr_page_header.dart';
import 'package:waffr/widgets/containers/floating_glass.dart';

import '../../helpers/store_harness.dart';
import '../../helpers/widget_harness.dart';

/// Backdrop filters drawn by the glass around [finder].
int filtersIn(WidgetTester tester, Finder finder) {
  var count = 0;
  void visit(Layer? layer) {
    if (layer is BackdropFilterLayer) count++;
    if (layer is ContainerLayer) {
      for (var c = layer.firstChild; c != null; c = c.nextSibling) {
        visit(c);
      }
    }
  }

  final box = tester.renderObject(finder);
  void find(RenderObject object) {
    if (object is RenderProxyBox &&
        object.runtimeType.toString() == '_RenderGlassLens') {
      visit(object.debugLayer);
      return;
    }
    object.visitChildren(find);
  }

  find(box);
  return count;
}

void main() {
  testWidgets('bars filter only what is scrolled beneath them', (tester) async {
    usePhoneView(tester);
    mockPlatformPlugins();
    await tester.runAsync(() async {
      await setUpStores();
      await seedSampleData();
    });
    await tester.pumpWidget(
      wrapInApp(
        AppShell(
          themeNotifier: ValueNotifier(ThemeMode.light),
          onThemeChanged: () {},
          appFlowController: null,
        ),
      ),
    );
    await pumpFor(tester);

    final header = find.byType(WaffrPageHeader);
    final bar = find.byType(FloatingGlass);
    final scroll = tester.state<ScrollableState>(
      find
          .descendant(
            of: find.byType(HomeScreen),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    final end = scroll.position.maxScrollExtent;
    expect(end, greaterThan(60));

    expect(filtersIn(tester, header), 0);
    expect(filtersIn(tester, bar), 1);

    scroll.position.jumpTo(end / 2);
    await tester.pump();
    await tester.pump();
    expect(filtersIn(tester, header), 1);
    expect(filtersIn(tester, bar), 1);

    scroll.position.jumpTo(end);
    await tester.pump();
    await tester.pump();
    expect(filtersIn(tester, header), 1);
    expect(filtersIn(tester, bar), 0);

    // The page has its own layer, so scrolling does not repaint the bars.
    expect(
      find.ancestor(
        of: find.byType(HomeScreen),
        matching: find.descendant(
          of: find.byType(PageView),
          matching: find.byType(RepaintBoundary),
        ),
      ),
      findsOneWidget,
    );
    await unmountApp(tester);
  });
}
