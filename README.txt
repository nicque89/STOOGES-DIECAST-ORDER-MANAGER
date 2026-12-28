STOOGES DIECAST ORDER MANAGER — V1.0.9
SUPABASE CLOUD SYNC BETA

BASELINE
Built from the user's V1.0.7 authentication foundation package.

WHAT THIS BUILD ADDS
- Shared business data snapshot stored in Supabase table public.app_state.
- Partner-private customer/order/activity snapshot stored separately per partner.
- Loads shared and own-partner snapshots after authentication.
- Writes snapshots to Supabase after local app changes.
- Realtime subscription for app_state changes (requires Realtime publication).
- Visible cloud sync status in the application header.
- Local IndexedDB remains a temporary offline/cache layer.
- No sample business data is included.

IMPORTANT LIMITATIONS
This is a cloud-sync BETA using JSONB snapshots, not a normalized-table integration.
The existing app's business modules have not yet been fully mapped to the relational
tables created in the Supabase setup (suppliers, items, preorder batches, invoices,
reconciliation, etc.). Shared snapshot updates use last-write-wins behavior, so do not
have multiple partners edit the same shared records simultaneously until concurrency
and conflict handling are implemented and tested.
The existing personal customer/order UI is still a basic foundation; verify all
partner-specific behavior with separate authorized accounts before using live customer data.
This build is not approved for production transactions until the end-to-end tests pass.

REQUIRED SUPABASE SETUP
1. Open Supabase Dashboard > SQL Editor.
2. Create a query named SUPABASE V1.0.8 SETUP.
3. Paste and run the complete contents of SUPABASE_V1.0.8_SETUP.sql.
4. Open Project Settings > API > Data API (or Settings > Data API).
5. Ensure public.app_state is included in Exposed tables.
6. Confirm the SQL verification query returns app_state, rls_enabled=true, policy_count=4.
7. Refresh the deployed app. The header should show CLOUD SYNC READY or CLOUD SYNCED.

LOGIN
Use the confirmed Supabase email/password account.
Partner code is read from public.workspace_members for the signed-in user.
Supported partner codes: NICK, SCUBY, NEL.
Do not share passwords. Never place a Supabase Secret key in frontend code.

DATA SEPARATION
Shared snapshot: suppliers, brands, batches, items, allocations, supplier invoices,
partner invoices, shipments and receiving records.
Personal snapshot: customers, customer orders, activity and theme, isolated by partner_code.
COST and profit are not added to customer invoice display by this snapshot layer; review
the invoice UI and data model before production use.

SUPABASE PROJECT
https://ehkdnmgdazdtnvicrvko.supabase.co

GITHUB UPLOADER
https://github.com/nicque89/STOOGES-DIECAST-ORDER-MANAGER/upload/main

LIVE APP
https://nicque89.github.io/STOOGES-DIECAST-ORDER-MANAGER/

DEPLOYMENT
Extract this ZIP and upload the CONTENTS of the STOOGES_DIECAST_ORDER_MANAGER_V1.0.9
folder to the repository root. Keep assets/ at repository root.


V1.0.9 UI FIXES: desktop navigation button is visible; responsive header/logo layout improved; recent activity is a simple list with action, detail, user and timestamp; item numeric fields start blank; ETA is explicitly editable text; preorder item EDIT button stays inside its row. Supabase schema and snapshot sync are unchanged. COST auto-calculation formula is not changed pending confirmation whether Discount/Margin means discount from RRP or markup.
