# Daniel Social Hub — Starter App

Ito ang starter project para sa Daniel Social Hub. Mayroon itong:
- Sign up at sign in gamit ang Supabase Auth
- Automatic profile creation (gamit ang SQL trigger na na-run na sa Supabase)
- Public post feed
- Search ng users
- Follow / unfollow
- Edit own profile at delete own posts
- PWA files para puwedeng i-install sa supported browser
- Capacitor config bilang panimula sa Android app packaging

## A. Ikonekta sa Supabase

1. Buksan ang `supabase-config.js` gamit ang Notepad o code editor.
2. Palitan ang `PASTE_YOUR_PROJECT_URL_HERE` ng Project URL mo.
3. Palitan ang `PASTE_YOUR_PUBLISHABLE_KEY_HERE` ng Publishable key mo (`sb_publishable_...`).
4. Save ang file.

HUWAG ilagay ang Supabase Secret key o `service_role` key. Ang Publishable key lang ang ilalagay sa browser app. Panatilihing naka-enable ang RLS policies sa database.

## B. I-upload sa GitHub Pages

I-upload ang laman ng folder na ito sa root ng repository `daniel-social-hub`, palitan ang lumang `index.html` at idagdag ang ibang files. Siguraduhing nasa root ang `index.html`, `app.js`, `supabase-config.js`, `manifest.webmanifest`, `sw.js`, at `assets/`.

Pagkatapos mag-upload, buksan ang GitHub Pages URL. Gumamit ng hard refresh kung lumang page pa rin ang lumalabas.

## C. Importanteng paalala

- Ang app na ito ay starter version; kailangang ma-test ang sign-up, sign-in, posts, follows, at profile sa iyong sariling Supabase project.
- Kapag naka-enable ang email confirmation sa Supabase Auth, kailangang i-confirm ang email bago mag-sign in.
- Ang profile search/feed/posts ay public read sa policies na na-set up mo. User changes ay nililimitahan ng RLS.
- Ang PWA ay puwedeng i-install mula sa supported browser. Hindi pa ito Android APK. Para sa Android build, kailangan ng Node.js, Android Studio, at dagdag na Capacitor setup sa computer.
