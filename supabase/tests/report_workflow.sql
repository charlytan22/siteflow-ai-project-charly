begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);

do $$
declare
    project constant uuid := '00000000-0000-4000-8000-000000000002';
    report constant uuid := '00000000-0000-4000-8000-000000000050';
    request constant jsonb := '{"title":"Walkthrough test","draft":"The window latch sticks.","provider":"manual"}';
    review constant jsonb := '{"decision":"approved","title":"Window inspection","draft":"The window latch sticks.","issue":"Sticking latch","task":"Inspect the latch","assignee_id":"00000000-0000-4000-8000-000000000001"}';
    task_id uuid;
begin
    perform public.save_report(project, report, request);
    perform public.save_report(project, report, request);
    if (select status from public.reports where id = report) is distinct from 'draft' then
        raise exception 'Expected one draft';
    end if;
    if exists(select 1 from public.issues where report_id = report) then
        raise exception 'Issue created before approval';
    end if;
    perform public.review_report(project, report, review || '{"decision":"rejected"}');
    perform public.review_report(project, report, review || '{"decision":"draft"}');
    begin
        perform public.review_report(project, report, review || '{"assignee_id":"00000000-0000-4000-8000-000000000099"}');
        raise exception 'A non-member was assigned';
    exception when sqlstate 'PT422' then null;
    end;
    perform public.review_report(project, report, review);
    perform public.review_report(project, report, review);
    if (select count(*) from public.issues where report_id = report) <> 1 then
        raise exception 'Repeating approval created another issue';
    end if;
    select task.id into strict task_id from public.tasks task join public.issues issue on issue.id = task.issue_id
        where issue.report_id = report;
    perform public.complete_task(project, task_id);
    if (select status from public.tasks where id = task_id) is distinct from 'done' then
        raise exception 'Task was not completed';
    end if;
    perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000099', true);
    if exists (select 1 from public.project_people(project)) then raise exception 'Member names leaked'; end if;
    begin
        perform public.review_report(project, report, review);
        raise exception 'Non-member could review a report';
    exception when sqlstate 'PT404' then null;
    end;
end;
$$;

rollback;
