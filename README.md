# Tidy Day

A hand-drawn chores app for the whole household. Plain HTML, CSS and JavaScript with nothing to build, plus Supabase for sharing.

- **Today**: what needs doing, who it's for, and anything left over. Things in the picture are dusty until their chore is done.
- **Week, Rooms, Chores, Household**: plan ahead, see when things were last cleaned, take turns, earn stars and swap them for treats.
- Works without an account (saved on the device) and without internet. Signing in shares one live list between several people.

## Run it

    python -m http.server 8770

Then open http://127.0.0.1:8770/. Run the checks with `npm test`.

## Switch on sharing

1. Make a new Supabase project for this app. Open **SQL Editor**, paste all of `supabase/migrations/20261220000000_chores.sql` and run it. It only adds things whose names start with `chores_`, and can be run again safely.
2. Sign-in uses a code sent by email, so the project's email template must include `{{ .Token }}`.
3. Put the project's address and publishable key in `js/config.js`. Never put a secret key there. Until then the app keeps everything on the device.

## Put it online

Any static host works (GitHub Pages, Netlify). When files change, also change `VERSION` in `sw.js`.

## Where things are

| File | What it does |
| --- | --- |
| `js/app.js` | pages, pop-ups and clicks |
| `js/art.js` | every drawing |
| `js/ideas.js` | ready-made rooms and chores |
| `js/plan.js` | which day a chore is due and whose turn it is |
| `js/store.js` | the list saved on the device |
| `js/sync.js`, `js/cloud.js` | sharing through Supabase |
| `supabase/migrations/` | the database: tables, rules and functions |

People in a household can read its list. Every change goes through database functions that first check who is asking. For each item, the newest edit wins.
