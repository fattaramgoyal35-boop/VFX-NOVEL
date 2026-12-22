VFX NOVEL - GitHub Pages package

Files:
- index.html       Main web app
- manifest.json    PWA manifest
- sw.js            Service worker for app shell and Web Push display
- icon-192.png     App icon
- icon-512.png     Large app icon
- privacy.html     Starter privacy policy page

Deployment:
1. Upload all files to the same root folder of the GitHub Pages repository.
2. In Supabase Authentication > URL Configuration, add the exact GitHub Pages URL to Site URL / Redirect URLs.
3. Ensure Supabase Storage buckets `avatars` and `book-covers` are public and their existing owner-folder policies are enabled.
4. Google OAuth provider must be enabled in Supabase.
5. Web Push requires a working VAPID server-side sender; this package only registers the browser subscription and displays incoming push notifications. Never put a VAPID private key in this repository.

Important:
- The app uses the existing Supabase project and publishable key configured in index.html.
- The app does not expose paid chapters or commission settings. Published stories and chapters are saved as free.
- Author writing access is gated in the UI by `author_applications.status = 'approved'`.
- Monetization eligibility is shown in the app; server-side policies/RPC should independently validate eligibility before production launch.
- This is a front-end integration; it has not been authenticated against your live Supabase project from this environment. Test with a separate test account before public launch.
- Review privacy.html and add the operator's official contact details before publishing.
