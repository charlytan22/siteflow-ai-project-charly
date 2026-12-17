# SiteFlow AI

## The problem

During a site walkthrough, an engineer spots two boxes of spare tiles blocking a storage closet. A quick note records what they saw. Someone still needs to check the finding, assign the follow-up, and record when the boxes have been moved.

## What I built

I built SiteFlow AI as a side project to see that handoff through. An engineer can add a note, photo, or voice recording and use Gemini to draft a report. They can edit the draft before approving a finding and assigning a task. The assignee can mark it done in the same project.

## What I tested

Using made-up site data, I took a text note all the way from a Gemini draft to a completed task. I also generated a report from a sample PNG and transcribed a WAV to draft a report from the recording. I checked that I could create a draft without Gemini and reopen a report after rejecting it.

## Try a walkthrough

Sign in and open **Maple Court Renovation**. The **Level 2 walkthrough** has a sample report, issue, and task you can inspect. To try the whole flow, choose **New report** and enter a made-up site note. Review the draft, approve a finding, assign the follow-up to yourself, and mark it done.

## Local setup

I used Node.js 24 and Python 3.12. If you're on Windows, open two PowerShell terminals at the repo root and run one block in each.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Open the app at <http://localhost:3000>. To check that the API started, open <http://127.0.0.1:8000/health> and look for `{"status":"ok"}`. You can also try the routes from <http://127.0.0.1:8000/docs>.

## Enable sign-in

Follow the [database setup guide](supabase/README.md) to load the sample project and give a test account access. Copy `frontend/.env.example` to `frontend/.env.local` and fill in the Supabase URL and publishable key. Set the same values in the API terminal before running Uvicorn.

```powershell
$env:SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co'
$env:SUPABASE_PUBLISHABLE_KEY = 'YOUR_PUBLISHABLE_KEY'
```

If you already have a `backend/.env.local` file with those two settings, you can load it from the `backend/` terminal before starting Uvicorn.

```powershell
$config = Get-Content -Raw .env.local | ConvertFrom-StringData
$env:SUPABASE_URL = $config.SUPABASE_URL
$env:SUPABASE_PUBLISHABLE_KEY = $config.SUPABASE_PUBLISHABLE_KEY
$env:GEMINI_API_KEY = $config.GEMINI_API_KEY
$env:GEMINI_MODEL = $config.GEMINI_MODEL
```

If you opened Next.js on another port, set `FRONTEND_ORIGIN` to the URL you use in the browser. Restart both servers after changing the settings. Sign in with the test account and look for **Maple Court Renovation** in the project list.

## Try Gemini locally

Use the [backend settings example](backend/.env.example) to add `GEMINI_API_KEY` and `GEMINI_MODEL` to your ignored `backend/.env.local` file. Create your key in [Google AI Studio](https://aistudio.google.com/api-keys) and check that the Google project is on the free tier. Load the settings in the API terminal before starting Uvicorn. Use **Generate with AI** with a made-up note, photo, or voice recording. For the same review flow without a provider, choose **Create manual draft**.

## Run the checks

Run `npm.cmd run lint` and `npm.cmd run build` from `frontend/`. Check the API while it is running with `curl.exe --fail http://127.0.0.1:8000/health`.

From `backend/`, run `.\.venv\Scripts\python.exe -m unittest discover -s tests`. The tests use a simulated Supabase response, so you can run them without an account.

## Where to look in the repo

- [Frontend](frontend/README.md) for the sign-in screen and project list.
- [Backend](backend/README.md) for the two API routes.
- [Architecture notes](docs/architecture.md) for how the pieces fit together.
- [Demo script and scope](docs/product.md) for the workflow I want to show.
- [Deployment notes](docs/deploy.md) for the free hosting setup.
- [Portfolio case study](docs/case-study.md) for my build decisions.
- [Roadmap](docs/roadmap.md) for what I'm building next.
