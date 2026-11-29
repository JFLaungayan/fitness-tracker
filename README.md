# Form Fitness

Mobile-first workout tracker built with React, TypeScript, Vite, Tailwind, Supabase Auth, PostgreSQL, Recharts, and Lucide.

## Run locally

```sh
npm install
npm run dev
```

Without Supabase credentials, the app supports local sign-up and sign-in for trying the interface. Accounts and workout data remain in that browser only; they do not sync to another device.

## Supabase setup for real accounts

1. Create a Supabase project and wait for its database to finish starting.
2. In the Supabase Dashboard, open **SQL Editor**. Run each `.sql` file in `supabase/migrations/` in filename order. This creates account profiles, workouts, schedules, set logs, and per-user access rules.
3. In **Authentication → Sign In / Providers**, enable email sign-ups. Email confirmation is recommended for a public app; set the app URL and allowed redirect URLs under **Authentication → URL Configuration**. For local use, allow `http://localhost:5173/**`; add your deployed site URL before launch.
4. In the project's **Connect** dialog (or **Settings → API Keys**), copy the Project URL and **publishable key**. Put them in `.env.local`:

   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

5. Restart `npm run dev`, create a new account in the app, and log a workout. The profile is created automatically; Supabase Auth stores the email and password securely, and the database stores the display name and workout data.

For an existing Supabase project, run only new migration files that have not been applied yet; do not rerun the earlier setup migrations. Food logging is manual and does not depend on a paid food database or nutrition API.

The browser key is public by design; row-level security limits it to the signed-in user's data. Never put a Supabase secret or service-role key in this app or in a `VITE_` variable. The app stores only the name, email account, workouts, schedules, exercises, sets, weights, reps, food names, calories, protein, carbs, and fat needed for its features. It does not need a user's date of birth, address, or health profile.

### Automatic food lookup

Food logging uses USDA FoodData Central, which requires a free data.gov API key. Add it to **Supabase → Edge Functions → Secrets** with the name `USDA_FDC_API_KEY`; do not put it in browser environment variables. Install and deploy the lookup function from the project folder:

```sh
npm install --save-dev supabase
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase functions deploy nutrition-lookup
```

The app parses gram amounts, fetches matches through the authenticated Supabase Edge Function, and asks the user to choose each match before it logs the nutrients.

## Deployment

Deploy the Vite app to Vercel and set the same two environment variables in its project settings. Update Supabase Auth's site URL and redirect URLs for the deployed origin. `public/manifest.webmanifest` supplies the installable PWA metadata.

## Current limitations

Without Supabase credentials, local accounts and workout records stay in the browser. With Supabase configured, authentication and workout records are stored in Supabase and follow the account across devices.
