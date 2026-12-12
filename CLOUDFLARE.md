# Putting DaviGoo live on Cloudflare

Everything runs on Cloudflare: the **davigoo** Worker serves the website and the API, the **mova-db** D1 database holds the data,
and the **mova-driver-photos** R2 bucket holds driver photos. The database and the bucket already exist in the account and the
database tables are already created, so there is nothing to create by hand.

## 0. Before you merge: keep the old waitlist

The old sign-ups are still in Supabase. Save them first, so you can import them into the new console (step 5).

1. Open [supabase.com/dashboard](https://supabase.com/dashboard) and open the **Mova** project.
2. Click **Table Editor** in the left menu, then the **mova_signups** table.
3. Click **Export** (top right), then **Export as CSV**. Keep the file.

Accounts made in the pilot app (passengers and drivers) cannot be moved, because passwords can't be copied. Testers create their
account again in the app, and drivers are checked again in the console.

## 1. Merge the pull request

On GitHub, open the pull request and click **Merge pull request**, then **Confirm merge**.

## 2. Check the Cloudflare build settings

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **Compute** → **Workers & Pages** → click **davigoo**.
2. Open **Settings** → **Build**. Check that:
   - **Git repository** is `skynovaagency1-web/Davigoo`, branch `main`.
   - **Build command** is `npm run build`.
   - **Deploy command** is `npx wrangler deploy`.
   - **Non-production branch deploy command** is `npx wrangler versions upload`.
   If the repository is not connected, click **Connect**, choose **GitHub**, pick **Davigoo**, then fill in the commands above.
   The repository was renamed from Mova to Davigoo. If **Build** shows "disconnected from your Git account", click **Manage** and give the Cloudflare GitHub app access to **Davigoo**.

   The non-production command is easy to miss and worth getting right. Cloudflare
   runs the production deploy command only on `main`; every other branch,
   including every pull request, uses the non-production one. Left as
   `npx wrangler deploy`, each pull request tries to deploy to production from a
   branch, fails, and the **Workers Builds: davigoo** check goes red on the pull
   request while `main` stays green. `versions upload` publishes a preview
   version instead, which is what a pull request should do.

## 3. Add the setup code

This one-time code protects the creation of the first admin account.

1. Still in **davigoo** → **Settings** → **Variables and Secrets**, click **+ Add**.
2. **Type**: Secret. **Variable name**: `SETUP_CODE`. **Value**: a long phrase only you know (for example 5 random words).
3. Click **Deploy**.

## 4. Check that the site is live

1. Open the **Deployments** tab and wait until the latest one shows **Success** (2 to 3 minutes after the merge).
2. Click the link at the top of the **davigoo** page (`https://davigoo.<your-subdomain>.workers.dev`). The DaviGoo website opens.
3. Add `/api/health` to the address. You should see `{"ok":true}`.

## 5. Create your admin account

1. Open `https://davigoo.<your-subdomain>.workers.dev/ops/`.
2. Enter the setup code, your e-mail and a password (12 characters or more), then **Créer le compte**.
3. Scan the QR code with Google Authenticator, Microsoft Authenticator or 1Password, then type the 6-digit code.
4. You are in the console. Click **Importer** (next to **CSV**) and choose the file from step 0. The old sign-ups appear.
5. Optional: delete the `SETUP_CODE` secret. It stops working anyway once the team has a member.

Add teammates in **Équipe et accès** → **Ajouter un membre**. You get a link to send them; they choose a password and set up
their own 6-digit codes.

## 6. Point the app to the new address

The app uses `https://davigoo.com` (in `mobile/src/config.ts`). If the address from step 4 is different, or
once you add your own domain, change that line (or tell Claude the address and it will update it).

## Optional

- **Your own domain**: **davigoo** → **Settings** → **Domains & Routes** → **+ Add** → **Custom domain**.
  The domain has to be on Cloudflare first (**Add a domain** on the account home).
- **Password-reset e-mails** go through Resend (free up to 3,000 e-mails a month), sent from `noreply@davigoo.com`:
  1. Create an account at resend.com, open **Domains** → **Add Domain**, type `davigoo.com`. Choose **Sign in to Cloudflare**
     (automatic setup) or copy the DNS records it shows into Cloudflare → **davigoo.com** → **DNS**. Wait until it says **Verified**.
  2. In Resend, **API Keys** → **Create API Key** (permission: Sending access). Copy the key (starts with `re_`).
  3. In Cloudflare, **davigoo** Worker → **Settings** → **Variables and Secrets** → **+ Add**: Type **Secret**, name
     `RESEND_API_KEY`, value = the key. Click **Deploy**.
  Without the key, people who forget their password ask the team, and you make a link in **Équipe et accès** → **Mot de passe oublié**.
- **Free plan limits**: the free plan gives each request 10 ms of processing. Password checks are heavy, so if a login ever shows
  **Error 1102**, switch to Workers Paid (**Workers & Pages** → **Plans**). Everything else stays well within the free plan.

## Updating the database later

The table definitions are in `worker/schema.sql`. Every statement is safe to run again:

```bash
npx wrangler d1 execute mova-db --remote --file worker/schema.sql
```
