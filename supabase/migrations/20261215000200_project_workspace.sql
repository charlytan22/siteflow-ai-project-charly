begin;

-- PostgREST needs this link to embed reports under projects.
alter table public.reports add constraint reports_project_id_fkey
    foreign key (project_id) references public.projects(id);

grant select on public.reports, public.issues, public.tasks to authenticated;

create policy read_project_reports on public.reports
    for select to authenticated
    using (project_id in (select project_id from public.project_members));

create policy read_project_issues on public.issues
    for select to authenticated
    using (report_id in (select id from public.reports));

create policy read_project_tasks on public.tasks
    for select to authenticated
    using (issue_id in (select id from public.issues));

commit;
notify pgrst, 'reload schema';
