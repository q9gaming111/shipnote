// @ts-nocheck
// Supabase Edge Function: telegram-webhook
// Deploy: supabase functions deploy telegram-webhook --no-verify-jwt
// Secrets cần set:
//   - TELEGRAM_BOT_TOKEN
//   - SUPABASE_URL (tự động có sẵn trên Supabase)
//   - SUPABASE_SERVICE_ROLE_KEY (tự động có sẵn trên Supabase)
//   - TELEGRAM_WEBHOOK_SECRET (tùy chọn, nếu truyền secret_token khi gọi setWebhook)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function sendTelegramMessage(
  botToken: string,
  chatId: string | number,
  text: string
): Promise<boolean> {
  const res = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    }
  );
  return res.ok;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: true, service: 'shipnote-telegram-webhook' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const webhookSecret = Deno.env.get('TELEGRAM_WEBHOOK_SECRET');
    if (webhookSecret) {
      const incomingSecret = req.headers.get('x-telegram-bot-api-secret-token');
      if (incomingSecret !== webhookSecret) {
        return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    const botToken = (Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '')
      .trim()
      .replace(/^bot/i, '');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!botToken || !supabaseUrl || !serviceRoleKey) {
      console.error('Missing required environment variables for telegram-webhook');
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const update = await req.json();
    const message = update?.message;
    const chatId = message?.chat?.id;
    const rawText: string = (message?.text ?? '').trim();

    if (!chatId || !rawText) {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Xử lý lệnh /start hoặc /start <user_id>
    if (rawText.startsWith('/start')) {
      const parts = rawText.split(/\s+/);
      const userId = parts[1]?.trim() ?? '';

      if (!UUID_REGEX.test(userId)) {
        await sendTelegramMessage(
          botToken,
          chatId,
          [
            '👋 Chào mừng bạn đến với <b>ShipNote Bot</b>!',
            '',
            'Để liên kết tài khoản nhận nhắc lịch giao hàng tự động:',
            '1. Mở ứng dụng web <b>ShipNote</b> và đăng nhập.',
            '2. Bấm nút <b>Kết nối Telegram</b> ở góc trên màn hình.',
            '3. Nhấn <b>Start</b> từ đường dẫn mở ra.',
          ].join('\n')
        );
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false },
      });

      const fromUser = message?.from;
      const telegramUsername = fromUser?.username
        ? `@${fromUser.username}`
        : [fromUser?.first_name, fromUser?.last_name].filter(Boolean).join(' ') ||
          null;

      // Kiểm tra user có tồn tại trong hệ thống auth hay không
      const { data: authData, error: authErr } =
        await supabaseAdmin.auth.admin.getUserById(userId);

      if (authErr || !authData?.user) {
        await sendTelegramMessage(
          botToken,
          chatId,
          '⚠️ Đường dẫn kết nối không hợp lệ hoặc tài khoản không tồn tại. Vui lòng mở lại nút <b>Kết nối Telegram</b> trên web ShipNote.'
        );
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const { error: upsertErr } = await supabaseAdmin
        .from('profiles')
        .upsert(
          {
            id: userId,
            telegram_chat_id: String(chatId),
            telegram_username: telegramUsername,
          },
          { onConflict: 'id' }
        );

      if (upsertErr) {
        console.error('Failed to update profile telegram_chat_id:', upsertErr);
        await sendTelegramMessage(
          botToken,
          chatId,
          '❌ Có lỗi khi lưu thông tin kết nối. Vui lòng thử lại sau ít giây.'
        );
      } else {
        await sendTelegramMessage(
          botToken,
          chatId,
          [
            '✅ <b>Kết nối ShipNote thành công!</b>',
            '',
            'Từ giờ bot sẽ tự động gửi nhắc lịch theo giờ Việt Nam:',
            '• <b>08:00 sáng:</b> Nhắc đơn đã gói cần giao hôm nay &amp; cảnh báo đỏ đơn gấp/quá hạn.',
            '• <b>18:00 tối:</b> Nhắc chuẩn bị đóng gói các đơn giao ngày mai.',
            '',
            '👉 Hãy quay lại web ShipNote, bấm <b>Làm mới trạng thái</b> hoặc <b>Gửi tin nhắn test</b> để kiểm tra ngay!',
          ].join('\n')
        );
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('telegram-webhook unexpected error:', err);
    // Luôn trả 200 để Telegram không retry vô hạn
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
