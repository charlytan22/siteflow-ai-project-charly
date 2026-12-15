-- The demo identity has no login credentials.
insert into auth.users (id, aud, role, email)
values ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'engineer@example.test');

insert into public.profiles (id, display_name)
values ('00000000-0000-4000-8000-000000000001', 'Ari Demo');

insert into public.projects (id, name)
values ('00000000-0000-4000-8000-000000000002', 'Maple Court Renovation');

insert into public.project_members (project_id, user_id)
values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001');

insert into public.reports (id, project_id, author_id, title, source_text, draft_body, status)
values (
    '00000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000001',
    'Level 2 walkthrough',
    'Two boxes of spare tiles are blocking access to the storage closet on level 2.',
    'The engineer observed two boxes of spare tiles blocking the level 2 storage closet.',
    'approved'
);

insert into public.issues (id, report_id, title, description)
values (
    '00000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000003',
    'Storage closet access blocked',
    'Two tile boxes need to be moved to clear access to the closet.'
);

insert into public.tasks (issue_id, assignee_id, title)
values (
    '00000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000001',
    'Move tile boxes to the marked staging area'
);

insert into public.ai_runs (report_id, provider, status)
values ('00000000-0000-4000-8000-000000000003', 'fixture', 'succeeded');
