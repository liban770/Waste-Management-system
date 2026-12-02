# Business Workflows

## 1. Municipal collection workflow

```mermaid
flowchart TD
  A["Configure districts"] --> B["Register neighborhoods"]
  B --> C["Create collection schedules"]
  C --> D["Establish routes"]
  D --> E["Register vehicles"]
  E --> F["Register employees"]
  F --> G["Assign teams"]
  G --> H["Collection operations"]
  H --> I["Record collected quantities"]
  I --> J["Supervisor verifies"]
  J --> K["Reports"]
```

## 2. Private company workflow

```mermaid
flowchart TD
  A["Company registers (PENDING)"] --> B{"Platform admin review"}
  B -- approve --> C["ACTIVE: configure services"]
  B -- reject --> R["REJECTED"]
  C --> D["Customers register"]
  D --> E["Subscribe or request collection"]
  E --> F["Schedule"] --> G["Assign employees and vehicles"]
  G --> H["Collect"] --> I["Record collection"]
  I --> J["Generate invoice"] --> K["Record payment"] --> L["Monitor performance"]
```

## 3. Customer workflow

1. Create account → 2. Personal information → 3. Add collection address → 4. Select service →
5. Submit collection request → 6. Confirmation → 7. Track progress → 8. Completion notification →
9. View invoices & payments → 10. Submit complaints.

## 4. State machines

### Organization

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> ACTIVE: approve
  PENDING --> REJECTED: reject
  ACTIVE --> SUSPENDED: suspend
  SUSPENDED --> ACTIVE: activate
```

### Collection request

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> APPROVED
  PENDING --> CANCELLED
  APPROVED --> SCHEDULED
  SCHEDULED --> ASSIGNED
  ASSIGNED --> IN_PROGRESS
  IN_PROGRESS --> COMPLETED
  IN_PROGRESS --> FAILED
  APPROVED --> CANCELLED
  SCHEDULED --> CANCELLED
  ASSIGNED --> CANCELLED
  FAILED --> SCHEDULED: reschedule
```

### Complaint

`SUBMITTED → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED`; `UNDER_REVIEW → REJECTED`.

### Invoice

`DRAFT → ISSUED → PARTIALLY_PAID → PAID`; `ISSUED/PARTIALLY_PAID → OVERDUE` (due date passed); `DRAFT/ISSUED → CANCELLED`.

### Vehicle

`AVAILABLE ⇄ ASSIGNED ⇄ IN_SERVICE`; any → `UNDER_MAINTENANCE` / `OUT_OF_SERVICE`. Only `AVAILABLE` vehicles accept new assignments.

Transitions are enforced in backend services; every status change is audit-logged.
