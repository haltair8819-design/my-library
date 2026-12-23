-- 나의 서재 — v3.5.4: 구글 드라이브 자동 백업 (서버가 매일/매주 내 드라이브에 저장)
-- 사람마다 한 줄: 드라이브 연결 열쇠(refresh token) · 켜기/끄기 · 주기 · 마지막 결과.
-- 열쇠는 브라우저로 절대 나가지 않게, 보안 규칙(RLS)은 켜 두고 읽기 규칙을 만들지 않아요 → 서버 함수만 읽고 써요.
create table if not exists public.drive_links (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  refresh_token text,
  auto          boolean not null default true,
  freq          text not null default 'week' check (freq in ('day', 'week')),
  folder_id     text,
  last_at       timestamptz,
  last_name     text,
  last_err      text,
  last_err_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.drive_links enable row level security;

-- 매시간 7분: 백업할 때가 된 사람을 한 번에 몇 명씩 (매일 = 20시간, 매주 = 6.5일 지나면)
select cron.unschedule('mylib-drive') where exists (select 1 from cron.job where jobname = 'mylib-drive');
select cron.schedule('mylib-drive', '7 * * * *', $$select private.call_api('driveCron')$$);
