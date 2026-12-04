-- ============================================================================
-- ShipNote Scheduled Reminders (pg_cron + pg_net)
-- Chạy file này trong Supabase Dashboard -> SQL Editor
--
-- LƯU Ý TRƯỚC KHI CHẠY:
--   1. Thay <YOUR_PROJECT_REF> bằng Project Reference ID của bạn (VD: abcdefghijkl)
--   2. Thay <YOUR_SERVICE_ROLE_KEY> bằng Service Role Key (Settings -> API)
-- ============================================================================

-- 1. Bật extension pg_cron và pg_net
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- 2. Xóa lịch cũ nếu đã tồn tại (để file này chạy lại an toàn - idempotent)
do $$
begin
  perform cron.unschedule('shipnote-reminder-morning-8am-vn');
exception
  when others then null;
end $$;

do $$
begin
  perform cron.unschedule('shipnote-reminder-evening-6pm-vn');
exception
  when others then null;
end $$;

-- 3. Đặt lịch 08:00 sáng giờ Việt Nam (UTC+7 -> 01:00 UTC: '0 1 * * *')
select cron.schedule(
  'shipnote-reminder-morning-8am-vn',
  '0 1 * * *',
  $$
  select net.http_post(
    url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/send-delivery-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <YOUR_SERVICE_ROLE_KEY>'
    ),
    body := jsonb_build_object('mode', 'cron')
  ) as request_id;
  $$
);

-- 4. Đặt lịch 18:00 tối giờ Việt Nam (UTC+7 -> 11:00 UTC: '0 11 * * *')
select cron.schedule(
  'shipnote-reminder-evening-6pm-vn',
  '0 11 * * *',
  $$
  select net.http_post(
    url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/send-delivery-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <YOUR_SERVICE_ROLE_KEY>'
    ),
    body := jsonb_build_object('mode', 'cron')
  ) as request_id;
  $$
);

-- 5. Kiểm tra danh sách cron job đã tạo
select jobid, jobname, schedule, active from cron.job order by jobid;
