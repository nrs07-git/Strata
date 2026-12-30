-- ============================================================================
-- Strata Kanban — Automated PostgreSQL Activity Logging Triggers
-- ============================================================================

create or replace function public.log_column_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
begin
  if (tg_op = 'INSERT') then
    insert into public.activity_logs (
      board_id, user_id, action, entity_type, entity_id, entity_name, new_data
    )
    values (
      new.board_id,
      v_actor_id,
      'created',
      'column',
      new.id,
      new.title,
      jsonb_build_object('title', new.title, 'wip_limit', new.wip_limit)
    );
    return new;
  end if;

  if (tg_op = 'UPDATE') then
    if (old.title is distinct from new.title) then
      insert into public.activity_logs (
        board_id, user_id, action, entity_type, entity_id, entity_name, old_data, new_data
      )
      values (
        new.board_id,
        v_actor_id,
        'renamed',
        'column',
        new.id,
        new.title,
        jsonb_build_object('title', old.title),
        jsonb_build_object('title', new.title)
      );
    elsif (old.wip_limit is distinct from new.wip_limit) then
      insert into public.activity_logs (
        board_id, user_id, action, entity_type, entity_id, entity_name, old_data, new_data
      )
      values (
        new.board_id,
        v_actor_id,
        'updated',
        'column',
        new.id,
        new.title,
        jsonb_build_object('field', 'wip_limit', 'wip_limit', old.wip_limit),
        jsonb_build_object('field', 'wip_limit', 'wip_limit', new.wip_limit)
      );
    end if;
    return new;
  end if;

  if (tg_op = 'DELETE') then
    -- Guard against cascading board deletion
    if exists (select 1 from public.boards where id = old.board_id) then
      insert into public.activity_logs (
        board_id, user_id, action, entity_type, entity_id, entity_name, old_data
      )
      values (
        old.board_id,
        v_actor_id,
        'deleted',
        'column',
        old.id,
        old.title,
        jsonb_build_object('title', old.title)
      );
    end if;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_columns_activity on public.columns;
create trigger trg_columns_activity
  after insert or update or delete on public.columns
  for each row execute function public.log_column_activity();

-- ----------------------------------------------------------------------------

create or replace function public.log_card_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_old_col_title text;
  v_new_col_title text;
  v_changed_field text;
  v_old_payload jsonb := '{}'::jsonb;
  v_new_payload jsonb := '{}'::jsonb;
begin
  if (tg_op = 'INSERT') then
    if v_actor_id is null then
      v_actor_id := new.created_by;
    end if;

    select title into v_new_col_title from public.columns where id = new.column_id;

    insert into public.activity_logs (
      board_id, user_id, action, entity_type, entity_id, entity_name, new_data
    )
    values (
      new.board_id,
      v_actor_id,
      'created',
      'card',
      new.id,
      new.title,
      jsonb_build_object(
        'column_id', new.column_id,
        'column_title', v_new_col_title,
        'priority', new.priority,
        'status', new.status
      )
    );
    return new;
  end if;

  if (tg_op = 'UPDATE') then
    -- Check column move first
    if (old.column_id is distinct from new.column_id) then
      select title into v_old_col_title from public.columns where id = old.column_id;
      select title into v_new_col_title from public.columns where id = new.column_id;

      insert into public.activity_logs (
        board_id, user_id, action, entity_type, entity_id, entity_name, old_data, new_data
      )
      values (
        new.board_id,
        v_actor_id,
        'moved',
        'card',
        new.id,
        new.title,
        jsonb_build_object('column_id', old.column_id, 'column_title', v_old_col_title),
        jsonb_build_object('column_id', new.column_id, 'column_title', v_new_col_title)
      );
      return new;
    end if;

    -- Track meaningful attribute updates (ignore pure position reorders)
    if (old.priority is distinct from new.priority) then
      v_changed_field := 'priority';
      v_old_payload := v_old_payload || jsonb_build_object('priority', old.priority);
      v_new_payload := v_new_payload || jsonb_build_object('priority', new.priority);
    end if;

    if (old.status is distinct from new.status) then
      v_changed_field := coalesce(v_changed_field, 'status');
      v_old_payload := v_old_payload || jsonb_build_object('status', old.status);
      v_new_payload := v_new_payload || jsonb_build_object('status', new.status);
    end if;

    if (old.title is distinct from new.title) then
      v_changed_field := coalesce(v_changed_field, 'title');
      v_old_payload := v_old_payload || jsonb_build_object('title', old.title);
      v_new_payload := v_new_payload || jsonb_build_object('title', new.title);
    end if;

    if (old.assignee_id is distinct from new.assignee_id) then
      v_changed_field := coalesce(v_changed_field, 'assignee');
      v_old_payload := v_old_payload || jsonb_build_object('assignee_id', old.assignee_id);
      v_new_payload := v_new_payload || jsonb_build_object('assignee_id', new.assignee_id);
    end if;

    if (old.due_date is distinct from new.due_date) then
      v_changed_field := coalesce(v_changed_field, 'due_date');
      v_old_payload := v_old_payload || jsonb_build_object('due_date', old.due_date);
      v_new_payload := v_new_payload || jsonb_build_object('due_date', new.due_date);
    end if;

    if (old.labels is distinct from new.labels) then
      v_changed_field := coalesce(v_changed_field, 'labels');
      v_old_payload := v_old_payload || jsonb_build_object('labels', old.labels);
      v_new_payload := v_new_payload || jsonb_build_object('labels', new.labels);
    end if;

    if (old.description is distinct from new.description) then
      v_changed_field := coalesce(v_changed_field, 'description');
      v_old_payload := v_old_payload || jsonb_build_object('description_updated', true);
      v_new_payload := v_new_payload || jsonb_build_object('description_updated', true);
    end if;

    if v_changed_field is not null then
      v_old_payload := v_old_payload || jsonb_build_object('field', v_changed_field);
      v_new_payload := v_new_payload || jsonb_build_object('field', v_changed_field);

      insert into public.activity_logs (
        board_id, user_id, action, entity_type, entity_id, entity_name, old_data, new_data
      )
      values (
        new.board_id,
        v_actor_id,
        'updated',
        'card',
        new.id,
        new.title,
        v_old_payload,
        v_new_payload
      );
    end if;

    return new;
  end if;

  if (tg_op = 'DELETE') then
    -- Guard against cascading board or column deletion
    if exists (select 1 from public.boards where id = old.board_id)
       and exists (select 1 from public.columns where id = old.column_id) then
      insert into public.activity_logs (
        board_id, user_id, action, entity_type, entity_id, entity_name, old_data
      )
      values (
        old.board_id,
        v_actor_id,
        'deleted',
        'card',
        old.id,
        old.title,
        jsonb_build_object('column_id', old.column_id, 'priority', old.priority)
      );
    end if;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_cards_activity on public.cards;
create trigger trg_cards_activity
  after insert or update or delete on public.cards
  for each row execute function public.log_card_activity();
