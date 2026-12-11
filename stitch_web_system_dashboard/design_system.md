---
name: "نظام إدارة القلابات — Design System"
description: "An industrial-grade light-mode RTL Arabic design system for DumpTruck fleet operations, shift tracking, and financial analytics."
---

## Overview

**نظام إدارة القلابات (DumpTruck Management System)** is an operational web console built for fleet dispatchers, shift supervisors, and operations managers. The interface balances executive clarity with daily operational precision: high-contrast numeric KPIs, unambiguous fleet status indicators, and scannable Arabic tables arranged in a right-to-left (`dir="rtl"`) layout.

The visual language follows a **Restrained Industrial Modern** direction in **light mode**: crisp neutral off-white canvases (`#F9F9FA`) paired with pure white elevated cards (`#FFFFFF`), anchored by deep industrial petrol (`#003441` / `#0F4C5C`) and punctuated sparingly by safety amber (`#D97706`) for fleet alerts and active highlights.

## Colors

The palette pairs a grounded industrial petrol primary with clean neutral surfaces to keep long operational sessions comfortable, while reserving semantic status hues strictly for fleet readiness, maintenance alerts, and financial deltas.

- **Primary (`#003441` / `#0F4C5C`):** Anchors navigation active states, primary CTAs, and revenue series.
- **Accent (`#D97706`):** Safety amber reserved for maintenance warnings, fleet highlights, and secondary attention cues.
- **Success (`#15803D`) & Warning (`#B45309`) & Error (`#BA1A1A`):** Strictly semantic—used only for active truck status, maintenance status, inactive/error alerts, and positive/negative financial trends.

```yaml
colors:
  accent: "#D97706"
  accent-container: "#FEF3C7"
  on-accent-container: "#78350F"
  success: "#15803D"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#003441"
    on-primary: "#FFFFFF"
    primary-container: "#0F4C5C"
    on-primary-container: "#FFFFFF"
    secondary: "#4E6168"
    on-secondary: "#FFFFFF"
    secondary-container: "#CFE3EB"
    on-secondary-container: "#21333A"
    tertiary: "#482700"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#623D13"
    on-tertiary-container: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F9F9FA"
    on-background: "#191C1D"
    surface: "#F9F9FA"
    surface-dim: "#D9DADB"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F4F5"
    surface-container: "#EDEEEF"
    surface-container-high: "#E7E8E9"
    surface-container-highest: "#E1E2E4"
    on-surface: "#191C1D"
    surface-variant: "#DCE4E7"
    on-surface-variant: "#40484B"
    outline: "#70787C"
    outline-variant: "#DCE4E7"
    inverse-surface: "#2E3132"
    inverse-on-surface: "#F0F1F2"
    inverse-primary: "#9ACEE1"
  dark:
    primary: "#9ACEE1"
    on-primary: "#003542"
    primary-container: "#0F4C5C"
    on-primary-container: "#DCF5FF"
    secondary: "#B6CAD2"
    on-secondary: "#21333A"
    secondary-container: "#394C53"
    on-secondary-container: "#E0F4FD"
    tertiary: "#F3BC87"
    on-tertiary: "#492901"
    tertiary-container: "#623D13"
    on-tertiary-container: "#FFEEE0"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111415"
    on-background: "#E1E2E4"
    surface: "#111415"
    surface-dim: "#111415"
    surface-bright: "#37393B"
    surface-container-lowest: "#0C0F10"
    surface-container-low: "#191C1D"
    surface-container: "#1D2021"
    surface-container-high: "#282A2B"
    surface-container-highest: "#333536"
    on-surface: "#E1E2E4"
    surface-variant: "#40484B"
    on-surface-variant: "#C0C8CB"
    outline: "#8A9295"
    outline-variant: "#40484B"
    inverse-surface: "#E1E2E4"
    inverse-on-surface: "#2E3132"
    inverse-primary: "#306576"
```

## Typography

Arabic operational interfaces require open counters, balanced ascenders, and crisp numeric alignment. **Cairo** anchors display figures and section headings with geometric authority, **IBM Plex Sans Arabic** handles all body copy, table cells, and navigation labels with high legibility, and **IBM Plex Mono** renders truck codes (`DT-001`), site codes (`M1`), and plate identifiers. All numeric KPIs, currency amounts, and table columns apply `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Cairo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: 0px
  display-lg-mobile:
    fontFamily: "Cairo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Cairo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Cairo"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Cairo"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  mono-md:
    fontFamily: "IBM Plex Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The dashboard uses a **Fixed Right-Hand RTL Sidebar (`260px`)** paired with a **Fluid 12-Column Content Grid** on desktop (`1280px`+), collapsing the sidebar into a drawer trigger on tablet and mobile viewports. Spacing follows a strict `4px` / `8px` rhythm so KPI cards, chart panels, and data tables align cleanly across rows.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is achieved through **tonal surface layering** and **hairline 1px `outline-variant` borders** rather than heavy drop shadows. The page canvas sits on `surface` (`#F9F9FA`), primary cards and tables sit on `surface-container-lowest` (`#FFFFFF`) with a crisp `1px` border, and recessed summary strips or table headers use `surface-container-low` (`#F3F4F5`). Interactive hover states shift border contrast or surface tone subtly without lifting cards off the grid.

## Shapes

Corners are disciplined and industrial—clean `12px` radii for cards and chart panels, `8px` for buttons, inputs, and sidebar nav items, and `9999px` pill badges reserved exclusively for compact status tags.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are brisk and mechanical. Button hovers, tab switches, and table row highlights resolve within `120ms` using `ease-out`, while filter panels or chart tooltips ease in at `200ms`. Nothing loops or bounces.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language & Direction:** All UI copy is in clear, modern Arabic (`dir="rtl"`), avoiding literal English calques.
- **Terminology:** Consistent domain terms from the API specification: **القلابات** (DumpTrucks), **الورديات** (Shifts), **النقلات** (Trips), **المواقع** (Sites), **الصيانة** (Maintenance), **المصاريف** (Expenses).
- **Actions:** Verb-led Arabic labels such as `بدء وردية جديدة` (Start New Shift), `تسجيل صيانة` (Log Maintenance), `عرض الكل` (View All).
- **Numbers & Currency:** Western Arabic numerals (`0-9`) with `tabular-nums`, formatted with commas (`184,500 ر.س`) and `yyyy-MM-dd` or Arabic month labels (`يناير 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
