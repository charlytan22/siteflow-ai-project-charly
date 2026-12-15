create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null check (btrim(display_name) <> '')
);

create table public.projects (
    id uuid primary key default gen_random_uuid(),
    name text not null check (btrim(name) <> ''),
    created_at timestamptz not null default now()
);

create table public.project_members (
    project_id uuid not null references public.projects(id),
    user_id uuid not null references public.profiles(id),
    primary key (project_id, user_id)
);

create table public.reports (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null,
    author_id uuid not null,
    title text not null check (btrim(title) <> ''),
    source_text text,
    draft_body text,
    status text not null default 'draft' check (status in ('draft', 'approved', 'rejected')),
    created_at timestamptz not null default now(),
    foreign key (project_id, author_id) references public.project_members(project_id, user_id)
);

create table public.assets (
    id uuid primary key default gen_random_uuid(),
    report_id uuid not null references public.reports(id),
    kind text not null check (kind in ('photo', 'audio')),
    storage_path text not null unique check (btrim(storage_path) <> '')
);

create table public.issues (
    id uuid primary key default gen_random_uuid(),
    report_id uuid not null references public.reports(id),
    title text not null check (btrim(title) <> ''),
    description text not null
);

create table public.tasks (
    id uuid primary key default gen_random_uuid(),
    issue_id uuid not null references public.issues(id),
    assignee_id uuid references public.profiles(id),
    title text not null check (btrim(title) <> ''),
    status text not null default 'open' check (status in ('open', 'done'))
);

create table public.ai_runs (
    id uuid primary key default gen_random_uuid(),
    report_id uuid not null references public.reports(id),
    provider text not null,
    status text not null check (status in ('succeeded', 'failed')),
    created_at timestamptz not null default now()
);

-- Start with client access closed.
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.reports enable row level security;
alter table public.assets enable row level security;
alter table public.issues enable row level security;
alter table public.tasks enable row level security;
alter table public.ai_runs enable row level security;
