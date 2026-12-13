# Pontevedra Tourism Platform

A tourism information platform for the Municipality of Pontevedra, Capiz, Philippines. It has two parts: a public-facing site where visitors browse destinations, events, and news, and an admin dashboard where staff manage that content.

Built with [Next.js](https://nextjs.org) (App Router), [Supabase](https://supabase.com) (database, storage, auth), and TypeScript.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the public site. The admin dashboard is under `/admin` (requires sign-in).

Environment variables needed (add to `.env.local`):

```
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_URL=your-project-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Copy `.env.example` to `.env.local` and fill in values from the Supabase project settings.

## Project Structure

```
app/
  page.tsx                          # Public homepage
  admin/
    gallery/page.tsx                # Gallery upload manager
    events/page.tsx                 # News & events manager
    (locations)/                    # Uses ResourceManager for each category
  services/
    supabase/
      admin/
        add_location/route.ts       # Create a location
        update_location/route.ts    # Edit a location
        delete_location/route.ts    # Delete a location (+ its image)
        retrieve_location/route.ts  # Fetch by category, or counts for "all"
        gallery/route.ts            # Bulk image upload
        retrieve_gallery/route.ts
        delete_gallery/route.ts
        news/route.ts               # Create a news post
        retrieve_news/route.ts
        delete_news/route.ts
        events/route.ts             # Create an event
        retrieve_events/route.ts
        delete_events/route.ts
      auth/signin/route.ts
    jwt/
      auth/route.ts
      verify/route.ts
      deauth/route.ts
config/
  json_route.json                   # Central map of every API path
utilities/
  Fetch_to.ts                       # JSON POST/GET wrapper used everywhere
  Fetch_toFile.ts                   # multipart/form-data wrapper for uploads
```

Every route the frontend calls is looked up through `json_route.json` rather than hardcoded strings, so a path only needs to change in one place.

## Data Model (Supabase)

Six location category tables, all with the same shape:

| Table | Category label |
|---|---|
| `barangay` | Barangay |
| `beaches` | Beaches |
| `cafe` | Cafe |
| `heritage` | Heritage |
| `resort` | Resort |
| `touristspot` | Tourist Spot |

Columns: `id`, `name`, `locations`, `facebook_page`, `gmail`, `transportations` (jsonb array of `{type, description}`), `about`, `image_src`, `iframe_link`, `image_dir`.

Supporting tables:

- **`gallery`** — `image_link`, `src_path` (standalone image uploads, no category).
- **`news`** / **`event`** — `locations_type`, `located_in`, `description`, plus six nullable foreign key columns (`barangay_id`, `beaches_id`, `cafe_id`, `heritage_id`, `resort_id`, `touristspot_id`), one per category. A `CHECK` constraint enforces that exactly one of the six is filled per row. `event` additionally has a `date` column.

This "one column per possible table" pattern exists because Postgres can't have a single foreign key reference multiple tables conditionally — each news/event post can point at a barangay *or* a beach *or* a cafe, etc., and the six-column approach keeps real FK enforcement (with `ON DELETE CASCADE`, so deleting a location also removes any news/events that referenced it).

## Admin Features

- **Location management** (`ResourceManager` component, reused per category): list, search, view details, edit, and delete with a 5-second undo window before the delete actually hits the database.
- **Gallery**: bulk image upload to Supabase Storage, live preview grid of previously uploaded images, per-image delete (removes both the storage file and the database row).
- **News & Events**: two-step location picker (choose a category, then choose a specific place in that category), posts show newest-first.
- All list views auto-refresh after create/update/delete so the admin never needs to manually reload.
- **Admin invitations**: the existing administrator accounts are retained as `MAIN_ADMIN`; invitations create `ADMIN` accounts after a single-use, 48-hour setup link is accepted.

Admin invitation email is sent by server routes. Configure these server-only values in `.env.local` and the production deployment environment:

```
SMTP_HOST=your-smtp-host
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
SMTP_FROM=Tourism SmartHeritage Pontevedra <no-reply@example.com>
NEXT_PUBLIC_SITE_URL=https://your-site.example
```

`NEXT_PUBLIC_SITE_URL` is optional for local development; invitation links use the current request host when it is unset. SMTP credentials are read only by server routes and are never sent to the browser.

## Supabase Auth Migration

Admin sign-in uses Supabase Auth. Admin roles and active status are stored separately in `public.admin_profiles`.

Admin sign-in uses Supabase Auth, with roles and active status stored in `public.admin_profiles`. The invitation and security migrations are kept in `supabase/migrations`; check `supabase migration list --linked` for the target project before applying migrations. The migrations already recorded for production include `20261210_admin_invitations.sql`, `20261210120000_supabase_auth_admin_profiles.sql`, `20261213120000_admin_invitation_single_use.sql`, and `20261213130000_admin_security_and_audit.sql`.

This deployment preserves existing linked Auth identities and profiles. Do not run a bulk account importer as part of this deployment. New administrator accounts are created through the existing invitation flow with the `ADMIN` role. During the rollback window, invitations, password changes, and status changes keep legacy `public.auth` rows synchronized.

## Public Site Features

- Destination sections per category, each pulling live data from `retrieve_location`.
- A destination detail modal showing description, Facebook/contact info, transportation options, and a real embedded map — all sourced from the record's actual data, with graceful fallbacks (a generic Pontevedra map, a gradient placeholder image, "N/A" text) when a field is empty.
- A location map section with a two-step dropdown (category, then place) that renders that place's saved Google Maps embed link.
- A search bar that live-filters across all destinations by name and location, with results opening straight into the detail modal.
- Latest News and Upcoming Events sections, sourced from the `news`/`event` tables and matched back to their location's photo where available.
- A gallery section pulling every uploaded image.

## Known Constraints

- `iframe_link` must be a Google Maps **embed** URL (from Maps → Share → Embed a map), not a regular share link (`maps.app.goo.gl/...`) — Google blocks share links from loading inside an `<iframe>`.
- Free-text fields like `facebook_page` aren't validated on entry, so display code normalizes URLs (adding `https://` if missing) before using them as links.

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
