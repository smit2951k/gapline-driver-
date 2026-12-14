---
name: "GAPLINE: HIGHWAY RUSH"
description: "High-speed motorsport UI system pairing dark charcoal surfaces, warm white telemetry, and vivid racing orange accents with sharp geometry."
---

## Overview

**GAPLINE: HIGHWAY RUSH** is a playable, high-speed highway racing interface built for instant legibility at 300+ km/h. The visual language draws from endurance motorsport pit-wall telemetry and precision automotive cockpits: deep charcoal surfaces, warm white typography, and vivid racing orange reserved strictly for primary actions, active selections, and high-priority race feedback.

The interface stays out of the road's way. Overlays use sharp geometry, subtle 1px borders, and restrained tonal elevation rather than heavy drop shadows, glassmorphism, or decorative gradients. Every screen adapts cleanly between widescreen desktop (1280px+) and handheld mobile (390px) with large touch targets and clear keyboard/gamepad hints.

## Colors

The palette is dark-first and high-contrast. Deep charcoal (`#121316`) anchors the viewport without pure-black halation, while warm white (`#F4F1EC`) keeps headings and telemetry crisp. Vivid racing orange (`#FF5708`) signals primary actions, active states, and near-miss energy. Semantic status colors (`success`, `warning`, `error`, `tertiary`) are used exclusively for connection states, unlock/medal feedback, and crash alerts.

```yaml
colors:
  primary: "#FF5708"
  on-primary: "#121316"
  primary-container: "#D54600"
  on-primary-container: "#080708"
  secondary: "#E3E0DA"
  on-secondary: "#121316"
  secondary-container: "#272930"
  on-secondary-container: "#F4F1EC"
  tertiary: "#69AFFF"
  on-tertiary: "#001C37"
  tertiary-container: "#004880"
  on-tertiary-container: "#D2E4FF"
  surface: "#121316"
  surface-dim: "#0B0C0E"
  surface-bright: "#32353E"
  surface-container-lowest: "#0B0C0E"
  surface-container-low: "#18191D"
  surface-container: "#1E2025"
  surface-container-high: "#272930"
  surface-container-highest: "#32353E"
  on-surface: "#F4F1EC"
  on-surface-variant: "#B4B0A8"
  outline: "#6E717A"
  outline-variant: "#2E3038"
  success: "#22C55E"
  on-success: "#052E16"
  warning: "#F59E0B"
  on-warning: "#1C1002"
  error: "#FF5449"
  on-error: "#410002"
  error-container: "#93000A"
  on-error-container: "#FFDAD6"
  scrim: "#000000"
```

## Typography

A three-font hierarchy separates high-impact speed readouts from functional controls:

- **Barlow Condensed** (`font-display` / `font-headline`): Condensed, uppercase-ready display face for game title, screen headers, countdowns, and speedometer numerals.
- **Commissioner** (`font-body` / `font-label`): Clean, open-counter sans-serif for menu items, settings labels, mode descriptions, and touch controls.
- **Red Hat Mono** (`font-mono`): Tabular monospace for lap timers, distance remaining, room codes, and keyboard keycaps.

```yaml
typography:
  display-xl:
    fontFamily: "Barlow Condensed"
    fontSize: 96px
    fontWeight: 700
    lineHeight: 96px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  display-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 64px
    fontWeight: 700
    lineHeight: 68px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: 0.5px
  headline-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0.25px
  headline-md:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0.5px
  headline-sm:
    fontFamily: "Barlow Condensed"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0.5px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.6px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.8px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.8px
  mono-lg:
    fontFamily: "Red Hat Mono"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.4px
```

## Layout & Spacing

Desktop screens use a 12-column fluid viewport shell (`max-w-7xl`, 24px–32px outer padding) anchored to the full-bleed highway or garage canvas. Mobile screens collapse to a single-column stack with 16px outer margins and thumb-friendly 48px+ touch targets. A strict 4px/8px base grid governs all spacing.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on tonal stepping (`surface-container-lowest` -> `surface-container-low` -> `surface-container` -> `surface-container-high`) paired with crisp 1px `outline-variant` borders. When floating over live 3D highway scenes (Main Menu, Countdown, Race HUD, Pause), panels use high-opacity dark charcoal scrims (`bg-surface-container-lowest/90`) and restrained orange border highlights on active focus—never blurred glassmorphism blobs or heavy drop shadows.

## Shapes

Sharp, motorsport-inspired geometry with tight corner radii. Buttons, telemetry cards, and HUD pills use `4px` (`DEFAULT`) or `2px` (`sm`) corners to feel machined and fast. Full pill radii (`9999px`) are reserved strictly for status dots, slider thumbs, and toggle switches.

```yaml
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 4px
  md: 6px
  lg: 8px
  full: 9999px
```

## Motion & Micro-interaction

Interactions snap cleanly within 100ms–200ms so controls feel responsive like paddle shifters. Overlays decelerate into frame over 200ms. All transitions animate `transform`, `opacity`, and `color` only, and respect `@media (prefers-reduced-motion: reduce)` by disabling translations and pulse effects.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 140ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, confident, motorsport-authentic. Short action verbs (`QUICK RACE`, `ENTER GARAGE`, `RETRY NOW`) over wordy sentences.
- **Capitalisation:** All-caps for display titles, primary CTAs, and HUD telemetry labels; sentence case for settings descriptions and control hints.
- **Units & Numbers:** Always `tabular-nums`. Speed in `KM/H`, distance in `KM` or `M`, lap/race times in `MM:SS.ms`.
- **Honest Multiplayer States:** Never imply a live server or connected players when disconnected; display explicit `OFFLINE`, `CONNECTING`, `CONNECTED`, or `CONNECTION LOST` states.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Slider** → `@components/slider.html` — `slider-continuous`, `slider-discrete`, `slider-range`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
