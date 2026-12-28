# All India Chik Baraik Welfare Association

A static community website for the All India Chik Baraik Welfare Association,
based in New Delhi, India. The site introduces the association, its heritage,
community updates, events and contact information.

## Pages and sections

- Home and association introduction
- Community purpose and values
- Community overview with admin editing
- Community updates
- Upcoming events
- Supabase connection status
- Member email/password registration and sign-in
- Public themed community albums with member photo uploads and video links
- Contact information
- English and Hindi website interface

The public site is implemented as one page with anchor navigation, with
separate static pages for administrator tasks:

- `index.html` contains the page structure and content.
- `membership-admin.html` contains the administrator application review page.
- `community-editor.html` contains the community overview editor.
- `i18n.js` contains English/Hindi translations and remembers the visitor's language.
- `styles.css` contains the visual design and responsive layouts.
- `supabase-client.js` configures the browser Supabase client.
- `supabase.js` connects the public page to Supabase Auth, data and Storage.
- `supabase/migrations/` contains the database and Storage setup migrations.
- `supabase/functions/notify-membership-admins/` contains the admin email alert.

## Run locally

No build step or package installation is required. On Windows, start the
included local static server from PowerShell:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1
```

Visit `http://127.0.0.1:8080`. Press `Ctrl+C` in the PowerShell window to stop
the server. The execution-policy override applies only to this PowerShell
process. The page uses JavaScript modules, so open it through a local server
rather than directly as a `file://` URL.

## Technology

- HTML5
- CSS3
- Supabase JavaScript client (loaded as an ES module)
- Google Fonts
- No JavaScript framework or build tooling

## Project structure

```text
chikbaraik.org/
├── index.html
├── membership-admin.html
├── community-editor.html
├── i18n.js
├── styles.css
├── supabase-client.js
├── supabase.js
├── admin-common.js
├── admin-memberships.js
├── community-editor.js
├── serve.ps1
├── supabase/
│   ├── functions/
│   │   └── notify-membership-admins/
│   │       └── index.ts
│   └── migrations/
│       ├── 20261227064153_create_todos_connection_check.sql
│       ├── 20261227065004_create_community_photos_bucket.sql
│       ├── 20261227070000_create_site_contact.sql
│       ├── 20261227071000_add_membership_approval.sql
│       ├── 20261227090642_create_community_overview.sql
│       ├── 20261227203726_create_community_albums.sql
│       ├── 20261227203802_fix_community_video_insert_policy.sql
│       ├── 20261227205019_hide_empty_community_albums.sql
│       ├── 20261228020000_add_membership_notification_tracking.sql
│       └── 20261228030000_add_hindi_community_overview.sql
└── README.md
```

## Languages

English is shown by default. Visitors can choose English or हिन्दी from the
language menu; the choice is remembered in that browser and also applies on
the membership and administrator pages. The admin community editor can store
English and Hindi headings and text independently. If Hindi overview text has
not been entered, that section falls back to English. Member-written album
titles and captions, along with contact values, are displayed as submitted
rather than automatically translated.

The Hindi overview fields require the
`20261228030000_add_hindi_community_overview.sql` migration. The frontend
continues to show the existing English overview if those columns are not yet
available; the Hindi fields in the editor stay disabled until the migration
is applied. The migration is local only and has not been applied to the
hosted project.

## Supabase configuration

This is a plain static site, so it has no build process to load `.env` files.
The project URL and publishable key are configured in `supabase-client.js`. A
publishable key is intended for browser use; never put a Supabase secret or
service-role key in client-side code. Protect data with Row Level Security.

The connection check reads the `todos` table. Its sample row is publicly
readable through an RLS policy for the `anon` role. Remove the table and its
connection check when they are no longer needed.

The gallery groups public media into member-owned themed albums. The
`community_albums` and `community_album_items` tables allow public reads of
shared albums; only each album's owner can read an empty draft. An album is
shared when its first photo or video is added. Only approved members can
create albums or add items to them. The public
`community-photos` bucket stores JPEG, PNG and WebP images up to 10 MB. Members
can add up to 20 photos per batch; storage paths begin with the uploader's user
ID, and failed indexing attempts are cleaned up using the uploader-only delete
policy.

Video entries are HTTPS links, not uploaded video files. Public YouTube, Vimeo,
Facebook video and Instagram post/reel links are embedded in albums and also
include a direct link to the provider. Unsupported hosts and non-video URLs are
rejected. Existing root-level photos owned by an Auth account are placed in a
“Community photos” album by the gallery migration.

## Membership applications

Members register with a name, email, password, phone, village/town, district,
state and an optional note. If email confirmation is enabled in Supabase Auth,
they must confirm their address, then sign in with their email and password.
Their application is saved as `pending`; pending and rejected accounts cannot
upload. An administrator can approve or reject applications at
`membership-admin.html`. The community overview can be edited at
`community-editor.html`. Both pages require a signed-in account in
`public.membership_admins`; the public header displays a greeting and admin
links after the session is verified.

Administrator email alerts are temporarily disabled while Resend is being
configured. With email confirmation enabled, an application is created after
the member confirms their email and signs in. The local
`notify-membership-admins` Edge Function and
`20261228020000_add_membership_notification_tracking.sql` are prepared for
later setup; neither is deployed. To enable alerts later, verify a sender with
Resend, add `RESEND_API_KEY` and `RESEND_FROM_EMAIL` as Supabase Function
secrets, and deploy the function and migration. Never put the Resend key in
browser code or commit it to this repository.

Existing accounts created with email links may not have a password yet. On the
sign-in form, enter the account email and choose **Forgot or need to set your
password?** to request a reset email. This also lets members recover a lost
password.

The first administrator must sign up and verify their email, then be added to
`public.membership_admins` once through the Supabase SQL Editor. Replace the
email below with the administrator's account email:

```sql
insert into public.membership_admins (user_id)
select id
from auth.users
where lower(email) = lower('admin@example.org')
on conflict do nothing;
```

Only a project administrator can bootstrap other site administrators. Admin
pages and approval actions are protected by database RLS.
Email confirmation and password reset links redirect to the production site:
`https://ilpb2810.github.io/chikbaraik.org/`. Add
`https://ilpb2810.github.io/chikbaraik.org/**` to
[Supabase Auth URL Configuration](https://supabase.com/dashboard/project/rodmeajkvmzqgklatmwv/auth/url-configuration).
Even when previewing locally, confirmation and reset links return to the
production site. Password sign-in itself does not use an email link.

Supabase's built-in email provider has a low send limit. Configure a trusted
[custom SMTP provider](https://supabase.com/docs/guides/auth/auth-smtp) for
reliable email delivery to community members. Enable Auth CAPTCHA/rate limiting
before opening self-registration broadly.

The community overview is loaded from `public.community_overview_sections`.
Anyone can read it; only users in `public.membership_admins` can edit its
headings, text and HTTPS source links. Sign in as an administrator and open
`community-editor.html`. Saved edits are published immediately. Apply
`supabase/migrations/20261227090642_create_community_overview.sql` only after
the membership approval migration has created `public.membership_admins`.

The hosted `site_contact` and membership tables were applied separately and
are not in the remote migration history. Before a future `supabase db push`,
link the CLI to this project and mark both existing migrations as applied:

```powershell
npx supabase migration repair 20261227070000 --status applied --remote
npx supabase migration repair 20261227071000 --status applied --remote
```

Do not apply those migrations again; their tables and policies already exist.
The gallery migrations are recorded remotely as versions `20261227203726`,
`20261227203802` and `20261227205019`. The email-notification migration and
Edge Function are local only; they are not active in the hosted project yet.

Deploy the notification migration and Edge Function only after the Resend
secrets are configured and the hosted changes are approved.

Association contact details are fetched from the public, read-only
`public.site_contact` table. The site displays only populated values. Manage
the singleton row through the Supabase Dashboard Table Editor using an
authorized project account.

## Customize content

Update page copy in `index.html`. The community overview is managed in Supabase
by administrators. Design tokens such as colors, fonts and the main width are
defined at the top of `styles.css` in the `:root` block.

The site currently includes placeholders for:

- Official email and phone details
- Social media links
- Association updates
- Heritage stories and photographs
- Upcoming event details

Replace placeholders with verified community information before publishing.

Public contact details are fetched from the single-row `public.site_contact`
table. It contains optional email, phone, WhatsApp URL, address, website,
Facebook and Instagram fields. The public site can read but cannot edit this
table; maintain its row through the Supabase Dashboard with an authorized
project account. Until contact values are added, the site displays a status
message instead of fabricated details.

## Accessibility

The page includes:

- Semantic HTML landmarks
- A skip-to-content link
- Visible keyboard focus styles
- Descriptive alternative text for illustrative SVG content
- Reduced-motion support for smooth scrolling
