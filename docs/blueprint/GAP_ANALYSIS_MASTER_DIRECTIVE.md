# Gap Analysis & Reconciliation Register · Master Directive Audit
**Haseeb Autos ERP (v3.3.5-SOT)**  
**Audit Scope:** Full codebase re-audit against Master PRD, operational workflows, and Owner-Controlled Zero-Code Platform requirements.

---

## 1. Existing Project Baseline & Audit Summary

| Functional Area | Existing Implementation | Identified Limitations & Gaps | Target Enhancement in this Directive | Priority |
|---|---|---|---|---|
| **1. Order Management** | `Orders.tsx` had generic order list with channel pills | All order types shared a single flat structure; no distinct separation between Customer Sourcing Demands, Sales Orders, Marketplace Orders, and POs; lineage was untraced | Create 4 distinct order categories, independent state machines, and end-to-end traceable lineage (#CD → #PR → #PO → #GRN → #SA → #SI → #DC → #GP) | **Critical** |
| **2. Warehouse Fulfillment** | `Warehouse.tsx` had basic 4 steps with mixed single/batch picking | Warehouse receiving (GRN) was separated into purchasing; lack of physical gate entry, physical discrepancy sorting (good/damaged/short), and dock receiving bay | Unify 4 Amazon/Walmart stages: Receive & Store (Dock GRN), Pick & Collect (Two-column split grid with empty start), Verify Pack & Label (QC scale bench), Dispatch & Ship (Carrier manifest) | **Critical** |
| **3. Field Distribution & Van Sales** | Rudimentary route salesman concept mentioned in brief | No dedicated van distribution module; van was not modeled as a mobile stock location; no Stock Issue Voucher (#SIV) or Gate Pass (#GP); no daily settlement reconciliation formula | Build dedicated `VanDistribution.tsx` module with van inventory ledger, stock requisition, route invoicing, customer returns vs transit damage, and exact daily settlement formula | **Critical** |
| **4. Owner Freedom & Module Management** | `PowerPanel.tsx` had 19 settings tabs, but modules were basic toggles | No distinction between "Disable" (temporary off) vs "Uninstall" (remove package while protecting history); no plugin manager; no visual layout builder; no document template designer | Build dedicated Module Manager (Disable vs Uninstall with history protection), Plugin & Extension Manager, Document & Print Designer, and Visual Layout Builder | **Critical** |
| **5. Settings Actual Control** | Policies persisted in `db.policies` and `localStorage` | Some settings lacked live visual reflection across all screens; needed guaranteed propagation to database, validation, and UI | Enforce real database-backed settings with live event propagation, audit logging, and role-based overrides | **High** |

---

## 2. Detailed Gap Register

### GAP-01: Order Category Isolation
- **Existing:** Orders used a single `OrderSchema` with a `channel` tag.
- **Problem:** Customer sourcing demands (unstocked items requiring advance deposit *Bayana*) were confused with immediate stock sales and e-commerce marketplace orders.
- **Correction:** Implement distinct views, document numbering, and lifecycle rules for:
  1. `Customer Demand` (`#CD-XXXXX`)
  2. `Purchase Order` (`#PO-XXXXX`)
  3. `Sales Order` (`#SO-XXXXX` / `#INV-XXXXX`)
  4. `Marketplace Order` (`#MKT-XXXXX` — Daraz, Shopify, Amazon) with strict existing inventory allocation only.

### GAP-02: Van Distribution & End-of-Day Settlement
- **Existing:** Salesmen were only tracked as users; van stock was not segregated from main warehouse.
- **Problem:** Stock issued to a van disappeared or was treated as sold; shortages at end of day were uncalculated or silently hidden.
- **Correction:** Model vans as mobile stock locations (`branchId: 'van-01'`). Enforce:
  $$\text{Expected Remaining} = \text{Stock Issued} - \text{Sold} + \text{Returns} - \text{Damaged}$$
  $$\text{Discrepancy} = \text{Counted} - \text{Expected}$$
  Provide immutable `Daily Settlement Sheet #DS-XXXXX` with cash, stock, and credit reconciliation.

### GAP-03: Owner Freedom — Disable vs. Uninstall
- **Existing:** Feature toggles in Power Panel only toggled boolean flags.
- **Problem:** Owner could not manage installable modules or plugins, and disabling could risk data loss if unmanaged.
- **Correction:** Implement modular package lifecycle:
  - **Disable:** Hides module from navigation, suspends API routes; all data and transactions remain intact.
  - **Uninstall:** Removes module package and configuration; historical orders, ledger entries, and audit records remain permanently protected and read-only.

### GAP-04: Document & Print Designer
- **Existing:** Hardcoded text templates for receipts and challans.
- **Problem:** Owner had to edit code to change company logo, header/footer, terms & conditions, or layout of Invoices, POs, GRNs, Challans, and Gate Passes.
- **Correction:** Visual Document Designer in Power Panel allowing live customization of document headers, footers, logos, signature lines, and field visibility.
