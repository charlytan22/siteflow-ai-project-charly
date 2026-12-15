# Backend

`GET /health` tells me the server started. `GET /projects` lists the projects the signed-in user can see. `GET /projects/{project_id}` loads a project's reports, issues, and tasks. Both project routes pass the user's bearer token to Supabase so the database can check membership.

The routes are in [app/main.py](app/main.py). After following the [local setup](../README.md), open <http://127.0.0.1:8000/docs> to try them. Calling `/projects` without a token should return `401`. A project the user can't see returns `404`.

The [route tests](tests/test_projects.py) fake the Supabase response. The [SQL test](../supabase/tests/project_access.sql) checks that users only see their own projects.
