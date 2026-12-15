-- Run after seed.sql as a database administrator in a development database.
begin;
insert into public.projects (id, name)
values ('00000000-0000-4000-8000-000000000010', 'Unassigned project');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);

do $$
begin
    if not exists (select 1 from public.projects where id = '00000000-0000-4000-8000-000000000002') then
        raise exception 'Member cannot see their project';
    end if;
    if exists (select 1 from public.projects where id = '00000000-0000-4000-8000-000000000010') then
        raise exception 'Member can see a project they were not assigned to';
    end if;
    if not exists (
        select 1 from public.reports as report
        join public.issues as issue on issue.report_id = report.id
        join public.tasks as task on task.issue_id = issue.id
        where report.id = '00000000-0000-4000-8000-000000000003'
    ) then
        raise exception 'Member cannot see the demo report and task';
    end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);

do $$
begin
    if exists (select 1 from public.projects) then
        raise exception 'User without membership can see projects';
    end if;
    if exists (select 1 from public.reports) or exists (select 1 from public.issues)
        or exists (select 1 from public.tasks) then
        raise exception 'User without membership can see project work';
    end if;
end;
$$;

rollback;
