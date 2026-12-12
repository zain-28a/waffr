# Waffr Visual Identity Reference

Text copy of `design/waffr_visual_identity_reference.pdf` (4 pages).
UI branch the reference was extracted from: `claude/beautiful-meitner-xeg6nv`.

## 01 Design direction

Modern personal finance identity with a calm, trustworthy, approachable
character. Forest green, sage, mint, soft ambient light, rounded surfaces, and
selective liquid-glass details.

Visual keywords: calm fintech, soft depth, rounded geometry, translucent
chrome, ambient lighting, and clear financial data.

## 02 Core color palette

| Role            | Light     | Dark      |
|-----------------|-----------|-----------|
| Background      | `#EEF1ED` | `#0F1010` |
| Card / surface  | `#FFFFFF` | `#1C1E1D` |
| Primary accent  | `#254A23` | `#8CB88B` |
| Primary text    | `#111412` | `#F3F5F4` |
| Secondary text  | `#666B68` | `#9EA3A0` |
| Text on accent  | `#FFFFFF` | `#0D190E` |

## 03 Signature green surface

The balance card is the signature visual element, shared by both themes. A
top-left to bottom-right gradient creates a deep green surface:
`#2C6438` → `#1C4624` → `#133B2E`.

- Foreground text: `#F2F7F1`
- Mint progress / highlights: `#9FD8A6`
- Faint secondary teal light: `#63D6C6`

Soft white corner illumination, subtle opposing teal light, directional rim
highlights, gentle bottom-edge shading, and a broad soft shadow. A thin,
low-opacity dashed inset outline recalls wallet stitching.

## 04 Background lighting

Large overlapping radial light fields with diffuse edges and gradual falloff.
Quiet green illumination behind the content; teal remains a secondary lighting
detail.

- Light ambient colors: `#B8E0BD` / `#B7DFD3` / `#D2E8C6`
- Dark ambient colors: `#1E6233` / `#155A4C` / `#2A5422`

## 05 Materials & depth

Content cards: solid or visually quiet surfaces for readable text, numbers,
and charts. Floating chrome: liquid glass with translucency, background blur,
subtle edge refraction, thin tint, rim light, and soft sheen.

Text-bearing glass uses a frosted treatment. Shadows are wide, soft, and
low-contrast. Layering remains restrained, with minimal overlapping glass.

## 06 Geometry

Rounded rectangles and softly curved silhouettes.

- Balance-card corner radius: 30 logical pixels
- Standard glass-container radius: 20
- Small balance-card buttons: 14

These are UI references; proportions scale with the output format.

Capsule-shaped selectors, rounded progress bars, and circular indicators. Thin
highlights and borders rather than heavy outlines.

## 07 Typography

| Use               | Spec                                                  |
|-------------------|-------------------------------------------------------|
| Arabic            | Tajawal — clean, contemporary, readable               |
| English           | Outfit — mixed-case geometric sans serif              |
| Financial figures | Outfit — large, prominent; tabular where applicable   |
| Headlines         | Bold / 700, with strong hierarchy                     |
| Labels            | Medium / 500–600; compact and clear                   |
| Supporting text   | Regular weight, muted secondary color                 |

Financial figures are the focal point. Currency symbols and explanatory labels
are smaller. Arabic layouts follow RTL alignment.

## 08 Iconography & brand motifs

Lucide outline icons with thin, consistent strokes, simple geometry, and
rounded details. The brand mark is wallet-based. Supporting motifs include
wallet stitching, balance cards, savings progress, rounded chips, and small
status indicators.

## 09 Composition

Spacious layouts, short headlines, prominent numbers, and one clear focal
point. Rounded cards contain information. Signature green surfaces are
balanced with neutral space. Mint and sage emphasize progress and selection.
Light and material provide visual richness.

## 10 Semantic colors

| Role                  | Light     | Dark      |
|-----------------------|-----------|-----------|
| Error / destructive   | `#8E3B3B` | `#E38B8B` |
| Warning / attention   | `#8A6A24` | `#E2C27A` |

Status colors remain secondary to the green identity.

## 11 Motion character

Smooth, responsive movement with gentle settling. Fast entrances with soft
stops, subtle springs, slight perspective tilt, directional light response,
rolling financial figures, animated progress, and slow ambient background
drift.

| Motion              | Duration   |
|---------------------|------------|
| Small feedback      | 100–200 ms |
| Standard transition | 280 ms     |
| Larger surfaces     | 360 ms     |
| Emphasized entrance | 450 ms     |
| Financial count-up  | 650 ms     |

## 12 Visual boundaries

No beige-and-gold palette, dominant neon, unrelated bright gradients, heavy
borders, harsh shadows, dense decoration, or excessive glass layering.
Financial data and text remain sharp and undistorted.

Identity balance: calm green color system, soft dimensional surfaces,
selective glass, generous spacing, and clear financial typography.

## 13 Source basis

Repository: github.com/zain-28a/waffr. Reference extracted from branch code
and component documentation; not a rendered-screen audit.

Source groups: `core/theme`, `widgets/glass`, `dashboard_hero.dart`.
