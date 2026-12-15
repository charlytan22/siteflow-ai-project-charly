grant select on public.projects, public.project_members to authenticated;

create policy read_own_memberships on public.project_members
    for select to authenticated
    using (user_id = (select auth.uid()));

create policy read_member_projects on public.projects
    for select to authenticated
    using (id in (select project_id from public.project_members));
