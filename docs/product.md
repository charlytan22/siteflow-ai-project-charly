# What I want SiteFlow AI to do

I picked one construction workflow for this portfolio project. An engineer has a note, a photo, or a voice recording from a walkthrough. They need a report someone can review and a task someone can actually finish.

## First demo

1. Sign in and open Maple Court Renovation.
2. Enter a note about two boxes blocking a storage closet, or attach a photo or voice note from a test scenario.
3. Generate a draft if Gemini is configured. A manual draft keeps the same review flow available without an AI account.
4. Check the draft against the original note or attachment. Edit it, approve it, or reject it and reopen the draft.
5. If there's a finding, give it a follow-up task and pick a project member. Approval saves the issue and task together. An approved report without a finding has no follow-up task.
6. Sign in as the assignee and mark the task done. The project page shows the updated open task count.

## Scope

One attachment and one optional finding per report are enough for this demo. A project member can review reports. The assignee can close their own task. I use made-up site data and keep uploads private to project members. I want to finish this workflow before adding another role, a mobile app, or more admin screens.

## What I'll verify

- An account with no membership can't read reports or change tasks in another project.
- Repeating approval keeps a single issue and task.
- Provider errors leave the form inputs intact and offer the manual path.
- The public repo explains how to run the demo, and the free deployment handles the same scenario.
