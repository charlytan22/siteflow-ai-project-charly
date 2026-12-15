# SiteFlow AI portfolio notes

I'm building SiteFlow AI to learn how a full-stack app carries one field observation from a form to a task. My sample project is Maple Court Renovation. The engineer writes that two boxes are blocking a closet. The useful outcome is that someone gets an actual follow-up task they can close.

## What I built

I used Next.js for the screens, FastAPI for requests, and Supabase for login, PostgreSQL, and file storage. FastAPI sends the signed-in user's token to Supabase. The database checks project membership before returning reports or accepting a change.

I kept an AI draft editable and made approval a separate action. The database saves the issue and task together during approval, so two requests for the same report won't create a second task. For a demo without an AI key, the manual draft starts with the engineer's own note and uses the same review screen.

In one audio test, the transcript said the boxes blocked the storage closet. The draft claimed they were inside the closet. That extra detail wasn't in the recording. I made the prompt more explicit about keeping locations as stated. On a second run with the same WAV, the draft described the obstruction without claiming the boxes were inside. I kept the source visible for review because a single retest can't tell me how the model will handle other recordings.

## What I'd show in an interview

I'd start by signing in and opening a project. Then I'd add the closet note, edit the draft, and assign the task to myself. I'd refresh to show that the report and task were saved. I'd finish by explaining how the access rules keep other projects out of the list, even if someone knows a project ID.

See the [demo script and scope](product.md), [architecture notes](architecture.md), and [setup instructions](../README.md). This case study uses synthetic data. I haven't measured time savings or evaluated the app on real construction sites.
