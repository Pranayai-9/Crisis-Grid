# CrisisGrid Command — Frontend Design System

## 1. Design Philosophy
CrisisGrid Command is designed as an **Emergency Operations Centre (EOC)** and **Geospatial Decision-Intelligence Platform** for the synthetic five-zone **Varuna District (`Z1`–`Z5`)**. It prioritizes 5-second situational awareness, strict visual hierarchy, and transparent separation between simulated telemetry, ML predictions (`T+30m`), and MILP optimization outputs.

## 2. Color System
| Token | Hex | Semantic Role |
|---|---|---|
| Primary Background | `#080E18` | Deep command canvas |
| Secondary Background | `#0D1624` | Header, sidebar, sub-panels |
| Panel Background | `#111D2C` | Operational cards & tables |
| Elevated Panel | `#162437` | Active selections & alerts |
| Panel Border | `#26374B` | Hairline structural borders |
| Primary Text | `#EAF1F8` | Headings & primary metrics |
| Secondary Text | `#A3B2C5` | Body & supporting telemetry |
| Muted Text | `#71839A` | Metadata & labels |
| Primary Accent | `#38BDF8` | Interactive focus & actions |
| Secondary Accent | `#2DD4BF` | Fulfilment & Low risk |
| Warning Amber | `#FBBF24` | Moderate risk & simulation banner |
| High-Risk Orange | `#FB923C` | High / Very High risk |
| Critical Red | `#F43F5E` | Critical risk & road closures |
| Success Green | `#34D399` | Connected status & active reroutes |

## 3. Typography
- **Interface:** `Inter` with `tabular-nums` for aligned numerical columns.
- **Telemetry & Code:** `IBM Plex Mono` for simulation steps, timestamps (`T+XXm`), risk scores, solver statuses, and model identifiers.

## 4. Reusable Component Library (`src/components/ui/`)
- [Panel.tsx](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/src/components/ui/Panel.tsx) — Standard & elevated surface containers
- [MetricCard.tsx](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/src/components/ui/MetricCard.tsx) — Left-accented KPI cards
- [SectionHeader.tsx](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/src/components/ui/SectionHeader.tsx) — Section titles, subtitles, badges, and actions
- [RiskBadge.tsx](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/src/components/ui/RiskBadge.tsx) — `RiskBadge` & `StatusBadge` with semantic text + color
- [Feedback.tsx](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/src/components/ui/Feedback.tsx) — `ProgressBar`, `EmptyState`, `LoadingState`, `ErrorBanner`
