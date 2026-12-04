// @ts-nocheck
// Supabase Edge Function: send-delivery-reminders
// Deploy: supabase functions deploy send-delivery-reminders
// Hỗ trợ 2 chế độ:
//   1. Cron (mặc định): Quét tất cả user có telegram_chat_id và gửi nhắc lịch tổng hợp
//   2. Test ({ mode: "test", user_id: "..." }): Gửi tin nhắn test từ Frontend (không đổi cờ reminded_*)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface OrderRecord {
  id: string;
  user_id: string;
  customer_name: string;
  phone: string;
  address: string;
  note: string;
  delivery_date: string;
  delivery_time_slot: string;
  cod_amount: number;
  is_paid: boolean;
  is_packed: boolean;
  status: string;
  reminded_before_1_day: boolean;
  reminded_same_day: boolean;
}

interface ProfileRecord {
  id: string;
  telegram_chat_id: string;
  telegram_username: string | null;
}

function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${new Intl.NumberFormat('vi-VN').format(safe)}đ`;
}

/**
 * Lấy ngày YYYY-MM-DD theo đúng múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7)
 */
function getVietnamDateParts(offsetDays = 0): {
  isoDate: string;
  displayDate: string;
} {
  const now = new Date();
  const target = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const isoDate = formatter.format(target); // YYYY-MM-DD
  const [y, m, d] = isoDate.split('-');
  return { isoDate, displayDate: `${d}/${m}/${y}` };
}

function truncate(text: string, maxLen: number): string {
  const chars = Array.from((text || '').trim().replace(/\s+/g, ' '));
  if (chars.length <= maxLen) return chars.join('');
  return `${chars.slice(0, Math.max(1, maxLen - 1)).join('')}…`;
}

function padRight(text: string, width: number): string {
  const truncated = truncate(text, width);
  const len = Array.from(truncated).length;
  return len >= width ? truncated : truncated + ' '.repeat(width - len);
}

function padLeft(text: string, width: number): string {
  const truncated = truncate(text, width);
  const len = Array.from(truncated).length;
  return len >= width ? truncated : ' '.repeat(width - len) + truncated;
}

function formatCompactCod(order: OrderRecord): string {
  if (order.is_paid) return 'Đã CK';
  const amount = Number(order.cod_amount) || 0;
  if (amount <= 0) return '0đ';
  if (amount >= 1_000_000) {
    const millions = (amount / 1_000_000)
      .toFixed(2)
      .replace(/\.?0+$/, '');
    return `${millions}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
}

function formatCompactSlot(order: OrderRecord, todayIso: string): string {
  if (order.delivery_date < todayIso) {
    const [, m, d] = order.delivery_date.split('-');
    return `${d}/${m}`;
  }
  const slot = (order.delivery_time_slot || '').trim();
  const lower = slot.toLowerCase();
  if (!slot) return 'Cả ngày';
  if (lower.startsWith('sáng')) return 'Sáng';
  if (lower.startsWith('chiều')) return 'Chiều';
  if (lower.startsWith('tối')) return 'Tối';
  if (lower.includes('hành chính')) return 'H.chính';
  return truncate(slot, 7);
}

function buildAsciiTable(
  orders: OrderRecord[],
  col2Header: string,
  todayIso: string
): string {
  const W1 = 13;
  const W2 = 7;
  const W3 = 8;

  const header = `${padRight('Khách', W1)} | ${padRight(col2Header, W2)} | ${padLeft('COD', W3)}`;
  const divider = `${'-'.repeat(W1)}-+-${'-'.repeat(W2)}-+-${'-'.repeat(W3)}`;
  const rows = orders.map((order) => {
    const col1 = padRight(order.customer_name, W1);
    const col2 = padRight(formatCompactSlot(order, todayIso), W2);
    const col3 = padLeft(formatCompactCod(order), W3);
    return `${col1} | ${col2} | ${col3}`;
  });

  return `<pre>${escapeHtml([header, divider, ...rows].join('\n'))}</pre>`;
}

function buildExpandableDetails(
  orders: OrderRecord[],
  todayIso: string
): string {
  const detailLines = orders.map((order, idx) => {
    const num = idx + 1;
    const name = escapeHtml(order.customer_name);
    const phone = escapeHtml(order.phone || 'Chưa có SĐT');
    const address = escapeHtml(order.address || 'Chưa có địa chỉ');
    const slot = order.delivery_time_slot
      ? ` • ${escapeHtml(order.delivery_time_slot)}`
      : '';
    const overdueTag =
      order.delivery_date < todayIso
        ? ` <b>[Quá hạn ${order.delivery_date.slice(8, 10)}/${order.delivery_date.slice(5, 7)}]</b>`
        : '';
    const codLabel = order.is_paid
      ? '<b>Đã CK</b>'
      : `<b>COD ${formatVND(order.cod_amount)}</b>`;
    const noteLine = order.note
      ? `\n   📝 ${escapeHtml(truncate(order.note, 120))}`
      : '';

    return `${num}. <b>${name}</b>${overdueTag}\n   📞 ${phone}${slot} • ${codLabel}\n   📍 ${address}${noteLine}`;
  });

  return `<blockquote expandable>${detailLines.join('\n\n')}</blockquote>`;
}

function buildUserDigestMessage(params: {
  isTest: boolean;
  displayDate: string;
  todayIso: string;
  urgentOrders: OrderRecord[];
  deliverTodayOrders: OrderRecord[];
  packTomorrowOrders: OrderRecord[];
}): string {
  const {
    isTest,
    displayDate,
    todayIso,
    urgentOrders,
    deliverTodayOrders,
    packTomorrowOrders,
  } = params;

  const allOrders = [
    ...urgentOrders,
    ...deliverTodayOrders,
    ...packTomorrowOrders,
  ];
  const totalCod = allOrders
    .filter((o) => !o.is_paid)
    .reduce((sum, o) => sum + (Number(o.cod_amount) || 0), 0);

  const buildMessage = (includeDetails: boolean): string => {
    const lines: string[] = [];
    lines.push(
      isTest
        ? `🔔 <b>[TEST] ShipNote — Lịch ngày ${displayDate}</b>`
        : `📦 <b>ShipNote — Nhắc lịch ngày ${displayDate}</b>`
    );
    lines.push(
      `📊 Tổng: <b>${allOrders.length} đơn</b> • COD cần thu: <b>${formatVND(totalCod)}</b>`
    );

    if (urgentOrders.length > 0) {
      lines.push('');
      lines.push(
        `🚨 <b>ĐƠN GẤP / QUÁ HẠN CHƯA GÓI (${urgentOrders.length})</b>`
      );
      lines.push(buildAsciiTable(urgentOrders, 'Hẹn', todayIso));
      if (includeDetails) {
        lines.push(buildExpandableDetails(urgentOrders, todayIso));
      }
    }

    if (deliverTodayOrders.length > 0) {
      lines.push('');
      lines.push(
        `🚚 <b>CẦN GIAO HÔM NAY — ĐÃ GÓI (${deliverTodayOrders.length})</b>`
      );
      lines.push(buildAsciiTable(deliverTodayOrders, 'Giờ', todayIso));
      if (includeDetails) {
        lines.push(buildExpandableDetails(deliverTodayOrders, todayIso));
      }
    }

    if (packTomorrowOrders.length > 0) {
      lines.push('');
      lines.push(
        `📦 <b>CHUẨN BỊ GÓI CHO NGÀY MAI (${packTomorrowOrders.length})</b>`
      );
      lines.push(buildAsciiTable(packTomorrowOrders, 'Giờ', todayIso));
      if (includeDetails) {
        lines.push(buildExpandableDetails(packTomorrowOrders, todayIso));
      }
    }

    return lines.join('\n');
  };

  const fullMessage = buildMessage(true);
  // Giới hạn của Telegram là 4096 ký tự: nếu quá dài thì fallback chỉ gửi bảng tóm tắt
  if (fullMessage.length <= 4000) {
    return fullMessage;
  }
  return buildMessage(false).slice(0, 4000);
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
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
  if (!res.ok) {
    const errBody = await res.text();
    return { ok: false, error: errBody };
  }
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const botToken = (Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '')
      .trim()
      .replace(/^bot/i, '');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!botToken || !supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          error:
            'Thiếu biến môi trường TELEGRAM_BOT_TOKEN / SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.',
        }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    let body: { mode?: string; user_id?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const mode = body?.mode === 'test' ? 'test' : 'cron';
    const today = getVietnamDateParts(0);
    const tomorrow = getVietnamDateParts(1);

    // =========================================================================
    // CHẾ ĐỘ 1: TEST (gọi từ nút "Gửi tin nhắn test" trên Frontend)
    // =========================================================================
    if (mode === 'test') {
      let targetUserId = body?.user_id?.trim() ?? '';

      // Xác thực JWT người dùng gọi từ Frontend nếu có Authorization header
      const authHeader = req.headers.get('Authorization') ?? '';
      if (authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token && token !== serviceRoleKey) {
          const { data: userData } = await supabaseAdmin.auth.getUser(token);
          if (userData?.user) {
            targetUserId = userData.user.id;
          }
        }
      }

      if (!targetUserId) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Thiếu user_id để gửi tin nhắn test.' }),
          {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      const { data: profile, error: profileErr } = await supabaseAdmin
        .from('profiles')
        .select('id, telegram_chat_id, telegram_username')
        .eq('id', targetUserId)
        .maybeSingle();

      if (profileErr || !profile?.telegram_chat_id) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: 'Tài khoản chưa kết nối Telegram. Vui lòng kết nối trước.',
          }),
          {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      const { data: userOrders } = await supabaseAdmin
        .from('orders')
        .select('*')
        .eq('user_id', targetUserId)
        .eq('status', 'pending')
        .lte('delivery_date', tomorrow.isoDate)
        .order('delivery_date', { ascending: true });

      const pending = (userOrders ?? []) as OrderRecord[];
      const urgentOrders = pending.filter(
        (o) => !o.is_packed && o.delivery_date <= today.isoDate
      );
      const deliverTodayOrders = pending.filter(
        (o) => o.is_packed && o.delivery_date === today.isoDate
      );
      const packTomorrowOrders = pending.filter(
        (o) => !o.is_packed && o.delivery_date === tomorrow.isoDate
      );

      const hasAny =
        urgentOrders.length > 0 ||
        deliverTodayOrders.length > 0 ||
        packTomorrowOrders.length > 0;

      const text = hasAny
        ? buildUserDigestMessage({
            isTest: true,
            displayDate: today.displayDate,
            todayIso: today.isoDate,
            urgentOrders,
            deliverTodayOrders,
            packTomorrowOrders,
          })
        : [
            `🔔 <b>[TEST] ShipNote — Kết nối Telegram hoạt động tốt!</b>`,
            `📅 Ngày VN: <b>${today.displayDate}</b>`,
            '',
            'Hiện tại bạn không có đơn gấp, đơn giao hôm nay hay đơn cần gói cho ngày mai.',
            'Khi có đơn phù hợp, bot sẽ tự động gửi tổng hợp lúc <b>08:00</b> và <b>18:00</b>.',
          ].join('\n');

      const sendRes = await sendTelegramMessage(
        botToken,
        profile.telegram_chat_id,
        text
      );

      if (!sendRes.ok) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: `Telegram từ chối tin nhắn: ${sendRes.error}`,
          }),
          {
            status: 502,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      return new Response(
        JSON.stringify({
          ok: true,
          mode: 'test',
          message: 'Đã gửi tin nhắn test tới Telegram của bạn!',
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    // =========================================================================
    // CHẾ ĐỘ 2: CRON (quét toàn bộ user đã kết nối Telegram)
    // =========================================================================
    const { data: profilesData, error: profilesErr } = await supabaseAdmin
      .from('profiles')
      .select('id, telegram_chat_id, telegram_username')
      .not('telegram_chat_id', 'is', null);

    if (profilesErr) {
      throw new Error(`Lỗi truy vấn profiles: ${profilesErr.message}`);
    }

    const profiles = (profilesData ?? []) as ProfileRecord[];
    if (profiles.length === 0) {
      return new Response(
        JSON.stringify({
          ok: true,
          mode: 'cron',
          date_vn: today.isoDate,
          users_notified: 0,
          orders_reminded: 0,
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const userIds = profiles.map((p) => p.id);
    const { data: ordersData, error: ordersErr } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('status', 'pending')
      .in('user_id', userIds)
      .lte('delivery_date', tomorrow.isoDate)
      .order('delivery_date', { ascending: true });

    if (ordersErr) {
      throw new Error(`Lỗi truy vấn orders: ${ordersErr.message}`);
    }

    const ordersByUser = new Map<string, OrderRecord[]>();
    for (const order of (ordersData ?? []) as OrderRecord[]) {
      const list = ordersByUser.get(order.user_id) ?? [];
      list.push(order);
      ordersByUser.set(order.user_id, list);
    }

    let usersNotified = 0;
    let ordersReminded = 0;

    for (const profile of profiles) {
      const userOrders = ordersByUser.get(profile.id) ?? [];
      if (userOrders.length === 0) continue;

      // 1. Đơn gấp / quá hạn chưa gói (luôn cảnh báo đỏ cho tới khi được gói hoặc giao)
      const urgentOrders = userOrders.filter(
        (o) => !o.is_packed && o.delivery_date <= today.isoDate
      );

      // 2. Đã gói + giao hôm nay + chưa nhắc trong ngày
      const deliverTodayOrders = userOrders.filter(
        (o) =>
          o.is_packed &&
          o.delivery_date === today.isoDate &&
          !o.reminded_same_day
      );

      // 3. Chưa gói + giao ngày mai + chưa nhắc trước 1 ngày
      const packTomorrowOrders = userOrders.filter(
        (o) =>
          !o.is_packed &&
          o.delivery_date === tomorrow.isoDate &&
          !o.reminded_before_1_day
      );

      const totalForUser =
        urgentOrders.length +
        deliverTodayOrders.length +
        packTomorrowOrders.length;
      if (totalForUser === 0) continue;

      const messageText = buildUserDigestMessage({
        isTest: false,
        displayDate: today.displayDate,
        todayIso: today.isoDate,
        urgentOrders,
        deliverTodayOrders,
        packTomorrowOrders,
      });

      const sendRes = await sendTelegramMessage(
        botToken,
        profile.telegram_chat_id,
        messageText
      );

      if (!sendRes.ok) {
        console.error(
          `Failed sending Telegram reminder to user ${profile.id}:`,
          sendRes.error
        );
        continue;
      }

      usersNotified += 1;
      ordersReminded += totalForUser;

      // Chỉ cập nhật cờ đã nhắc sau khi gửi Telegram thành công
      if (packTomorrowOrders.length > 0) {
        const ids = packTomorrowOrders.map((o) => o.id);
        await supabaseAdmin
          .from('orders')
          .update({ reminded_before_1_day: true })
          .in('id', ids);
      }

      if (deliverTodayOrders.length > 0) {
        const ids = deliverTodayOrders.map((o) => o.id);
        await supabaseAdmin
          .from('orders')
          .update({ reminded_same_day: true })
          .in('id', ids);
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        mode: 'cron',
        date_vn: today.isoDate,
        users_notified: usersNotified,
        orders_reminded: ordersReminded,
      }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    console.error('send-delivery-reminders error:', err);
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Internal server error',
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  }
});
