-- 나의 서재 — v3.13: 짝꿍이 쓴 기록 알림. 10분마다 서버 함수 newsCron을 불러요 (표는 바꾸지 않아요)
select cron.unschedule('mylib-news') where exists (select 1 from cron.job where jobname = 'mylib-news');
select cron.schedule('mylib-news', '*/10 * * * *', $$select private.call_api('newsCron')$$);
