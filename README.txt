STOOGES DIECAST ORDER MANAGER – V1.0.4

STATUS: FRONT-END PREVIEW ONLY

V1.0.4 includes:
- Main Menu 03 renamed to PARTNER ALLOCATION with PARTNER ALLOCATION, SUPPLIER SUBMISSION and ORDER SUMMARY subcolumns.
- Item allocation entry for Nick, Nel and Scuby, with automatic totals.
- Supplier-facing consolidated output that excludes partner breakdown.
- Copy supplier order and internal breakdown actions, plus session-only submission history.
- Main Menu 10 PERSONAL WORKSPACE, standalone, with customer database, customer orders, customer search, invoice preview, payment tracker and personal sales report.
- Product image lookup workflow: opens Google Images using item code/brand/name; user pastes a direct image URL and confirms it. If no usable link exists, temporary local image upload is available as a fallback.
- Product image thumbnails and read-only item details in Item Listing and Quick Search.
- Search results no longer open the item edit form by default.

IMPORTANT LIMITATIONS:
- This is still a front-end preview. There is no Supabase connection, real authentication, shared database, cloud storage, or database-level Row Level Security.
- Personal Workspace privacy is a UI/demo concept only in this build. Do not enter real customer personal data. True privacy requires Supabase Auth + RLS before go-live.
- Allocation, customer orders, image links/uploads, supplier submissions and revisions are session-only and are not guaranteed to persist after refresh or across devices.
- The image lookup launches Google Images; it does not scrape Google results automatically. The user must choose and confirm a valid direct image URL. This avoids pretending an external search API is connected.
- PDF invoice export and live payment integrations are not connected.
- WhatsApp Order Import has been removed from the roadmap; partner quantities are entered manually while checking WhatsApp conversations.

UPLOAD TO GITHUB PAGES:
Repository upload: https://github.com/nicque89/STOOGES-DIECAST-ORDER-MANAGER/upload/main
Live app: https://nicque89.github.io/STOOGES-DIECAST-ORDER-MANAGER/
Replace the existing root files and assets with the files in this ZIP.
