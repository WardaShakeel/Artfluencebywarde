# Artfluence – free setup without a card (Vercel + Cloudinary)

Paintings are stored in Cloudinary, the site runs on Vercel (Hobby/free).

Files: package.json, server.js, vercel.json, api/index.js, .gitignore, .env.example

## Vercel steps
1. vercel.com -> Sign up with GitHub -> Add New -> Project -> import your Artfluence repository.
2. Framework Preset: Other. Leave build settings empty.
3. Environment Variables: ADMIN_USER, ADMIN_PASS, SESSION_SECRET, NODE_ENV=production, CLOUDINARY_URL.
4. Deploy. Site: https://YOUR-NAME.vercel.app  (login at /login)

Photos are shrunk automatically in the browser; the limit per upload is 4 MB.
