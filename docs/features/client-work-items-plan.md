# Client work items (feature requests, bug reports, change lists)

## Status

| Field | Value |
|-------|-------|
| Status | shipped |
| Owner session | Orchestrator session, one agent and one PR per slice |
| Last updated | 2026-12-13 |
| Related PR / branch | #78 (foundation), #79 (client portal), #80 (admin), #81 (import), #82 (export and docs), #85 (portal Requests merge), #101 (admin billing), portal billing (#99) |

## Why

Clients send change lists as spreadsheets (SES Electric sent a "Developer assignments" sheet with Order, Priority, Status, Where, Exact change, Done when / dependency). We want those lists in the app: a client can add an item in the portal or upload a CSV / Excel sheet, the studio updates each item's status, and both sides see the same list.

## Data model

`workItems/{id}`, written only through the Admin SDK (server actions), read by the owning client and admins.

| Field | Type | Notes |
|---|---|---|
| uid | string | The client (account holder) the item belongs to. |
| order | int >= 1 | Position in the client's list. New items go to the end (max + 1). Imports keep the sheet's order column, or row order when it is missing. |
| priority | `quick_win` \| `next` \| `later` | Labels: Quick win, Next, Later. |
| kind | `feature` \| `bug` \| `content` \| `other` | Labels: Feature, Bug, Content, Other. Not in the SES sheet; imports default to `other`. |
| status | `to_do` \| `in_progress` \| `blocked` \| `in_review` \| `done` \| `wont_do` | Labels: To do, In progress, Blocked, Ready for review, Done, Won't do. New items start `to_do`. |
| where | string, 1..120 | Page or area ("Home + Services", "Header + footer"). |
| change | string, 1..2000 | "Exact change": what to do. |
| doneWhen | string, 0..1000, optional | "Done when / dependency": acceptance check or what it waits on. |
| source | `portal` \| `admin` \| `import` | How it was created. |
| importId | string, optional | Shared by every item from one uploaded file. |
| createdBy | string | uid of whoever created it (client or admin). |
| createdAt | Date | |
| updatedAt | Date | |

Rules: a client can only read their own items (`uid == request.auth.uid`); admins read all; no client-side writes. Queries list by `uid` ordered by `order`, so `firestore.indexes.json` gets a `workItems (uid ASC, order ASC)` composite index.

Who can change what: clients create items (form or upload) and see every field. Only admins change status, priority, kind, order and text, or delete an item. Clients cannot edit or delete after submitting (they add a follow-up item or ask the studio).

## Spreadsheet format (import and export)

One header row, then one item per row. The header row may sit below a title row (the SES sheet has a banner in row 1), so the importer scans the first 10 rows for the first row that contains at least the `Where` and `Exact change` headers. Headers match case-insensitively, ignoring punctuation and extra spaces:

| Field | Accepted headers |
|---|---|
| order | Order, #, No, Number |
| priority | Priority |
| status | Status |
| kind | Type, Kind, Category |
| where | Where, Area, Page, Location |
| change | Exact change, Change, Description, Request, Details |
| doneWhen | Done when / dependency, Done when, Dependency, Acceptance, Acceptance criteria |

Values match labels or ids case-insensitively ("Quick win", "quick_win", "QUICK WIN"). Empty priority means `next`, empty status `to_do`, empty kind `other`, empty order means row position. Fully blank rows are skipped. A row with an unknown value or a missing Where / Exact change is reported with its sheet row number and is not imported; the user sees a preview with the errors and confirms before anything is written. Limits: 1 MB file, 500 items. Accepted files: `.csv` and `.xlsx` (first worksheet). Clients importing always get `status: to_do` regardless of the sheet (only admins set status); admin imports keep the sheet's status.

Export writes the same columns in this order: Order, Priority, Status, Type, Where, Exact change, Done when / dependency.

## Slices (one PR each, in order)

1. **Foundation:** zod schemas and types, labels in `lib/content/`, `workItems` repository, rules + rules tests, index, `work-item-service` (client create, admin create, list for client, admin update, admin delete, next order). No UI.
2. **Client portal:** `/portal/work-items` list (table like the sheet, status badges) and "Add a request" form; portal nav link; e2e + axe.
3. **Admin:** `/admin/work-items` across clients with client and status filters, inline status change, edit and delete; a Work items section on `/admin/clients/[uid]` with "Add item"; admin nav link; e2e + axe.
4. **Import (ETL):** CSV and XLSX parsing, header detection, normalization, preview with row errors, confirm; on the portal page (client's own list) and on the admin client page (for that client); a downloadable template; e2e with fixture files.
5. **Export and docs:** "Download CSV" on the portal and admin client page in the sheet's column order; update the main feature plan and README.

## Handoff

### Done

- All five slices shipped. Clients add items and import sheets on `/portal/requests?tab=changes` (originally `/portal/work-items`); admins see every client's list on the Changes & bugs tab of `/admin` (`?tab=changes`, originally `/admin/work-items`), change status inline, edit, delete, and add or import items from `/admin/clients/[uid]`.
- Issue #85 merged the client's change list into the portal's Requests page. `/portal/requests` opens with two actions, "Start a new project" (the Start a project form) and "Request a change or report a bug" (the add form), above two link tabs driven by `?tab=`: Projects (default, project requests) and Changes & bugs (`?tab=changes`, the change list with Import a sheet and Download CSV). Client-facing copy calls work items "changes"; code keeps the `workItem*` names. `/portal/work-items` redirects to `/portal/requests?tab=changes` and is no longer in the portal nav; its `export.csv` and `template.csv` routes stay where they are. The tabs are the generic `TabLinks` component in `components/navigation/tab-links.tsx`.
- Issue #86 did the same on the admin side. `/admin` is titled Requests and has two link tabs driven by `?tab=`: Projects (default, the project requests table with its status filter, `?status=`) and Changes & bugs (`?tab=changes`, every client's work items with the client and status filters, inline status, edit and delete). `adminWorkItemsHref` builds the changes tab's filter links so they keep `tab=changes`. `/admin/work-items` redirects to the tab, keeping its `client` and `status` filters, and is no longer in the admin nav; the server actions live in `app/admin/work-item-actions.ts`.
- Follow-up: the two cards at the top of `/portal/requests` now only switch tabs ("Start a new project" opens Projects, "Request a change or report a bug" opens Changes & bugs, and the open tab's card is highlighted). The Projects tab carries the Start a project button; the Changes & bugs tab has "Request a feature" and "Report a bug" buttons, which open the add form with its Type preset, beside Import a sheet. An info tooltip next to Import a sheet (on the client and admin pages) explains it bulk uploads features and bug reports; a tap opens it too, for touch screens.
- The Request a feature and Report a bug forms open with a "Bulk upload from a sheet" option that closes the form and opens Import a sheet. `ChangeActions` keeps one dialog open at a time; `AddWorkItemDialog` and `ImportWorkItemsDialog` take optional `open` and `onOpenChange` for this.
- Both pages offer "Download CSV" (hidden while the list is empty), written in the sheet's column order with labels, so the file re-imports as the same items. The importer drops the `'` the export puts before text starting with `=`, `+`, `-` or `@`.

### Billing work items (issue #98)

An admin bills a client's work items from `/admin/clients/[uid]`: tick items in the Work items table, then "Bill selected (N)" opens the payment request dialog with one line per item (`Feature: <change>`, trimmed to Checkout's 120 characters; the kind label is left off `other` items) and blank amounts. The admin prices each line, merges them into one package or adds lines, and sends one payment request that stores the items in `paymentRequests.workItemIds` (optional, unique, 1 to 500 ids; older requests have none).

- Billing a batch at one price: picking two or more items opens the dialog on "One price for all N", a single `Package of N changes` line for the admin to price (the client's payment page lists the changes under it). "A price per change" switches to one line per item and is off above 20 items (Checkout's line cap here). Above the table, "Select all (N)" picks every unbilled item, and "Select sheet uploaded <date> (N)" picks the unbilled items of one import (grouped by `importId`, `lib/work-items/imported-sheets.ts`). A request bills up to 500 items, the import cap (`maxPaymentRequestWorkItems`).
- `createForClient` in `lib/services/payment-request-service.ts` checks every id exists (`WorkItemNotFoundError`), belongs to the client (`WorkItemOfAnotherClientError`) and isn't on another open, processing or paid request (`WorkItemAlreadyBilledError`). A canceled request frees its items. Project payment requests never carry work items.
- `workItemBillingStates(paymentRequests)` in `lib/work-items/billing-state.ts` maps each item id to `{ status: "billed" | "paid", paymentRequestId }`: open and processing are billed (shown as "Awaiting payment"), paid is paid, canceled is ignored.
- Billed and paid items show a badge under their status and can't be ticked. The admin Requests page's Changes & bugs tab shows the same badges, from one query for every request with `workItemIds` (`listBillingWorkItems`, a `!=` filter, so no composite index). The payment requests table says how many changes a request covers.
- Read paths for the client portal (issue #99): `getWorkItemService().listPaymentRequestWorkItems(request)` returns the request's items in its order, skipping deleted items and any that aren't the client's; `listWorkItemBillingStates(uid)` gives the billing state of each of a client's items.
- Two admins billing the same item at the same moment could both pass the check; it isn't transactional.
- Issue #107: billed and paid items can't be deleted. On both admin lists (a client's page and the Changes & bugs tab) their Delete button is off with the reason beneath it, and `deleteWorkItem` throws `WorkItemBilledError` when a request that isn't canceled bills the item (`listByWorkItemId`, a lone `array-contains` filter, so no composite index). Editing a billed item is still allowed. Items on canceled requests delete as before.

### Billed work items in the portal (issue #99)

- `/portal/payments/[id]` lists the changes a payment request covers (where and type) under its services, from `listPaymentRequestWorkItems`, read only after `findPaymentEntry` has confirmed the request is the signed-in client's. Requests without `workItemIds` render as before.
- The portal Changes & bugs tab (`/portal/requests?tab=changes`) shows an "Awaiting payment" or "Paid" badge under each billed item's status, from `listWorkItemBillingStates(uid)`. The badge links to that request's portal page.
- `WorkItemBillingBadge` moved to `components/work-items/work-item-billing-badge.tsx`, shared by the admin table and the portal list; given `href` and `linkLabel` it renders as a link.

### Deploy

Before using work items in production, deploy `firestore.rules` (the `workItems` rules) and `firestore.indexes.json` (the two `workItems` composite indexes: `uid, order, createdAt` and `uid, order desc`). Without the indexes the list and "add to the end" queries fail.

The `Deploy Firestore` workflow (`.github/workflows/deploy-firestore.yml`) deploys both whenever a push to `main` changes `firestore.rules`, `firestore.indexes.json`, `firebase.json` or the workflow itself, and can be run by hand from the Actions tab. It needs no secret: it authenticates to Google through workload identity federation, using the `github` pool and `studio-artemis` provider in `studio-artemis-app`, which only accept tokens from this repository's `main` branch. It acts as the `github-firestore-deploy` service account, which has Firebase Rules Admin, Cloud Datastore Index Admin, Service Usage Consumer and Firebase Viewer.

To deploy by hand instead: `npx firebase deploy --only firestore --project prod`.

### Known limits

- Two items added at the same moment can share an order; the list shows the older one first and an admin can renumber them.
- Client imports always start as To do, whatever the sheet says; only admin imports keep the sheet's status.
- Imports take one file of up to 1 MB and 500 rows.
- The admin download's file name uses the client's display name, or their email when they have none: accounts have no company field.
