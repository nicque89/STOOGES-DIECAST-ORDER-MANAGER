STOOGES DIECAST ORDER MANAGER — V1.0.3

PACKAGE CONTENTS
- index.html: responsive dashboard and module shell
- styles.css: responsive themes, compact phone cards, form and modal styles
- app.js: navigation, sample catalogue search, item add/edit preview, supplier list preview, batch naming automation
- assets/stooges-logo.png: transparent-background header logo
- manifest.webmanifest: PWA install metadata

V1.0.3 CHANGES
- Removed the white canvas surrounding the header logo; the logo background is transparent and displayed on a theme-aware navy panel in both Light and Dark Mode.
- Moved the version indicator into the header; removed version text from footer.
- Added global compact card/list layouts for data tables on phone-sized screens; desktop/tablet retain tables.
- Added tap-to-view record detail previews for table/list records.
- Quick Item Search and module item search now search the sample item catalogue by code, name and brand, and open the item form/details.
- Item Listing supports adding and editing items through the same Add Preorder Item form. Existing item fields are prefilled and the button changes to UPDATE ITEM in edit mode.
- Added compact packaging checkboxes under Item Name: BOX, BLISTER, SET ONLY, CASE ONLY.
- Cost recalculates live from RRP and Discount/Margin and remains locked.
- Create New Batch now asks for Pre-Order Open Date, Supplier, Brand and PO Closing/Deadline. Batch Name is generated as BRAND (DD/MM).
- Supplier Management sample list supports add, edit and archive within the current browser session.
- Added touch-action: manipulation to reduce unwanted double-tap zoom on controls.
- Sample records are more coherent and cross-referenced across the preview modules.

IMPORTANT LIMITATIONS
This remains a FRONT-END PREVIEW. Changes to items, suppliers and batches exist only in the current page session and are not saved to a shared database. Login, Supabase/cloud database, multi-device synchronization, persistent create/edit operations, cloud image storage, real invoice/payment/receiving workflows and production security are not connected. Sample data is illustrative and must not be treated as business records. The PWA manifest still references the wide logo file; a dedicated square home-screen icon is a remaining refinement.

DEPLOY
Upload/replace the package files in the GitHub repository root, including the assets/ folder. Keep the logo at assets/stooges-logo.png. GitHub Pages should use branch main and folder /(root).
