# MediStock AI — Brand Guidelines & Design System (`BRAND_AND_DESIGN_GUIDELINES.md`)

**Date:** `2026-12-11`

## 1. Original Geometric `M` Monogram Logo Family
Implemented in `frontend/src/components/MediStockLogo.tsx` and `frontend/public/favicon.svg`:
- **Concept:** Geometric `M` path linking two facility endpoints (`#16B8A6`) through a central AI intelligence node (`#8065D5`).
- **Variants:** `horizontal` (symbol + wordmark), `symbol` (standalone mark), `compact` (collapsed sidebar mark), plus `public/favicon.svg`.
- **Tones:** `light` (`#073B3A` container on light canvas), `dark` (`#087F75` container with white wordmark on `#073B3A` sidebar), and `mono` (`currentColor`).

## 2. Brand Colour Tokens (`frontend/src/index.css`)
| Token | Hex | Usage |
|---|---|---|
| `--ms-deep-teal` | `#073B3A` | Sidebar background, hero gradients, light-tone logo container |
| `--ms-teal` | `#087F75` | Primary buttons, active navigation pill, focus rings |
| `--ms-mint` | `#16B8A6` | Chart accents, facility nodes, dark-mode focus rings |
| `--ms-soft-mint` | `#E8F7F4` | Selected backgrounds, soft status badges |
| `--ms-bg` | `#F5F8FA` | Main application & website background |
| `--ms-surface` | `#FFFFFF` | Cards, modals, top navigation header |
| `--ms-text-primary` | `#172B3A` | Headings & primary body copy |
| `--ms-text-secondary` | `#64748B` | Secondary labels & descriptions |
| `--ms-border` | `#E2E8F0` | Card & input borders |
| `--ms-ai-violet` | `#8065D5` | Selective AI & prediction feature accents |
| `--ms-success` / `warning` / `critical` / `info` | `#16A36A` / `#E5A126` / `#E05252` / `#4789DC` | Semantic status indicators |
