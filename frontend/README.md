# Frontend

After signing in, click a project and expand a report to see its note, issues, and tasks. [The page](app/page.tsx) is the starting point. [The project component](app/projects.tsx) calls Supabase for sign-in and sends the session token to FastAPI to fetch the list and project details.

Use the [project README](../README.md) to run the app. If the page asks you to configure Supabase, fill in [the example settings](.env.example) in a new `.env.local` file. If sign-in works but your list is empty, check whether the account has a row in `project_members`.
