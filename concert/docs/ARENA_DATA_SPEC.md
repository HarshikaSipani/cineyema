# Grand Concert Arena — Venue Plan, Seat Dataset & Spatial Acoustic Spec

This document and its accompanying dataset ([arena-seats.json](../data/arena-seats.json)) contain the complete 3D concert hall plan, all **1340 seats**, both **open standing fanpit zones** (zero seats), and the exact per-seat **viewing angle, acoustic capability %, and spatial audio DSP parameters** needed to build the backend booking API and **per-seat acoustic listening preview**.

---

## 1. Arena Spatial Plan & Coordinate System

- **Units:** Metres (`m`)
- **Axes:** Right-handed `Y`-up; **Stage & Curved LED Screen** sit at the North end (`z = -18.5`); audience generally faces `-Z` (curved bowl & side stands rotate smoothly inward toward the stage/T-catwalk).
- **Standing Fanpits:** `VIP FANPIT` and `ARR FANPIT` are **open standing floor zones with zero seats**.

```text
                        ┌─────────────────────────────┐
                        │  CURVED LED SCREEN (17.6×7.4)│
                        │        MAIN STAGE           │
                        └─────────────┬┬──────────────┘
    [Food Counter]      [Front Exit]  ││
    (West Lobby)   ┌───┬───┬───┬───┐  ││  ┌───┬───┬───┬───┐
                   │   │   │   │   │┌─┴┴─┐│   │   │   │   │
                   │   │   │   │ V ││B-ST││ V │ P │ A │ A │
                   │   │   │   │ I │└──┬─┘│ I │ L │ - │ - │
                   │ E │ E │ E │ P │VIP│  │ P │ A │ R │ R │
                   │   │   │   │ L │FAN│  │ F │ T │   │   │
                   │   │   │   │ O │PIT│  │ A │ I │═══╧═══╡ ← East Entry Tunnel
                   │   │   │   │ U │═══│  │ M │ N │ A │ A │
                   │   │   │   │ N │ARR│  │ I │ U │ - │ - │
                   │   │   │   │ G │FAN│  │ L │ M │ L │ L │
                   │   │   │   │ E │PIT│  │ Y │   │   │   │
                   └───┴───┴───┴───┘───┴──┴───┴───┴───┴───┘
                    ╲   D (SW)    ╱ ╭────────╮ ╲   B (SE)   ╱
                     ╲  4 Tiers  ╱  │VIP DECK│  ╲  4 Tiers ╱
                      ╲         ╱   ╰────────╯   ╲        ╱
                       ╲───────╱  C (Rear U-Bowl) ╲──────╱
                              ╰────────────────────╯
                              [ Upper Sky Balcony ]
                                   (View Only)
```

### Key Architectural Bounds
| Zone | Coordinates (metres) | Elevation `y` | Notes |
|---|---|---|---|
| **Curved LED Screen** | Center `(0, 4.8, -18.5)`, `17.6m × 7.4m`, radius `30m` | `y = 1.1 – 8.5` | Concave toward audience |
| **Main Stage + T-Catwalk** | Main `x: -8.2..8.2, z: -19.6..-13.2`; Stem `x: -1.05..1.05, z: -13.2..-9.5`; B-Stage `x: -2.2..2.2, z: -9.5..-6.5` | `y = 1.45` | Extends into VIP Fanpit |
| **VIP Fanpit (Standing)** | `x: -6.7..6.7, z: -13.6..-4.4` | `y = 0.0` | **Standing only (0 seats)**, wheelchair accessible |
| **ARR Fanpit (Standing)** | `x: -6.7..6.7, z: -3.4..+4.2` | `y = 0.0` | **Standing only (0 seats)** |
| **VIP Deck** | D-shaped deck `x: -6.2..6.2, z: 5.0..10.0` | `y = 1.24 – 2.20` | 4 elevated rows (A–D) |
| **VIP Lounge / VIP Family** | `x: ±8.65..±9.53, z: -9.9..+2.2` | `y = 1.15 – 1.57` | 2 elevated rows each |
| **Stand E / Platinum / A** | Straight side stands `|x|: 11.4..20.8` | `y = 2.00 – 6.89` | East Tunnel gap `z: -7.8..-4.7` |
| **Stands D / C / B** | Curved U-bowl around `(0, 4.5)`, `r = 11.4..20.8` | `y = 2.00 – 6.89` | 4 concentric elevation tiers |
| **Upper Sky Balcony** | Curved deck `r = 19.0..23.2` above Stand C | `y = 9.80` | View-only panoramic deck |

---

## 2. Speaker Array, Exits & HVAC Infrastructure

Use these exact 3D coordinates for acoustic simulation, exit routing, and thermal scoring:

### Sound System (Speed of Sound = `343 m/s`, Arena `RT60 ≈ 1.85 s`)
| ID | Role | Position `(x, y, z)` |
|---|---|---|
| `PA_LEFT` | `main_pa` | `(-8.8, 6.4, -14.4)` |
| `PA_RIGHT` | `main_pa` | `(8.8, 6.4, -14.4)` |
| `STAGE_CENTER` | `main_pa` | `(0, 4.8, -16.4)` |
| `SUB_LEFT` | `subwoofer` | `(-9.5, 0.75, -12.9)` |
| `SUB_RIGHT` | `subwoofer` | `(9.5, 0.75, -12.9)` |
| `DELAY_WEST` | `delay_fill` | `(-16.5, 9.5, 4.5)` |
| `DELAY_EAST` | `delay_fill` | `(16.5, 9.5, 4.5)` |
| `DELAY_REAR` | `delay_fill` | `(0, 10.2, 16.5)` |

### Step-Free Exits
| ID | Name | Position `(x, y, z)` | Step-Free |
|---|---|---|---|
| `EXIT_FRONT_NW` | North-West Front Exit Portal | `(-9.8, 0, -15.6)` | Yes |
| `EXIT_EAST_TUNNEL` | East Entry & Exit Vomitory Tunnel | `(18.2, 2.8, -6.2)` | Yes |
| `EXIT_WEST_CONCOURSE` | West Concourse Lobby Portal | `(-24.5, 0, -2)` | Yes |
| `EXIT_REAR_BALCONY` | Rear Upper Concourse Lift Portal | `(0, 6.5, 22.5)` | Yes |

### Overhead HVAC Vents
| ID | Position `(x, y, z)` |
|---|---|
| `HVAC_WEST_NORTH` | `(-15, 14.5, -8)` |
| `HVAC_EAST_NORTH` | `(15, 14.5, -8)` |
| `HVAC_CENTER` | `(0, 14.5, 2)` |
| `HVAC_REAR` | `(0, 14.5, 16)` |

---

## 3. Section-by-Section Summary (Viewing Angles & Acoustic Capability)

### Seated Sections (1340 Total Seats · 1027 Available)
| Section | Seats (Avail) | Price | Avg Dist | Avg View Angle | Avg Sound % | Avg Captions % | Avg Temp % | Avg Rating | Wheelchair / Companion | Avg Delay | Avg LPF | Reverb Wet |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **VIP Deck** (`vip-deck`) | 44 (30) | ₹950 | 25.7m | 4.5° | **95%** | 91% | 96% | ★ 4.6 | 2 / 2 | 66.5 ms | 12325 Hz | 44% |
| **VIP Lounge** (`vip-lounge`) | 36 (28) | ₹880 | 17.5m | 33° | **85%** | 80% | 96% | ★ 3.8 | 2 / 2 | 33 ms | 14300 Hz | 34% |
| **VIP Family Lounge** (`vip-family`) | 36 (28) | ₹880 | 17.5m | 33° | **85%** | 80% | 96% | ★ 3.8 | 2 / 2 | 33 ms | 14300 Hz | 34% |
| **Stand E** (`stand-e`) | 228 (178) | ₹240–₹520 | 19.9m | 56.3° | **74%** | 53% | 89% | ★ 3 | 2 / 2 | 31.4 ms | 13734 Hz | 41% |
| **Platinum** (`platinum`) | 63 (50) | ₹680 | 17.2m | 48.1° | **79%** | 62% | 95% | ★ 3.3 | 2 / 2 | 26.4 ms | 14378 Hz | 35% |
| **Stand A-Right** (`stand-a-right`) | 81 (66) | ₹240–₹420 | 19.1m | 66.5° | **72%** | 46% | 87% | ★ 2.8 | 0 / 0 | 27.8 ms | 13904 Hz | 41% |
| **Stand A-Left** (`stand-a-left`) | 81 (65) | ₹240–₹420 | 24.4m | 45.9° | **71%** | 58% | 92% | ★ 3.2 | 0 / 0 | 45.3 ms | 12652 Hz | 46% |
| **Stand D** (`stand-d`) | 243 (195) | ₹220–₹480 | 34.5m | 24.1° | **63%** | 73% | 95% | ★ 3.4 | 0 / 0 | 81.5 ms | 10219 Hz | 55% |
| **Stand C** (`stand-c`) | 285 (214) | ₹220–₹480 | 39.3m | 6° | **71%** | 75% | 93% | ★ 3.8 | 2 / 2 | 102.9 ms | 9147 Hz | 57% |
| **Stand B** (`stand-b`) | 243 (173) | ₹220–₹480 | 34.5m | 24.1° | **63%** | 73% | 95% | ★ 3.4 | 0 / 0 | 81.5 ms | 10219 Hz | 55% |

### Open Standing Fanpit Zones (Zero Seats)
| Zone | Price | Dist to Screen | View Angle | Sound % | Captions % | Accessible | Direct Delay | LPF Cutoff | Reverb Wet | Bass Boost |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| **VIP Fanpit** (`vip-fanpit`) | ₹1200 | 11m | 20° | **85%** | 88% | Yes | 26.6 ms | 15860 Hz | 26% | +2.9 dB |
| **ARR Fanpit** (`arr-fanpit`) | ₹850 | 18.96m | 0° | **99%** | 96% | No | 51.6 ms | 13950 Hz | 35% | +0.9 dB |

---

## 4. Seat Schema (All 18 Required Fields + Spatial Audio DSP)

Every record inside `seats[]` in [arena-seats.json](../data/arena-seats.json) contains:

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique seat identifier (e.g. `VD-A7`, `C-A10`, `PL-B5`) |
| `row` | `string` | Row letter within the section (`A`–`L`) |
| `number` | `number` | 1-based seat number within the row |
| `x` | `number` | Horizontal 3D coordinate in metres (`-x` West, `+x` East) |
| `z` | `number` | Depth 3D coordinate in metres (`-z` toward Stage, `+z` toward Rear Bowl) |
| `price` | `number` | Ticket price in INR (`₹220`–`₹950`) |
| `available` | `boolean` | `true` if bookable, `false` if already occupied |
| `viewingAngle` | `number` | Horizontal off-axis angle to stage center in degrees (`0°` = dead center) |
| `distanceFromScreen` | `number` | 3D Euclidean distance in metres from seated eye to curved LED screen center |
| `soundScore` | `number` | Acoustic capability percentage (`0`–`100`), factoring PA alignment, sweet-spot distance, and balance |
| `stepsRequired` | `number` | Number of steps from nearest step-free entry (`0` for wheelchair/companion & front step-free rows) |
| `nearExit` | `boolean` | `true` if within `9.5m` of any arena exit portal |
| `nearAisle` | `boolean` | `true` if on an aisle end or within 1 seat of the aisle |
| `wheelchairSpace` | `boolean` | `true` for designated step-free wheelchair spaces |
| `companionSeat` | `boolean` | `true` for seats immediately adjacent to a wheelchair space |
| `captionVisibility` | `number` | Live stage caption legibility percentage (`0`–`100`) based on distance and viewing slant |
| `temperatureScore` | `number` | Thermal comfort percentage (`0`–`100`) factoring HVAC draft distance and upper-tier warmth |
| `rating` | `number` | Overall calculated seat quality rating (`1.0`–`5.0`, 1 decimal) |

### Extra Spatial Audio DSP Fields (`acoustics`) for Per-Seat Listening Preview
Each seat also includes an `acoustics` object so the backend / Web Audio engine can synthesize realistic seat-specific concert acoustics from a single dry concert audio track:

- **`directDelayMs`**: Sound travel time from nearest main PA stack (`d / 343 * 1000`).
- **`lrDelayDiffMs`**: Arrival time difference between Left PA and Right PA (for Haas/stereo width).
- **`stereoPan`**: `-0.75` to `+0.75` stereo balance based on Left vs Right PA distance.
- **`directGainDb`**: Distance loudness attenuation relative to the `14m` reference sweet spot.
- **`bassGainDb`**: Sub-bass proximity boost (`-2.5 dB` in rear stands up to `+4.5 dB` near stage subs/fanpits).
- **`lowPassHz`**: High-frequency air-absorption cutoff (`18,500 Hz` up close down to `8,500 Hz` in outer rear stands).
- **`reverbWetMix`**: `0.14` (crisp, direct front-row punch) to `0.58` (spacious reverberant upper rear bowl).

### Recommended Backend / Web Audio Signal Chain
```text
Dry Concert Audio Track
  ├──► LowShelf Filter (85 Hz, gain = bassGainDb)
  ├──► LowPass Filter (freq = lowPassHz, Q = 0.7)
  ├──► StereoPanner (pan = stereoPan)
  ├──► Gain (directGainDb)
  │      ├──► Dry Bus (gain = 1 - reverbWetMix) ──┐
  │      └──► Convolver (Arena IR, RT60 1.85s)    ├──► Master Output (Seat Acoustic Preview)
  │             └──► Wet Bus (gain = reverbWetMix)┘
  └──► Optional DelayNode (directDelayMs / 1000) when A/B switching seats live
```

---

## 5. Sample Records from `arena-seats.json`

```json
[
  {
    "id": "VD-A4",
    "row": "A",
    "number": 4,
    "x": -2.45,
    "z": 5.87,
    "price": 950,
    "available": true,
    "viewingAngle": 5.7,
    "distanceFromScreen": 24.61,
    "soundScore": 96,
    "stepsRequired": 0,
    "nearExit": false,
    "nearAisle": false,
    "wheelchairSpace": false,
    "companionSeat": false,
    "captionVisibility": 92,
    "temperatureScore": 96,
    "rating": 4.7,
    "y": 1.24,
    "eyeY": 2.42,
    "sectionId": "vip-deck",
    "sectionName": "VIP Deck",
    "tierBand": "vip",
    "isVip": true,
    "verticalAngleDeg": 5.5,
    "acoustics": {
      "directDelayMs": 63,
      "lrDelayDiffMs": -5.6,
      "stereoPan": -0.19,
      "directGainDb": -3.8,
      "bassGainDb": 0.1,
      "lowPassHz": 12594,
      "reverbWetMix": 0.42,
      "nearestPaDistanceM": 21.62,
      "nearestSubDistanceM": 20.12
    }
  },
  {
    "id": "VD-A1",
    "row": "A",
    "number": 1,
    "x": -4.55,
    "z": 5.78,
    "price": 950,
    "available": false,
    "viewingAngle": 10.6,
    "distanceFromScreen": 24.82,
    "soundScore": 92,
    "stepsRequired": 0,
    "nearExit": false,
    "nearAisle": true,
    "wheelchairSpace": true,
    "companionSeat": false,
    "captionVisibility": 92,
    "temperatureScore": 96,
    "rating": 4.5,
    "y": 1.24,
    "eyeY": 2.42,
    "sectionId": "vip-deck",
    "sectionName": "VIP Deck",
    "tierBand": "vip",
    "isVip": true,
    "verticalAngleDeg": 5.5,
    "acoustics": {
      "directDelayMs": 61.2,
      "lrDelayDiffMs": -10.3,
      "stereoPan": -0.35,
      "directGainDb": -3.5,
      "bassGainDb": 0.2,
      "lowPassHz": 12543,
      "reverbWetMix": 0.42,
      "nearestPaDistanceM": 21.01,
      "nearestSubDistanceM": 19.4
    }
  },
  {
    "id": "C-J2",
    "row": "J",
    "number": 2,
    "x": -8.38,
    "z": 21.77,
    "price": 220,
    "available": true,
    "viewingAngle": 11.8,
    "distanceFromScreen": 41.21,
    "soundScore": 61,
    "stepsRequired": 18,
    "nearExit": true,
    "nearAisle": true,
    "wheelchairSpace": false,
    "companionSeat": false,
    "captionVisibility": 73,
    "temperatureScore": 93,
    "rating": 3.4,
    "y": 6.05,
    "eyeY": 7.23,
    "sectionId": "stand-c",
    "sectionName": "Stand C",
    "tierBand": "red",
    "isVip": false,
    "verticalAngleDeg": -3.4,
    "acoustics": {
      "directDelayMs": 105.5,
      "lrDelayDiffMs": -11.3,
      "stereoPan": -0.39,
      "directGainDb": -8.2,
      "bassGainDb": -2.5,
      "lowPassHz": 8610,
      "reverbWetMix": 0.58,
      "nearestPaDistanceM": 36.18,
      "nearestSubDistanceM": 35.29
    }
  }
]
```
