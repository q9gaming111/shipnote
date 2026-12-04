import { supabase } from '../lib/supabase';

export interface ProfileRow {
  id: string;
  telegram_chat_id: string | null;
  telegram_username: string | null;
  shop_name: string | null;
  created_at: string;
}

export interface SendTestReminderResult {
  ok: boolean;
  message: string;
}

export const profileService = {
  async getProfile(userId: string): Promise<ProfileRow | null> {
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('id, telegram_chat_id, telegram_username, shop_name, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Không thể tải cấu hình Telegram: ${error.message}`);
    }

    if (!data) {
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .upsert({ id: userId }, { onConflict: 'id' })
        .select('id, telegram_chat_id, telegram_username, shop_name, created_at')
        .single();

      if (insertError) {
        throw new Error(`Không thể khởi tạo profile: ${insertError.message}`);
      }
      return inserted as ProfileRow;
    }

    return data as ProfileRow;
  },

  async disconnectTelegram(userId: string): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase
      .from('profiles')
      .update({
        telegram_chat_id: null,
        telegram_username: null,
      })
      .eq('id', userId);

    if (error) {
      throw new Error(`Không thể ngắt kết nối Telegram: ${error.message}`);
    }
  },

  async sendTestReminder(userId: string): Promise<SendTestReminderResult> {
    if (!supabase) {
      return {
        ok: false,
        message: 'Chưa cấu hình Supabase để gọi Edge Function.',
      };
    }

    const { data, error } = await supabase.functions.invoke(
      'send-delivery-reminders',
      {
        body: {
          mode: 'test',
          user_id: userId,
        },
      }
    );

    if (error) {
      throw new Error(
        error.message ||
          'Không thể gọi Edge Function send-delivery-reminders. Hãy kiểm tra đã deploy function chưa.'
      );
    }

    const payload = data as { ok?: boolean; message?: string; error?: string } | null;
    if (payload && payload.ok === false) {
      throw new Error(payload.error || payload.message || 'Gửi tin nhắn test thất bại.');
    }

    return {
      ok: true,
      message:
        payload?.message || 'Đã gửi tin nhắn test tới Telegram của bạn!',
    };
  },
};
