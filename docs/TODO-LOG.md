# Open items log

Items parked on purpose. Update this file as they are done.

## Parked: Supabase email and sign-in settings (do once the site has a live address)

Status: **not done yet** (decided 2026-12-20, deferred until after the dashboards).

Until these are set, confirmation and password-reset emails may link to the wrong place and sign-up emails are heavily rate-limited.

1. Supabase dashboard, Authentication, URL Configuration:
   - Site URL = the live site address.
   - Redirect URLs: add `<live address>/login` and `<live address>/reset-password`.
2. Custom SMTP provider (Authentication, SMTP) so real users can receive emails. The built-in sender allows only a few emails per hour.
3. Authentication, Providers, Email: minimum password length 10, and turn on leaked-password protection.
4. Optional: lower the confirmation-email rate limits only after custom SMTP is working.

## Other open items

- Payments (Paystack or Flutterwave) using your own keys through secure cards.
- Email notifications for inquiries and approvals.
- Document virus scanning (only file type and size limits exist today).
- First admin account must be created manually with SQL (needed for the admin dashboard stage).
- Replace demo content before launch: sample stats and testimonials, placeholder agent phone numbers, AI-generated photos, working brand name "PrimeNest".
- Static HTML edition of the site.
