# UI Design System

## Brand

EcoTrack – modern, professional, reliable, environmentally responsible, technology-driven. Flat surfaces, minimal decoration, no heavy gradients.

## Color tokens

Defined in `client/src/index.css` (CSS variables) and exposed as Tailwind colors via `@theme inline`.

| Token | Tailwind class | Value | Use |
| --- | --- | --- | --- |
| Primary Blue | `bg-primary`, `text-primary` | `#2563EB` | Primary actions, active nav, links, focus ring |
| Dark Blue | `bg-primary-hover` | `#1D4ED8` | Hover/pressed primary, active nav text |
| Accent Black | `text-foreground` | `#111827` | Headings, primary text, login brand panel |
| White | `bg-background`, `bg-card` | `#FFFFFF` | Main surfaces |
| Secondary Background | `bg-muted` | `#F8FAFC` | Page background, secondary areas |
| Border | `border-border` | `#E2E8F0` | Borders, inputs, dividers |
| Success | `text-success` | `#16A34A` | Completed, active, paid |
| Warning | `text-warning` | `#F59E0B` | Pending, attention |
| Danger | `text-destructive` | `#DC2626` | Errors, destructive actions, rejected |
| Muted text | `text-muted-foreground` | `#64748B` | Secondary text (AA contrast on white) |

## Typography

System font stack (`Inter` if installed). Headings `font-semibold tracking-tight` in Accent Black. Page title `text-2xl`, card title `text-base`, body `text-sm`.

## Layout

- **Sidebar:** fixed, 256 px; collapsible to 72 px icons-only on desktop (persisted in `localStorage`); off-canvas drawer with backdrop on < 1024 px.
- **Top bar:** sticky, 64 px – sidebar toggle, breadcrumbs, live API status, account actions.
- **Content:** `max-w-7xl`, responsive grid (1 → 2 → 4 columns for stat cards).
- Skip-to-content link for keyboard users.

## Components (implemented)

| Component | Path | Notes |
| --- | --- | --- |
| Button | `components/ui/button.tsx` | variants: default, destructive, outline, secondary, ghost, link; sizes; `loading` state; `asChild` |
| Input | `components/ui/input.tsx` | `aria-invalid` styling |
| Label | `components/ui/label.tsx` | Radix label |
| Card | `components/ui/card.tsx` | Header/Title/Description/Content/Footer |
| Badge | `components/ui/badge.tsx` | default, secondary, success, warning, destructive, outline |
| Alert | `components/ui/alert.tsx` | info, success, warning, destructive |
| Skeleton | `components/ui/skeleton.tsx` | loading placeholders |
| Separator | `components/ui/separator.tsx` | |
| Toaster / toast | `components/ui/sonner.tsx` | top-right toasts |
| FormField | `components/forms/FormField.tsx` | label + control + hint/error + ARIA wiring |
| PageHeader | `components/common/PageHeader.tsx` | title, description, actions |
| StatCard | `components/common/StatCard.tsx` | KPI tile with loading state |
| StatusBadge | `components/common/StatusBadge.tsx` | maps all domain statuses to tones |
| EmptyState | `components/common/EmptyState.tsx` | icon, title, description, action |
| ApiStatusIndicator | `components/common/ApiStatusIndicator.tsx` | live readiness dot |
| Logo | `components/common/Logo.tsx` | mark + wordmark |

## Components (planned, added when first needed)

Select, Date picker, Search bar, Data table + Pagination, Modal/Dialog, Confirmation dialog, Dropdown menu, Tabs, Charts (Recharts) – Phases 02–04. Use `npx shadcn@latest add <component>` (configured via `client/components.json`) and adapt to tokens.

## Status color mapping

| Tone | Statuses |
| --- | --- |
| Success | ACTIVE, APPROVED, COMPLETED, PAID, RESOLVED, AVAILABLE |
| Primary (in-flight) | SCHEDULED, ASSIGNED, IN_PROGRESS, IN_SERVICE, ISSUED, UNDER_REVIEW |
| Warning | PENDING, SUBMITTED, PARTIALLY_PAID, UNDER_MAINTENANCE |
| Neutral | DRAFT, CLOSED |
| Danger | SUSPENDED, REJECTED, CANCELLED, FAILED, OVERDUE, OUT_OF_SERVICE |

## Principles

Consistency · usability over decoration · simple forms · readable tables · clear status indicators · mobile + desktop · accessible color contrast and keyboard focus (`focus-visible` ring) · every interactive element works.
