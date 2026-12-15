create or replace function private.pk_fill_questions(p_match_id uuid,p_level integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  delete from private.pk_match_questions where match_id=p_match_id;
  with selected as (
    (select * from private.pk_question_bank where active and question_type='meaning' and vocab_level<=p_level order by random() limit 12)
    union all
    (select * from private.pk_question_bank where active and question_type='reading' and vocab_level<=p_level order by random() limit 8)
  ), ranked as (
    select s.*,
      row_number() over(partition by question_type order by vocab_level,random()) as type_order
    from selected s
  ), ordered as (
    select row_number() over(order by type_order,random())::smallint as n,* from ranked
  )
  insert into private.pk_match_questions(match_id,question_no,question_type,vocab_level,prompt,options,correct_option)
  select p_match_id,n,question_type,vocab_level,prompt,options,correct_option from ordered;
  get diagnostics v_count=row_count;
  return v_count;
end;
$$;
