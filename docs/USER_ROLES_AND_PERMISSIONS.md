# User Roles & Permissions

> Status: **design** (implementation in Phases 02–03).

## Model

- **Permissions** are atomic strings `resource:action` (e.g. `customers:create`, `invoices:approve`).
- **Roles** are named bundles of permissions. System roles are seeded; organizations may later define custom roles (scoped to their organization).
- **Users** receive roles through an **OrganizationMembership** (user × organization). Platform roles use a membership with no organization (platform scope).
- The backend resolves the effective permission set from the database on each request (cached per token lifetime). **The frontend never decides authorization**; it only hides UI the user cannot use.
- Super Admin is a seeded platform-scope role holding `platform:*`; it is never inferred from a client-supplied value.

## Scopes

| Scope | Applies to | Data visibility |
| --- | --- | --- |
| Platform | Super Administrator, Platform Support Administrator | Cross-organization (support: read-mostly) |
| Organization | Municipal/Company Administrator, Operations Manager, Supervisor, Finance Officer, Driver, Waste Collector | Only their organization |
| Self | Customer | Only their own customer account(s) and records |

## System roles

| Role | Scope | Summary |
| --- | --- | --- |
| SUPER_ADMIN | Platform | Full platform access, organization approval, platform admins, settings, audit logs |
| PLATFORM_SUPPORT | Platform | Assist organizations, view activity, manage support requests |
| MUNICIPAL_ADMIN | Organization (MUNICIPALITY) | Full municipal operations |
| COMPANY_ADMIN | Organization (PRIVATE_COMPANY) | Full company operations |
| OPERATIONS_MANAGER | Organization | Collections, schedules, routes, vehicles, assignments |
| SUPERVISOR | Organization | Monitor teams, verify collections |
| FINANCE_OFFICER | Organization | Invoices, payments, balances, financial reports |
| DRIVER | Organization | Own vehicle, routes, schedules |
| WASTE_COLLECTOR | Organization | Own tasks, submit collection records |
| CUSTOMER | Self | Profile, addresses, requests, invoices, complaints |

## Draft permission matrix

Legend: ● full · ◐ limited/own · ○ read-only · – none

| Resource | SA | PS | MA/CA | OM | SUP | FIN | DRV | COL | CUS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| organizations | ● | ○ | ◐ own | – | – | – | – | – | – |
| users / roles | ● | ○ | ◐ org | – | – | – | – | – | – |
| geography | ● | ○ | ● | ○ | ○ | – | ○ | ○ | – |
| customers | ○ | ○ | ● | ● | ○ | ○ | – | – | ◐ self |
| collections | ○ | ○ | ● | ● | ◐ verify | ○ | ◐ assigned | ◐ assigned | ◐ own |
| schedules / routes | ○ | ○ | ● | ● | ○ | – | ○ assigned | ○ assigned | – |
| vehicles | ○ | ○ | ● | ● | ○ | – | ○ assigned | – | – |
| employees | ○ | ○ | ● | ◐ | ○ team | – | – | – | – |
| complaints | ○ | ○ | ● | ● | ◐ | – | – | – | ◐ own |
| illegal dumping | ○ | ○ | ● (municipal) | ● | ◐ | – | – | – | ◐ submit |
| contracts / plans | ○ | ○ | ● | ○ | – | ● | – | – | ○ own |
| invoices / payments | ○ | ○ | ● | – | – | ● | – | – | ○ own |
| reports | ● | ○ | ● | ◐ ops | ◐ team | ◐ finance | – | – | – |
| settings | ● | – | ◐ org | – | – | – | – | – | ◐ prefs |
| audit logs | ● | ○ | ○ org | – | – | – | – | – | – |

The final matrix is seeded in Phase 03 and kept in sync with this table.

## Isolation rule

Every organization-scoped query is filtered by the caller's active `organizationId`. A request for a record that exists in another organization returns **404** (not 403) to avoid leaking existence.
