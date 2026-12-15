# Database setup

Start with a fresh Supabase project and run the SQL files in [migrations](migrations/) in filename order. The migrations use `auth.users` and `auth.uid()` from Supabase.

I put one fictional site in [seed.sql](seed.sql), Maple Court Renovation. It has an approved report about boxes blocking a closet and an open task to move them. Run the seed once on a fresh dev database. The sample engineer has no login credentials, so create your own test account below.

Run the [seed check](tests/demo_smoke.sql) and the [project access test](tests/project_access.sql) after loading the sample data. The first checks that the report links to its task and that the database rejects an invalid task status. The second checks that members can read the reports, issues, and tasks in their own projects. The app has read access to those rows so far.

## Create a test login

Create a confirmed email/password user in Supabase Dashboard under Authentication → Users. Copy its UUID. In the SQL Editor, replace `<user-id>` with that UUID and run the statements below after loading the seed.

```sql
insert into public.profiles (id, display_name)
values ('<user-id>', 'Test Engineer');

insert into public.project_members (project_id, user_id)
values ('00000000-0000-4000-8000-000000000002', '<user-id>');
```

Use the new user's credentials to sign in to SiteFlow AI. A second user without project membership will see an empty project list.
