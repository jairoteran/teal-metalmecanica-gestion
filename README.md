# TEAL Metalmecanica

A simple web application for managing a small metalworking business.

It helps keep track of:

- Clients and their contact details
- Jobs and payment agreements
- Advance payments and full payments
- Materials, labor, and other expenses
- Pending customer payments
- Supplier bills
- Quotes
- Receipts and payment images
- Household income and expenses
- Simple financial reports
- Professional client PDF summaries for each job

## What you need

Before installing the application, prepare:

- [Node.js 22](https://nodejs.org/)
- A [Supabase](https://supabase.com/) project
- A [Vercel](https://vercel.com/) account if you want to publish it online
- A Gemini API key only if you want automatic receipt reading, AI recommendations, and written AI-assisted registration

## Run it on your computer

### 1. Download the project

```bash
git clone https://github.com/jairoteran/teal-metalmecanica-gestion.git
cd teal-metalmecanica-gestion
```

### 2. Install the packages

```bash
npm install
```

### 3. Create the environment file

On Windows:

```bash
copy .env.example .env.local
```

Open `.env.local` and add your own values:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
ADMIN_LOGIN_EMAIL=your_admin_email
GEMINI_API_KEY=
GROQ_API_KEY=
```

The AI keys are optional. Gemini is the main provider and Groq is used automatically only when Gemini is temporarily unavailable or busy. AI can create a new client job, including its payments and optional extra work, from a written description. The application always asks for confirmation before saving that information.

Never upload `.env.local` or secret keys to GitHub.

### 4. Prepare Supabase

Open **Supabase → SQL Editor**.

Run every file inside `supabase/migrations` in filename order, starting with:

```text
202608020001_initial.sql
```

Continue until the last migration. Run each file completely before moving to the next one.

### 5. Create the administrator

In Supabase, open **Authentication → Users** and create a user with an email and password.

Then run this in the SQL Editor, replacing the example email and name:

```sql
insert into public.profiles (id, full_name, role, active)
select id, 'Administrator Name', 'admin', true
from auth.users
where email = 'your_admin_email@example.com'
on conflict (id) do update
set full_name = excluded.full_name,
    role = 'admin',
    active = true;
```

Use the same email in `ADMIN_LOGIN_EMAIL`.

The application uses `Margarita68` as the administrator username. The password is the one you chose when creating the Supabase user.

### 6. Start the application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## How to use it

1. Sign in with `Margarita68` and the administrator password.
2. Add a client.
3. Create a job for that client.
4. Choose how the client will pay:
   - Advance payment and remaining payment on delivery
   - Full payment at the beginning
5. Add materials or expected costs.
6. Add any extra work requested by the client. Its value will increase the job total automatically.
7. Record every advance payment, final payment, and expense inside the correct job.
8. Attach receipt photos when available.
9. Check the dashboard and reports to understand how much money was received, spent, and is still pending.

Use the **Home** section only for personal household income and expenses. Household records stay separate from the workshop.

## Publish with Vercel

1. Push the project to GitHub.
2. Import the GitHub repository into Vercel.
3. Add these environment variables in **Vercel → Project Settings → Environment Variables**:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
ADMIN_LOGIN_EMAIL
GEMINI_API_KEY (optional)
GROQ_API_KEY (optional fallback)
```

4. Deploy the project.
5. In Supabase, open **Authentication → URL Configuration**.
6. Add your Vercel address as the Site URL and add this redirect URL:

```text
https://your-domain.vercel.app/auth/callback
```

## Useful commands

```bash
npm run dev        # Start the local application
npm run build      # Check the production build
npm run lint       # Check the code
npm run typecheck  # Check TypeScript
npm test           # Run unit tests
npm run test:e2e   # Run browser tests
```

Before running browser tests for the first time:

```bash
npx playwright install chromium
```

## Common problems

### “Login is not configured”

Check that `ADMIN_LOGIN_EMAIL` exists and matches the email created in Supabase Authentication. Restart the application after changing `.env.local`.

### A database table or function is missing

Run all files in `supabase/migrations` in filename order. Do not run only part of a migration.

### AI recommendations or receipt reading do not work

Add a valid `GEMINI_API_KEY`. You can also add `GROQ_API_KEY` as an automatic fallback when Gemini is busy. The rest of the application works without AI keys.

### Production still shows an old version

Check the latest deployment in Vercel, then refresh the page. If the installed application keeps an old screen, close it and open it again from the browser.

## Data and security

- Supabase stores users and business information.
- Row Level Security protects database records.
- Uploaded receipts are private.
- The application does not need a Supabase `service_role` key.
- Confirmed financial movements are kept for traceability.
- Keep all credentials in `.env.local` and Vercel environment variables, never in source files.
