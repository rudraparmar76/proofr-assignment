# Introfolio

Introfolio pairs a founder with a project from a student’s résumé. Each match connects a confirmed contribution to a sourced company problem. Students can compare opportunities, change the suggested project and track applications on a Kanban board.

## Run locally

Use Node.js 24 and the locked npm dependencies. Copy `.env.example` to `.env.local`. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` for an initialized Supabase project. Leave `APP_ORIGIN` empty for local HTTP. Set `GROQ_API_KEY` to enable AI drafting.

For a **new, empty project only**, run [supabase/schema.sql](supabase/schema.sql) once in the Supabase SQL editor, then run `npm run seed:catalog` after installing dependencies. This writes the research catalog. Skip both steps for an existing populated database.

```sh
npm ci
npm run setup
npm run dev
```

`setup` checks access to the schema and compares catalog counts with [the research seed](data/startups.json). It makes no changes. Open [Introfolio](http://127.0.0.1:3000). On Windows, use `npm.cmd` if PowerShell blocks npm scripts.

## Try the workflow

1. Open **How it works** for the fictional example. Sign up with a password of at least 12 characters. Email is a login identifier. Email verification and password recovery are unavailable.
2. Upload a text PDF up to 3 MB and 30 pages, paste text or enter projects manually. Review the extracted facts and your individual contributions before confirming. The server parses the input and saves confirmed profile data in Supabase. It does not retain the original file.
3. Choose **Find opportunities**. Compare up to three matches, inspect the evidence and distinguish listed roles from exploratory outreach. Search filters leave profile defaults intact. Save a founder and project, then move the card as your application progresses.
4. Review the fields before authorizing Groq to draft. Edit the email and save a downloadable `.eml`. The app stores the capture in Supabase. It does not deliver mail to an inbox or founder.

## Deploy to Vercel

1. Import the private GitHub repository as a Next.js project. Use the repository root, Node.js 24.x, `npm ci` and `npm run build`. Use the default Next.js output settings. Keep database initialization out of the build.
2. Set the server variables in [the environment template](.env.example) for Production. Never prefix secrets with `NEXT_PUBLIC_`. Use a separate test Supabase project for Preview and keep production secrets out of untrusted branches.
3. Keep Vercel system variables enabled. The server accepts the exact generated deployment and branch hosts and the production domain on production builds. For an additional custom domain, set `APP_ORIGIN` to its exact HTTPS origin, e.g. `https://app.example.com`. No path or wildcard. Redeploy after changing settings.
4. On the deployed URL, test signup, logout and returning login with two synthetic accounts. Confirm that profile facts, cards, drafts and downloads are isolated, including after a refresh and redeploy. Use synthetic data for any provider test.

## Verify changes

```sh
npm test
npm run build
npm run test:production
```

The production smoke test starts the compiled app with an isolated mock database on loopback. It checks cookie flags, origin enforcement, workspace checks and logout. The older `test:board` browser suite still uses legacy assertions and requires an explicitly configured disposable test database.

The app reads the catalog and account data from Supabase. The SQLite snapshot is for offline research validation. Run `python scripts/build_catalog.py`, `python scripts/build_catalog.py --check` and `python -m unittest discover -s tests` when changing the research seed. Review changed records before updating Supabase. Count agreement alone cannot establish freshness or accuracy.

See [catalog methodology](data/README.md) and the [release checklist](CHECKLIST.md).
