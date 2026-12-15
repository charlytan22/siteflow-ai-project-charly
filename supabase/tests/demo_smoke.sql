do $$
begin
    if not exists (
        select 1
        from public.tasks as task
        join public.issues as issue on issue.id = task.issue_id
        join public.reports as report on report.id = issue.report_id
        join public.project_members as member
          on member.project_id = report.project_id and member.user_id = task.assignee_id
        join public.ai_runs as run on run.report_id = report.id
        where report.id = '00000000-0000-4000-8000-000000000003'
          and report.status = 'approved' and task.status = 'open'
          and run.provider = 'fixture' and run.status = 'succeeded'
    ) then
        raise exception 'Expected approved demo report linked to an open task and AI run';
    end if;

    begin
        update public.tasks set status = 'invalid'
        where issue_id = '00000000-0000-4000-8000-000000000004';
        raise exception 'Task accepted an invalid status';
    exception when check_violation then
        null;
    end;
end;
$$;
