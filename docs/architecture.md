# How SiteFlow AI fits together

## What's in the repo today

I'm using Next.js for the screens, FastAPI for the routes, and Supabase for sign-in and PostgreSQL. This lets me run the UI and API separately while I work on them. I use `GET /health` to check that FastAPI started before I try signing in.

## Who can see a project

I made `project_members` the link between a person and a project. When someone signs in, the browser gets an access token from Supabase and sends it to `GET /projects`. FastAPI forwards that token and the publishable key to Supabase. PostgreSQL uses the token to decide which memberships and projects the user can read.

In the sample data, the report belongs to a project and an author. The issue points back to that report, and the task points back to the issue. When I open a project in the app, `GET /projects/{project_id}` loads that chain in one request. PostgreSQL checks membership for the project and its reports, issues, and tasks. I still need to wire up changes from the app.

## The flow I want to build

```mermaid
flowchart LR
    Engineer[Site engineer] --> Web[Next.js UI]
    Web --> API[FastAPI workflow API]
    Web --> Auth[Supabase Auth]
    API --> DB[(Supabase PostgreSQL)]
    API --> Storage[Supabase Storage]
    API --> AI[AI provider]
    AI --> Draft[Report draft and suggested issues]
    Draft --> Review[Engineer reviews and edits]
    Review -->|Approved findings| Tasks[Issues and tasks]
    Tasks --> Web
```

I'll start with one typed note and get it from draft to assigned task before adding photos or audio. The draft should show what the model based each finding on, so the engineer can check it before approving. Approving twice should leave one set of issues. When I add uploads, the files will go in a private Supabase Storage bucket.

I'm planning to host the UI on Vercel Hobby and the API on Render Free, with Supabase Free for the database and files. I'll use made-up site data and label any examples I've generated ahead of time. A short recording can cover the demo if the API is asleep or the AI quota runs out.
