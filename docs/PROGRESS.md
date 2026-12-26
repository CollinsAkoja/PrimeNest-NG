# Build progress and resume point

Read this first in any new session. Update it after every finished step. Last updated: 26 Dec 2026.

Rules that always apply: security first (RLS on everything, no service_role key in client code, secrets only through secure cards); explain before risky changes; Floot allows 100 build actions per 12:00-12:00 UTC window (resets 13:00 Lagos), so batch edits and sync the repo with `read_files` + `split.py`. Commit trailers are required (see CLAUDE-style notes in the chat). Do not publish while the Floot project is half-edited.

## Done and live
Public site, accounts, dashboards, admin console, duplicate/fake-listing checks, guided photo upload, photo walkthrough, agent listing mode, available-agents pages, budget requests, site WhatsApp contact (+234 806 606 4991). Hotel rooms and event halls (migrations 17-18, front end published 26 Dec 2026). Migrations 01-18.

## Current phase: items 2 to 5 from the owner (25 Dec 2026)
Defaults chosen (owner has not objected): hotels and halls use the existing agent/owner accounts with business name + CAC number + licence instead of a title deed; hotel = per night (`shortlet`), hall = per event (`event`); 360 tour optional; AI photo checks use only free server-side metadata scans, flag for admin review, never auto-reject; no paid AI detector yet.

### Item 2 - full-flow test with a second account: WAITING ON OWNER
Owner must sign up a second account (e.g. collinsakojatech+agent@gmail.com) and confirm the email. Then: make it an agent (SQL update with request.jwt.claims cleared), list a property with photos + document, approve in Admin, check /agents and the property page.

### Item 3 - hotel rooms and event halls
- [x] Migration 17: enum values `hotel_room`, `event_hall` (property_category), `event` (listing_type). APPLIED.
- [x] Migration 18: `capacity` column; category/listing-type check; new photo slots (hotel_exterior, hotel_corridor, hotel_bed, hotel_bathroom, hotel_view, hall_exterior, hall_entrance_view, hall_stage_view, hall_stage, hall_parking, hall_facilities); doc types `cac_certificate`, `business_licence`; private table `listing_business_details`; insert/update triggers (ROOM_LABEL_REQUIRED, category change by non-admin returns listing to review, BUSINESS_DOCS_REQUIRED before verification); walkthrough ordering; property_requests accepts the new category and `event`. APPLIED.
- [x] Migration 18 tested in a rolled-back transaction (26 Dec 2026): hotel room without title doc OK; no room label rejected; hotel+buy and residential+event rejected by the category/listing check; residential without title doc still rejected; capacity 0 rejected; owner cannot add business details to a residential listing; bad CAC characters rejected; new hotel and hall photo slots accepted, bogus slot rejected; walkthrough order hotel_exterior, hotel_corridor, hotel_bed, hotel_bathroom, hotel_view; admin verify without details -> BUSINESS_DOCS_REQUIRED, with details but no licence -> BUSINESS_DOCS_REQUIRED, with both -> verified; anon cannot read listing_business_details but can use the walkthrough for a verified hotel; owner category change on a verified listing -> pending. No leftovers.
- [x] Front end built, typechecked, checked in the preview (home cards, /properties?category=hotel_room, /request-property?listing=event) and published: propertyMapper, photoSlots, docTypes, ListingForm (capacity, business name, CAC, licence required, room label, per-night/per-event price labels, category decides listing type), PropertyCard, useWalkthrough labels, SearchFilters, properties page, home (8 category cards, hero type list), request-property, property page (capacity, payment note), AdminConsole ReviewDetail (business details, missing-licence warning), Verification policy, README.
- [ ] NOT yet tested in a signed-in browser: the lister form for a hotel room / event hall (owner should try List a property > Type > Hotel room), and the admin review panel for one. Ask the owner to try it or sign in with a test account.
- Known gap: when editing an existing hotel/hall, the business licence is not re-required (only on create); existing docs are listed.

### Item 5 - AI/edited photo checks (free layers)
- [ ] Table `photo_scans` (property_id, photo url, flags text[], software text, c2pa boolean, scanned_at) admin-read only.
- [ ] Supabase Edge Function `scan-photos` (verify JWT; caller must own the property or be admin; only fetch URLs under our own storage host; read the first ~200 KB; detect C2PA/JUMBF markers, XMP/IPTC digital source type `trainedAlgorithmicMedia`/`compositeWithTrainedAlgorithmicMedia`, EXIF/XMP software names such as Midjourney, DALL-E, Stable Diffusion, Firefly, Photoshop, Canva, GIMP; write results with the function's own service credentials inside the function only). Metadata can be stripped, so a clean result proves nothing: say so in the UI and policy.
- [ ] Call it after a listing is saved and from an admin "Scan photos" button; show flags in ReviewDetail with a confirmation checkbox before approving a flagged listing; log to activity_logs; update Verification policy page (flag only, appeal path).
- Later, owner decision needed: paid AI-image detector / vision model review (API key through a secure card).

### Item 4 - 360 degree tours with clickable doors
- [ ] Tables `tour_rooms` (property_id, name, image_url, ord) and `tour_doors` (room_id, target_room_id, yaw, pitch, label) with RLS (owner/admin write; public read only for verified+available via a security definer RPC `listing_tour(p_property)`); doors must link rooms of the same property.
- [ ] Panorama upload (equirectangular ~2:1, shrink to 4096x2048 JPEG <= 5 MB, same storage rules as photos).
- [ ] Viewer with Photo Sphere Viewer (+ markers and virtual-tour plugins via add_dependency): door marker with a door-opening animation, then fade/zoom into the next room.
- [ ] Door editor in the lister dashboard (click the panorama to place a door, pick the target room); "Take the 360 tour" button on the property page; README and policy text.

## Later
Payments (Paystack/Flutterwave), email notifications, static HTML build, replace invented footer address/email and made-up home page stats (waiting on real details from the owner), delete the leftover test row in property_requests (name "Test Delete Me"; needs approval of a Supabase DELETE), remove demo walkthrough rows on the 5-bedroom duplex demo listing if the owner wants, Supabase Auth settings (see TODO-LOG.md), lawyer review of Privacy/Terms.
