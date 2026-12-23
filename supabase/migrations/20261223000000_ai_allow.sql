-- 나의 서재 — v3.4: AI 기능은 허락된 사람만 (독서모임원이 들어와도 AI 무료 사용량을 나눠 쓰지 않게)
-- 이 표에 줄이 있는 사람만 AI 비서 · 제목/키워드 추천 · 맞춤법 · 음성 정리를 써요.
-- 처음엔 지금까지 가입한 사람 모두를 넣어요. 나중에 사람을 더하려면 SQL 편집기에서:
--   insert into public.ai_allow (user_id) select user_id from public.profiles where name = '이름';
create table if not exists public.ai_allow (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.ai_allow enable row level security;
drop policy if exists ai_allow_own on public.ai_allow;
create policy ai_allow_own on public.ai_allow for select to authenticated using (user_id = auth.uid());

insert into public.ai_allow (user_id) select user_id from public.profiles on conflict do nothing;
