# Putting the demo online

I picked Vercel Hobby for Next.js and Render Free for FastAPI. The same Supabase project can provide Auth and PostgreSQL for a private demo. For a public portfolio deployment, use a dedicated demo project with synthetic data and separate test accounts.

1. Apply the SQL files in [`supabase/migrations/`](../supabase/migrations/) in filename order. Follow the [Supabase guide](../supabase/README.md) to seed a project and assign a test user.
2. Push the app to GitHub. On Render, create a Free web service from that repository with root directory `backend`. Use `pip install -r requirements.txt` as the build command and `uvicorn app.main:app --host 0.0.0.0 --port $PORT` as the start command. Set its health path to `/health`.
3. On Vercel, import the same repo with root directory `frontend`. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_API_URL`. The API URL is the Render HTTPS URL.
4. On Render, set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `FRONTEND_ORIGIN`. The origin is the exact Vercel URL with no trailing slash. Leave `GEMINI_API_KEY` unset for a public demo using manual drafts. For a private AI test with synthetic data, set `GEMINI_API_KEY` and `GEMINI_MODEL` on the backend only.
5. Open the deployed frontend, sign in with a dedicated demo account, and follow the [demo script](product.md). The API may need time to wake up after inactivity.

Keep the database password, secret API keys, and normal login out of the repo. The browser only needs the Supabase publishable key. See [Render's FastAPI guide](https://render.com/docs/deploy-fastapi) and the [Vercel Hobby limits](https://vercel.com/docs/plans/hobby).
