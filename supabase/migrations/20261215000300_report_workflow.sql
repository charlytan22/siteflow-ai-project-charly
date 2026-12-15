begin;

alter table public.reports add column suggested_issue text;
alter table public.reports add column draft_provider text;

create function public.project_people(p_project uuid)
returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
    select profile.id, profile.display_name
    from public.project_members member
    join public.profiles profile on profile.id = member.user_id
    where member.project_id = p_project
      and exists (select 1 from public.project_members own
                  where own.project_id = p_project and own.user_id = auth.uid())
    order by profile.display_name, profile.id;
$$;

create function public.save_report(p_project uuid, p_report uuid, p_data jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
    member_id uuid := auth.uid();
    saved_id uuid;
    media_kind text := p_data->>'media_kind';
    media_path text := p_data->>'media_path';
begin
    if not exists (select 1 from public.project_members where project_id = p_project and user_id = member_id) then
        raise sqlstate 'PT404' using message = 'Project not found';
    end if;
    if coalesce(length(trim(p_data->>'title')), 0) not between 1 and 120
        or coalesce(length(trim(p_data->>'draft')), 0) not between 1 and 6000
        or coalesce(length(p_data->>'source'), 0) > 6000
        or coalesce(length(p_data->>'issue'), 0) > 120
        or coalesce(p_data->>'provider', '') not in ('manual', 'gemini') then
        raise sqlstate 'PT422' using message = 'Invalid report draft';
    end if;
    if (media_kind is not null or media_path is not null) and (
        coalesce(media_kind, '') not in ('photo', 'audio')
        or coalesce(media_path, '') !~ ('^' || p_project || '/' || member_id || '/' || p_report || '-[0-9a-f]{64}\.(jpg|png|webp|mp3|wav|ogg|m4a)$')
    ) then
        raise sqlstate 'PT422' using message = 'Invalid attachment';
    end if;

    insert into public.reports (id, project_id, author_id, title, source_text, draft_body, suggested_issue, draft_provider)
    values (p_report, p_project, member_id, p_data->>'title', p_data->>'source', p_data->>'draft', p_data->>'issue', p_data->>'provider')
    on conflict (id) do nothing returning id into saved_id;
    if saved_id is null then
        if exists (select 1 from public.reports where id = p_report and project_id = p_project and author_id = member_id) then
            return p_report;
        end if;
        raise sqlstate 'PT409' using message = 'Report ID is already in use';
    end if;
    if media_path is not null then
        insert into public.assets (report_id, kind, storage_path) values (p_report, media_kind, media_path);
    end if;
    if p_data->>'provider' = 'gemini' then
        insert into public.ai_runs (report_id, provider, status) values (p_report, 'gemini', 'succeeded');
    end if;
    return p_report;
end;
$$;

create function public.review_report(p_project uuid, p_report uuid, p_data jsonb)
returns text
language plpgsql security definer set search_path = '' as $$
declare
    current_status text;
    decision text := p_data->>'decision';
    finding text := nullif(trim(p_data->>'issue'), '');
    assignee uuid := (p_data->>'assignee_id')::uuid;
    new_issue uuid;
begin
    if not exists (select 1 from public.project_members where project_id = p_project and user_id = auth.uid()) then
        raise sqlstate 'PT404' using message = 'Report not found';
    end if;
    select status into current_status from public.reports where id = p_report and project_id = p_project for update;
    if current_status is null then
        raise sqlstate 'PT404' using message = 'Report not found';
    end if;
    if coalesce(decision, '') not in ('draft', 'approved', 'rejected')
        or coalesce(length(trim(p_data->>'title')), 0) not between 1 and 120
        or coalesce(length(trim(p_data->>'draft')), 0) not between 1 and 6000
        or coalesce(length(finding), 0) > 120 then
        raise sqlstate 'PT422' using message = 'Invalid review';
    end if;
    if current_status <> 'draft' and not (current_status = 'rejected' and decision = 'draft') then
        if current_status = decision then return current_status; end if;
        raise sqlstate 'PT409' using message = 'This report has already been reviewed';
    end if;
    if decision = 'approved' and finding is not null and (
        coalesce(length(trim(p_data->>'task')), 0) not between 1 and 160
        or not exists (select 1 from public.project_members where project_id = p_project and user_id = assignee)
    ) then
        raise sqlstate 'PT422' using message = 'Enter a task and select a project member';
    end if;

    update public.reports set title = trim(p_data->>'title'), draft_body = trim(p_data->>'draft'),
        suggested_issue = finding, status = decision where id = p_report;
    if decision = 'approved' and finding is not null then
        insert into public.issues (report_id, title, description)
        values (p_report, finding, trim(p_data->>'draft')) returning id into new_issue;
        insert into public.tasks (issue_id, assignee_id, title)
        values (new_issue, assignee, trim(p_data->>'task'));
    end if;
    return decision;
end;
$$;

create function public.complete_task(p_project uuid, p_task uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
    update public.tasks task set status = 'done'
    from public.issues issue join public.reports report on report.id = issue.report_id
    where task.id = p_task and task.issue_id = issue.id and task.assignee_id = auth.uid()
      and report.project_id = p_project
      and exists (select 1 from public.project_members where project_id = p_project and user_id = auth.uid());
    if not found then raise sqlstate 'PT404' using message = 'Task not found'; end if;
end;
$$;

revoke execute on function public.project_people(uuid), public.save_report(uuid, uuid, jsonb),
    public.review_report(uuid, uuid, jsonb), public.complete_task(uuid, uuid) from public, anon;
grant execute on function public.project_people(uuid), public.save_report(uuid, uuid, jsonb),
    public.review_report(uuid, uuid, jsonb), public.complete_task(uuid, uuid) to authenticated;

grant select on public.assets to authenticated;
create policy read_project_assets on public.assets for select to authenticated
    using (report_id in (select id from public.reports));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('siteflow-evidence', 'siteflow-evidence', false, 5242880,
    array['image/jpeg','image/png','image/webp','audio/mpeg','audio/wav','audio/ogg','audio/mp4']);

create policy upload_own_project_evidence on storage.objects for insert to authenticated
    with check (bucket_id = 'siteflow-evidence' and (storage.foldername(name))[2] = (select auth.uid()::text)
        and (storage.foldername(name))[1] in (select project_id::text from public.project_members));

create policy read_project_evidence on storage.objects for select to authenticated
    using (bucket_id = 'siteflow-evidence' and (storage.foldername(name))[1] in
        (select project_id::text from public.project_members));

commit;
notify pgrst, 'reload schema';
