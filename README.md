# PrimeNest NG

A premium, verified real-estate marketplace for Nigeria. Search homes to buy, rent or shortlet in Abuja, Lagos, Port Harcourt, Ibadan and Enugu, view them on a map, and check each property's verification status.

> PrimeNest is a working name and the listings are demo data (AI-generated photos, placeholder agent phone numbers) until real listings are added.

## Status

| Area | State |
| --- | --- |
| Homepage (hero search, featured listings from the database, scroll count-up numbers) | Done |
| Search with filters, sort, grid/list/map views, "near me" | Done |
| Property details (gallery, verification banner, map, nearby facilities, WhatsApp inquiry, similar listings) | Done |
| Database, security rules, storage buckets, duplicate-listing protection | Done |
| Login and accounts (register, login, password reset, profile, saved favourites, inquiries and inspection requests stored per user) | Done |
| Agent/owner dashboard (create/edit listings with photos, ownership documents and GPS pin; approval tracking; availability; inquiries; analytics charts) | Done |
| Admin dashboard | Planned |
| Payments, email notifications | Planned |

## Stack

- **Frontend:** React + TypeScript, built and previewed in [Floot](https://floot.com). TanStack Query, Leaflet with OpenStreetMap tiles (no map API key), lucide-react icons.
- **Backend:** [Supabase](https://supabase.com): Postgres with PostGIS and pg_trgm, Row Level Security on every table, Auth and Storage.
- **Nearby facilities:** OpenStreetMap Overpass API.
- The Supabase JS SDK can't be installed in Floot, so the app calls Supabase's REST API with `fetch` (`helpers/supabaseRpc.tsx`, `helpers/supabaseSelect.tsx`).

## Repository layout

```
base.css                 Design tokens (navy + gold), fonts
components/              Site header/footer/layout, PropertyCard, PropertyMap, SearchFilters,
                         ImageGallery, InspectionDialog, CountUp
helpers/                 Supabase REST helpers, data hooks, formatting
pages/                   / (home), /properties, /property/:slug, /login, /reset-password, /account,
                         /list-property (create/edit), /dashboard
supabase/migrations/     Database schema, functions, RLS policies, storage, demo data
static/__dev/            Design notes
```

The generic UI kit (Button, Input, Select, Dialog, Sheet, Skeleton, Textarea, Badge and so on) is supplied by Floot's project template and is not duplicated here. To run the code you need a Floot project, or you need to supply equivalent components.

## Database

Apply the files in `supabase/migrations/` in order to a Supabase project (SQL editor or `supabase db push`).

- Every property gets a registration ID (`PN-YY-######`), GPS point and normalised address fingerprint.
- **Anti-duplicate rules:** a new listing at the same address, or within 15 m with the same category, bedrooms, type and unit, is flagged for admin review. If the match is already sold or rented, the listing is blocked. A sold or rented property cannot be relisted without an admin.
- **Row Level Security:** the public only sees listings that are verified and available. Owners see their own. Ownership documents live in a private bucket and are visible only to the uploader and admins. Users can't change their own role.
- Search runs through the `search_properties` function (filters, distance, sorting, paging capped at 60).

## Listings and the agent/owner dashboard

- A normal account upgrades itself to **agent** or **owner** from `/list-property` (database function `become_lister`; it can never grant admin).
- New listings are always saved as pending. The database sets the owner, registration ID and slug, so the browser can't forge them, and owners can't approve their own listing.
- Photos go to the public `property-images` bucket; ownership documents go to the private `property-documents` bucket. Both only accept files into the uploader's own folder. The app also checks the real file type from its first bytes, not just the file name.
- Changing the address, city or map pin sends a verified listing back to review. A sold or rented listing can't be made available again without an admin.
- Owners can change only the **status** of inquiries and inspection requests, never the buyer's message (column-level permission).
- Dashboard numbers come from `owner_dashboard_stats()`, which only ever reads the caller's own listings.

## Accounts and authentication

- Supabase Auth over its REST API (`components/AuthProvider.tsx`): email and password, email confirmation, password reset by emailed link, session refresh, sign-out in every tab.
- Registration offers seeker, agent or owner. The database trigger accepts only those three roles; nobody can sign up or edit themselves into `admin`.
- Passwords need at least 10 characters with a letter and a number (client check; also set the minimum in Supabase Auth settings).
- The session token is kept in `localStorage`, as the Supabase SDK does by default. Row Level Security is what protects the data, so keep the site free of XSS (no raw HTML injection).
- `next` redirects after login are limited to paths on this site (`helpers/safeNextPath.tsx`).

**Supabase dashboard settings to apply once the site has a live address:** Authentication, URL Configuration: set the Site URL to the live address and add `<live address>/reset-password` and `<live address>/login` to the redirect allow-list. Otherwise confirmation and reset emails link to the wrong place. For real email volume add a custom SMTP provider, because the built-in sender is heavily rate-limited. Turn on leaked-password protection and set the minimum password length to 10.

## Configuration and security

The Supabase URL and publishable (anon) key are in `helpers/supabaseConfig.tsx`. They are public by design. Security comes from Row Level Security, not from hiding them.

**Never put the `service_role` key, database password or any payment secret key in this repository or in browser code.** Server-side secrets belong in the host's secret store.

## Roadmap

1. Admin dashboard: approval queue, duplicate-report resolution, users, complaints, activity log.
2. Agents, About, Contact, List a Property and legal pages; Paystack/Flutterwave payments; email notifications; a static HTML edition.

## Licence

See `LICENSE`.

## Fake and duplicate listing checks

- A **title document number** (for example a C of O number) is required. The same number on another active listing flags the new one as a duplicate.
- Addresses are normalised (Street/St, Road/Rd, "Plot", "No." ...) before comparing. A pin within 25 m (same unit and type) or 8 m (same unit) also counts as a match.
- Photos are fingerprinted in the browser (SHA-256 plus a visual hash). A listing that re-uses photos from another listing is flagged for admin review. These hashes are a soft signal and a determined cheater can forge them. Admin review is the real control.
- Signed-in users can report a verified listing. Reports go to admins only and never hide a listing automatically.
- Not covered: checking that a photo really shows a property (needs a vision-model API key).

## Admin dashboard (`/admin`)

Only accounts with the `admin` role see it, and the database enforces this with row-level security, so hiding the page is not the control. It has a review queue (documents opened through two-minute signed links, duplicate matches shown side by side, approve with confirmations, reject with a reason the owner sees), reports and complaints, all listings (including relisting sold or rented properties), users (suspend and restore), an activity log and an overview. The first admin is created by promoting a registered account's profile role in the database.

## Feel

- **Smooth scrolling** uses the `lenis` package. It is off when the device asks for reduced motion, and it steps aside inside dialogs, menus and maps.

## Public pages and contact form

About, Agents, Contact, Privacy, Terms and Verification policy pages. The contact form writes to `contact_messages`: anyone can send, only admins can read, a database trigger allows at most 3 messages per email per hour, and a hidden field catches simple bots. The Agents page reads a database function that returns only name, company and photo of agents with a verified listing. Anonymous visitors cannot read profile rows directly (phone numbers and suspension flags are not exposed). The Privacy and Terms pages are drafts and should be reviewed by a Nigerian lawyer before launch.

## Guided photo upload

New listings follow a photo guide: Front, Back and Inside (for land: road side, far end and a boundary or beacon). Photos are shrunk in the browser before upload. For each photo the browser records the location stored in the photo file (EXIF) and the phone's location at upload time. The database measures the distance from each to the map pin (`property_photos`), and reviewers see it in the admin review screen. These values can be faked, so they are a trust signal for reviewers, not proof.

## Virtual walkthrough

Each property page with two or more photos has a **Virtual walkthrough** button. Buyers step through Front, Back and Inside photos in order (arrows, swipe, keyboard, thumbnails, or an auto-play tour). The photo sections come from the guided upload through `listing_walkthrough()`, a database function that returns only photo URLs and sections, and only for listings the public may see. Location data from the photos is never exposed. Not built yet: 360-degree room panoramas.

## Agent listings

An account with the `agent` role can choose "I'm listing for a landlord who isn't available" when creating a listing. Agent listings do not need a title document number but need the landlord's name and phone (stored privately in `listing_authorizations`, readable only by the listing owner and admins) and an uploaded letter of authorization. The database refuses to verify an agent listing that has no `authorization_letter` document (`AUTH_LETTER_REQUIRED`), refuses agent mode for non-agent accounts (`AGENT_ONLY`), and locks the listing mode after creation. Admins see the landlord details and a warning in the review screen and should phone the landlord before approving. The same account may list several flats of one building under one title document number (different unit labels); other duplicate rules still apply.

Document types sent by the form now use the values the database accepts (`helpers/docTypes.tsx`). Earlier versions sent display labels that the database rejected.

## Available agents

The home page has a **Show available agents** button and the browse page has the same button in its filter panel. On the Agents page, **Browse properties** comes first, and the list of agents opens when **Show available agents** is clicked. It lists agents with at least one verified, available listing (`public_agents()`: id, name, company, photo and a count only; suspended accounts are excluded). Each card opens `/agents/<id>`, which shows that agent's available listings. Property pages show a "Listed by" link when the lister is an agent. Agent phone numbers and emails are never listed on these pages; the only phone number a buyer sees is the contact number the lister chose to show on a listing.

## Budget and property requests

The home search has a typed **Your budget** box (naira, formatted as you type; per year for rent). When nothing fits, visitors can open `/request-property` from a link under the home search, the filter panel, or the no-results screen, with their search carried over. The form stores a request in `property_requests`: visitors can only insert (a fixed list of columns, consent required, at least a phone or an email, a hidden bot-trap field); only admins can read or update it. A database trigger allows at most 3 requests per phone (last 10 digits, so `0803...` and `+234803...` match) or email per hour and 200 per hour overall. Admins see requests in the admin dashboard under Reports ("Property requests"), with a WhatsApp link and a new/contacted/closed status. The site WhatsApp contact lives in `helpers/siteContact.tsx`.

## Hotel rooms and event halls

Listers can add a **Hotel room** (priced per night, listing type `shortlet`) or an **Event hall** (priced per event, listing type `event`). These are businesses, so they are verified by business papers instead of a title deed: the form asks for guest capacity, the registered business name and the CAC number (stored privately in `listing_business_details`, readable only by the listing owner and admins) and requires an uploaded business licence or permit. Hotel rooms also need a room name or number (`ROOM_LABEL_REQUIRED`). The database refuses to verify a hotel room or event hall without business details and a `business_licence` document (`BUSINESS_DOCS_REQUIRED`), keeps hotel rooms on `shortlet` and halls on `event`, and returns a listing to review when a non-admin changes its type. Each type has its own photo guide (hotel: exterior, corridor and door, bed area, bathroom, view; hall: exterior, from the entrance, from the stage, stage, parking, restrooms and kitchen), and the virtual walkthrough follows that order. Buyers can filter by hotel rooms, event halls and the Events listing type, and the property request form accepts them too. Migrations 17 and 18 add this; migration 18 was tested in a rolled-back transaction (see `docs/PROGRESS.md`).

## Photo authenticity checks

When a lister uploads a photo, the browser first reads the hidden information at the start of the ORIGINAL file (`helpers/photoMetadata.tsx`), then shrinks it. Shrinking removes that information, so a server-side scan of the stored copy would find nothing. The scan looks for IPTC "trained algorithmic media" markers, Content Credentials (C2PA), names of AI image tools (Midjourney, DALL-E, Stable Diffusion, Firefly and similar), names of editing apps (Photoshop, Lightroom, Canva, Snapseed and similar), and the typical output size of AI generators when the file has no camera data. The result is saved with each photo in `property_photos.meta_flags` and `meta_software` (allowed flag values are enforced by a database check). The admin review screen shows a "Photo authenticity checks" section, the queue shows an "AI marker in photos" badge (`admin_photo_flags` view with `security_invoker`, so listers only ever see their own rows), and approving a listing whose photos carry an AI marker or AI tool name needs an explicit confirmation. Flags never reject a listing automatically. Limits: the flags come from the lister's browser like the EXIF location fields, and anyone can remove the hidden information first, so a clean result proves nothing. Reviewers still compare photos with the map pin. A paid AI-image detector can be added later (its key would go through a secure card). Migration 19 adds the columns and the view.

## Door tour

On a property page with at least one door marked, a **Take the door tour** button opens a viewer that uses the listing's own photos as rooms. Doors glow on the photo; clicking one plays a short swing-open animation, then zooms and fades into the photo behind it. There is a Back button, Start again, and a strip of rooms. When the device asks for reduced motion the animation is skipped and the next photo shows at once. The owner (or an admin) marks doors in the listing form, under **Door tour (optional)** when editing a listing: pick a photo, click where the door is, choose which photo it leads to, set a size and an optional label (up to 8 doors per photo, 60 per listing). Positions are stored as percentages of the photo, and each photo is shown at its own shape so a door stays on the same spot at every screen size.

Security: the `tour_doors` table (migration 20) has row-level security, so only the listing owner and admins can read or change doors directly, and the database refuses a door that points at a photo from another listing (`TOUR_PHOTO_MISMATCH`) or too many doors (`TOUR_TOO_MANY_DOORS`). Visitors get the tour through `listing_tour()`, a database function that returns only photo URLs, sections and door boxes, only for verified and available listings (or to the owner and admins), and only for photos still on the listing. The door box and label text are plain data rendered as text, never as HTML. Migration 20 was tested in a rolled-back transaction and the viewer was checked in a browser with generated photos (door position, swing and zoom, Back, Start again, reduced motion). Not built yet: full 360-degree room panoramas.

## What is in this repository

All of the app's source files: pages, components (including the starter kit such as Button, Dialog and Select), helpers, styles and the 20 database migrations in `supabase/migrations`. Not included: Floot's demo files (`*.example.tsx`), and the data itself (listings, users, uploaded photos and documents live in Supabase). The repository is not yet buildable on its own, because it does not contain the app's startup shell (`index.html`, the router and entry file), `package.json` or build configuration. The plan for automatic deploys from GitHub (for example to Vercel) is in `docs/PROGRESS.md`. Supabase Auth settings (Site URL, Redirect URLs, email templates, rate limits) are configured in the Supabase dashboard and are not stored in git; the Site URL must be `https://primenest-ng.floot.app` (or the final domain) with `/login` and `/reset-password` on the Redirect URLs list.
