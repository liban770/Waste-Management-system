# Database Schema

- **Engine:** PostgreSQL (developed on 18.x, compatible with 14+)
- **ORM:** Prisma 6 – schema at `server/prisma/schema.prisma`, migrations in `server/prisma/migrations/`

## Conventions

| Rule | Convention |
| --- | --- |
| Model names | `PascalCase` singular (`CollectionRequest`) |
| Table names | `snake_case` plural via `@@map("collection_requests")` |
| Column names | `snake_case` via `@map("created_at")` |
| Primary keys | `id String @id @default(uuid()) @db.Uuid` |
| Timestamps | `created_at`, `updated_at` as `timestamptz(3)` on every table |
| Soft delete | `deleted_at timestamptz NULL` on records needing history (customers, employees, vehicles, contracts…) |
| Tenancy | Every organization-owned table has `organization_id uuid NOT NULL` FK + index (usually composite with the most common filter) |
| Money | `Decimal @db.Decimal(14, 2)` – never floats |
| Quantities | `Decimal @db.Decimal(12, 3)` + unit enum (`KILOGRAM`, `TONNE`) |
| Enums | Prisma enums for fixed state machines (statuses, types) |
| Financial history | Invoices/payments are never hard-deleted; corrections via cancellation/credit records |
| Audit logs | Append-only; application role has no UPDATE/DELETE path |

---

## Implemented Models

### 1. `system_settings` – `SystemSetting`
Platform-wide configuration managed by the Super Administrator.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK, default `uuid()` |
| key | varchar(120) | UNIQUE, NOT NULL |
| value | jsonb | NOT NULL |
| description | varchar(500) | NULL |
| is_public | boolean | NOT NULL, default false |
| created_at | timestamptz(3) | NOT NULL, default now() |
| updated_at | timestamptz(3) | NOT NULL, auto-updated |

### 2. `users` – `User`
User accounts across all platform and organization levels.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK, default `uuid()` |
| email | varchar(254) | UNIQUE, NOT NULL |
| password_hash | varchar(255) | NOT NULL |
| first_name | varchar(100) | NOT NULL |
| last_name | varchar(100) | NOT NULL |
| phone_number | varchar(50) | NULL |
| status | UserStatus | NOT NULL, default `ACTIVE` (`ACTIVE`, `PENDING`, `SUSPENDED`) |
| is_super_admin | boolean | NOT NULL, default false |
| last_login_at | timestamptz(3) | NULL |
| created_at | timestamptz(3) | NOT NULL, default now() |
| updated_at | timestamptz(3) | NOT NULL, auto-updated |

### 3. `refresh_tokens` – `RefreshToken`
Hashed refresh tokens for JWT session rotation.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK, default `uuid()` |
| token_hash | varchar(255) | UNIQUE, NOT NULL |
| user_id | uuid | FK -> `users.id` (ON DELETE CASCADE) |
| revoked_at | timestamptz(3) | NULL |
| expires_at | timestamptz(3) | NOT NULL |
| created_at | timestamptz(3) | NOT NULL, default now() |

### 4. `organizations` – `Organization`
Municipal sanitation authorities and private waste management companies.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK, default `uuid()` |
| name | varchar(200) | NOT NULL |
| type | OrganizationType | NOT NULL (`MUNICIPALITY`, `PRIVATE_COMPANY`) |
| status | OrganizationStatus | NOT NULL, default `PENDING` (`PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED`) |
| registration_number | varchar(100) | NOT NULL |
| tax_number | varchar(100) | NULL |
| email | varchar(254) | NOT NULL |
| phone | varchar(50) | NOT NULL |
| address | text | NULL |
| city | varchar(100) | NULL |
| country | varchar(100) | NULL |
| rejection_reason | text | NULL |
| created_at | timestamptz(3) | NOT NULL, default now() |
| updated_at | timestamptz(3) | NOT NULL, auto-updated |

### 5. `organization_memberships` – `OrganizationMembership`
User association with an organization and declared role.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK, default `uuid()` |
| user_id | uuid | FK -> `users.id` (ON DELETE CASCADE) |
| organization_id | uuid | FK -> `organizations.id` (ON DELETE CASCADE) |
| role_title | varchar(100) | NOT NULL |
| is_default | boolean | NOT NULL, default true |
| status | MembershipStatus | NOT NULL, default `ACTIVE` (`ACTIVE`, `INACTIVE`) |
| created_at | timestamptz(3) | NOT NULL, default now() |
| updated_at | timestamptz(3) | NOT NULL, auto-updated |

Unique constraint: `@@unique([user_id, organization_id])`.

### 6. `audit_logs` – `AuditLog`
Security and operational audit trail.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK, default `uuid()` |
| user_id | uuid | NULL, FK -> `users.id` (ON DELETE SET NULL) |
| organization_id | uuid | NULL, FK -> `organizations.id` (ON DELETE SET NULL) |
| action | varchar(100) | NOT NULL |
| entity | varchar(100) | NOT NULL |
| entity_id | varchar(100) | NULL |
| details | jsonb | NULL |
| ip_address | varchar(45) | NULL |
| user_agent | varchar(255) | NULL |
| created_at | timestamptz(3) | NOT NULL, default now() |

Indexes on `(organization_id, created_at)`, `(user_id, created_at)`, `(action, created_at)`.

---

## Migration Log

| Phase | Migration Name | Applied Changes |
|:---:|:---|:---|
| 01 | `20261125054520_init_foundation` | Created `system_settings` table |
| 02 | `20261125062650_add_auth_and_organizations` | Created `users`, `refresh_tokens`, `organizations`, `organization_memberships`, `audit_logs` tables and enums |
