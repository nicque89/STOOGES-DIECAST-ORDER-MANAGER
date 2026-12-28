STOOGES DIECAST ORDER MANAGER – V1.0.5

STATUS: FRONT-END PREVIEW ONLY

V1.0.5 changes built from V1.0.4 baseline:
- Item Details VIEW now follows the confirmed field order:
  1. SUPPLIER
  2. BATCH LABEL
  3. PO OPENED
  4. BATCH NAME
  5. BRAND
  6. ITEM CODE
  7. ITEM NAME
  8. PACKAGING
  9. RRP
  10. DISCOUNT / MARGIN
  11. COST
  12. PO DEADLINE
  13. ETA
- Item Details shows ETA as one formatted value, not a separate ETA TYPE field.
- Item Listing shows linked batch name, PO opened and PO deadline columns, plus VIEW and EDIT actions.
- Existing four Kaido House sample item records carry labels A-D for their batch submission reference. Labels are batch-scoped and are not global product identifiers.
- Supplier Submission groups output by batch and uses the batch-scoped label.
- ETA date range values are retained on edit and update, with TBA and DELAYED options.
- Long item names and detail values support multiline wrapping.
- Existing Personal Workspace and Partner Allocation preview modules are retained.

DATA NOTES:
- The four Kaido House item codes/names, RRP RM80, 20% discount and RM64 calculated cost are retained as supplied sample records.
- Batch context shown on these sample items is KAIDO HOUSE (27/12), PO OPENED 27/12/2026 and PO DEADLINE 28/12/2026. Supplier is deliberately shown as NOT LINKED because a verified supplier-to-batch mapping was not available in the build source. Confirm/assign the supplier before treating the batch data as complete.
- These are preview records, not live business records.

NOT INCLUDED / LIMITATIONS:
- No Supabase connection, authentication, shared database, cloud storage or database-level Row Level Security.
- Partner allocations, customer orders, submissions and images remain session/demo preview data.
- Supplier Invoice manual entry, partner invoice allocation, invoice-vs-partner reconciliation and add-on detection are still pending implementation; this build does not claim those workflows are operational.
- Smart autocomplete is currently native datalist-based for selected fields, not a fully unified autocomplete component across all modules.
- Google Images lookup is a manual search-and-confirm flow, not automatic API image matching.
- No WhatsApp Order Import.

GITHUB PAGES:
Repository upload: https://github.com/nicque89/STOOGES-DIECAST-ORDER-MANAGER/upload/main
Live app: https://nicque89.github.io/STOOGES-DIECAST-ORDER-MANAGER/
Replace the existing root files and assets with the files in this ZIP.
