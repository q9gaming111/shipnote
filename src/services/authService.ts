import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { UserProfile } from '../types/order';

function mapSupabaseUser(user: User | null): UserProfile | null {
  if (!user) return null;
  const email = user.email ?? '';
  const shopName =
    typeof user.user_metadata?.shop_name === 'string' &&
    user.user_metadata.shop_name.trim()
      ? user.user_metadata.shop_name.trim()
      : undefined;

  const fallbackName = email.includes('@') ? email.split('@')[0] : 'Chủ shop';

  return {
    id: user.id,
    name: shopName || fallbackName,
    email,
    shopName,
  };
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư (kể cả mục Spam).';
  }
  if (lower.includes('user already registered')) {
    return 'Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.';
  }
  if (lower.includes('password should be at least')) {
    return 'Mật khẩu cần tối thiểu 6 ký tự.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid email')) {
    return 'Địa chỉ email không hợp lệ.';
  }
  if (lower.includes('rate limit')) {
    return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
  }
  return message;
}

export interface SignUpResult {
  user: UserProfile | null;
  needsEmailConfirmation: boolean;
}

export const authService = {
  async getSessionUser(): Promise<UserProfile | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return mapSupabaseUser(data.session?.user ?? null);
  },

  onAuthStateChange(callback: (user: UserProfile | null) => void): () => void {
    if (!supabase) return () => {};
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(mapSupabaseUser(session?.user ?? null));
    });
    return () => {
      data.subscription.unsubscribe();
    };
  },

  async signIn(email: string, password: string): Promise<UserProfile> {
    if (!supabase) {
      throw new Error('Chưa cấu hình Supabase.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
    const profile = mapSupabaseUser(data.user);
    if (!profile) {
      throw new Error('Không thể tải thông tin tài khoản.');
    }
    return profile;
  },

  async signUp(
    email: string,
    password: string,
    shopName?: string
  ): Promise<SignUpResult> {
    if (!supabase) {
      throw new Error('Chưa cấu hình Supabase.');
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          shop_name: shopName?.trim() || undefined,
        },
      },
    });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
    return {
      user: mapSupabaseUser(data.session?.user ?? null),
      needsEmailConfirmation: Boolean(data.user && !data.session),
    };
  },

  async signOut(): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
  },
};
