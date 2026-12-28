STOOGES DIECAST ORDER MANAGER — V1.0.7
SUPABASE AUTHENTICATION FOUNDATION

WHAT CHANGED FROM V1.0.6
- Added Supabase Auth email/password login.
- Restores an existing Supabase session on refresh.
- Checks access to the user's workspace after login.
- Added sign-out.
- Uses the STOOGES Singapore Supabase project.
- Removed all bundled demo suppliers, brands, batches, items and allocations.
- Starts with empty local module data; V1.0.6 local demo database is not imported.
- Added a visible notice that business modules are not cloud-synced in this build.

IMPORTANT
This is an initial authentication and connection foundation build, NOT the completed cloud-sync application.
The existing business modules still use local browser storage. Do not enter live business records yet.
Shared Master Data, preorder/allocation, supplier and partner invoices, reconciliation, personal workspace,
private customer records, cloud image uploads and cross-device sync still require their Supabase data-layer
integration and end-to-end testing.

LOGIN
Use the confirmed email account created in Supabase Authentication.
Enter the password set for that account. Do not put a password or Supabase secret key in source files.
The publishable key included in app.js is intended for frontend use. Never expose a Supabase Secret key.

SUPABASE PROJECT
https://ehkdnmgdazdtnvicrvko.supabase.co

GITHUB UPLOADER
https://github.com/nicque89/STOOGES-DIECAST-ORDER-MANAGER/upload/main

LIVE APP
https://nicque89.github.io/STOOGES-DIECAST-ORDER-MANAGER/

DEPLOYMENT
Upload the contents of this ZIP's STOOGES_DIECAST_ORDER_MANAGER_V1.0.7 folder to the repository root.
Do not upload the containing folder itself. Keep assets/ at repository root.
