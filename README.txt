STOOGES DIECAST ORDER MANAGER — V1.0.2 FIX BUILD

PACKAGE CONTENTS
- index.html: responsive dashboard and module shell
- styles.css: responsive light/dark themes, portrait/landscape layouts
- app.js: navigation, theme toggle, uppercase item display, interactive add-item batch preview
- assets/stooges-logo.png: supplied STOOGES logo, shown on a light rectangular header panel
- manifest.webmanifest: install metadata

V1.0.2 FIXES
- Batch name / number is optional.
- Create New Batch includes an Add Item dialog; multiple items can be added to one batch preview.
- Item code and item name are converted to uppercase in the Add Item flow and sample item views.
- Header logo is clickable and returns to Dashboard.
- Header logo sits on a light rectangular panel so its black artwork remains visible on the dark theme.
- Light Mode and Dark Mode toggle; preference is remembered locally on the same browser/device.
- Improved responsive layouts for phone portrait, landscape and desktop; page-level horizontal overflow is prevented and wide tables scroll inside their own container.

IMPORTANT LIMITATIONS
This is still a FRONT-END PREVIEW. Sample dashboard and sample module records are intentionally retained so the workflow can be reviewed. The Add Item / Save Batch Preview controls only demonstrate the interface; they do not persist records to a database. Login, Supabase/cloud database, multi-device synchronization, real save/edit operations, uploads, and production security are not connected. Theme preference is stored only in the current browser/device.

DEPLOY
Upload/replace the package files in the GitHub repository root, including the assets/ folder. Keep the logo at assets/stooges-logo.png. GitHub Pages should use branch main and folder /(root).
