# Message to paste into a new Claude Code window

Continue the Halal Go delivery project in this repository (branch ccr-1c35f63c-a56hed).
Read CLAUDE.md and docs/SUPABASE_MIGRATION.md first — they contain all decisions and the current state.

Task: migrate the backend from Firebase (Spark) to Supabase (free tier) exactly as planned in
docs/SUPABASE_MIGRATION.md: SQL migration with RLS + security-definer RPC functions (server computes prices),
Edge Functions (admin-create-seller, push via FCM), switch the three apps and packages/shared to supabase-js
(keep the screens and UX), replace Cloudinary with Supabase Storage, port the end-to-end + cheating tests,
update the GitHub workflows (deploy-supabase + Android APKs) and the README with click-by-click steps for me.
Everything must stay free (no payment card) and the UI stays in Azerbaijani.
When done, check that the GitHub Actions builds are green and tell me the steps I need to do.
