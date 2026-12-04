import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(process.cwd());

function collectFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', 'dist', '.git', '.temp'].includes(entry)) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collectFiles(full, acc);
    } else {
      acc.push(full);
    }
  }
  return acc;
}

describe('02. Security, Secrets, RLS & Injection Audit', () => {
  it('không có secret thật (JWT, sb_secret, sb_publishable, Telegram Bot Token) bị commit trong source code', () => {
    const targetDirs = ['src', 'supabase', '.github'];
    const files = [
      resolve(ROOT, '.env.example'),
      ...targetDirs.flatMap((d) => collectFiles(resolve(ROOT, d))),
    ];

    const secretPatterns: { name: string; regex: RegExp }[] = [
      { name: 'JWT token', regex: /\beyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\b/ },
      { name: 'Supabase Secret Key', regex: /\bsb_secret_[A-Za-z0-9_-]{12,}\b/ },
      { name: 'Supabase Publishable Key', regex: /\bsb_publishable_[A-Za-z0-9_-]{12,}\b/ },
      { name: 'Telegram Bot Token', regex: /\b\d{8,12}:AA[A-Za-z0-9_-]{30,}\b/ },
    ];

    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const { name, regex } of secretPatterns) {
        expect(content, `Phát hiện ${name} lộ trong file: ${file}`).not.toMatch(regex);
      }
    }
  });

  it('.gitignore chặn đúng .env, .env.local, node_modules, dist và supabase/.temp', () => {
    const gitignore = readFileSync(resolve(ROOT, '.gitignore'), 'utf8');
    expect(gitignore).toMatch(/^\.env$/m);
    expect(gitignore).toMatch(/^\.env\.local$/m);
    expect(gitignore).toMatch(/^node_modules\/?$/m);
    expect(gitignore).toMatch(/^dist\/?$/m);
    expect(gitignore).toMatch(/^supabase\/\.temp\/?$/m);
  });

  it('supabase/schema.sql bật RLS đầy đủ cho profiles & orders, có auth.uid() và idempotent', () => {
    const sql = readFileSync(resolve(ROOT, 'supabase/schema.sql'), 'utf8');

    expect(sql).toMatch(/create table if not exists public\.profiles/i);
    expect(sql).toMatch(/create table if not exists public\.orders/i);
    expect(sql).toMatch(/alter table public\.profiles enable row level security/i);
    expect(sql).toMatch(/alter table public\.orders enable row level security/i);

    // Policies chuẩn auth.uid()
    expect(sql).toMatch(/using\s*\(id\s*=\s*auth\.uid\(\)\)/i);
    expect(sql).toMatch(/using\s*\(user_id\s*=\s*auth\.uid\(\)\)/i);
    expect(sql).toMatch(/with check\s*\(user_id\s*=\s*auth\.uid\(\)\)/i);
    expect(sql).toMatch(/drop policy if exists/i);
    expect(sql).toMatch(/drop trigger if exists/i);

    // Data integrity constraints
    expect(sql).toMatch(/check\s*\(cod_amount\s*>=\s*0\)/i);
    expect(sql).toContain("'pending', 'delivering', 'delivered', 'cancelled'");
  });

  it('Edge Functions kiểm tra UUID, escape HTML, xác thực JWT, lọc botToken và bảo vệ 4096 ký tự', () => {
    const webhook = readFileSync(
      resolve(ROOT, 'supabase/functions/telegram-webhook/index.ts'),
      'utf8'
    );
    const reminder = readFileSync(
      resolve(ROOT, 'supabase/functions/send-delivery-reminders/index.ts'),
      'utf8'
    );

    // telegram-webhook
    expect(webhook).toContain('UUID_REGEX');
    expect(webhook).toContain('auth.admin.getUserById');
    expect(webhook).toContain(".replace(/^bot/i, '')");

    // send-delivery-reminders
    expect(reminder).toContain('function escapeHtml');
    expect(reminder).toContain('&amp;');
    expect(reminder).toContain('&lt;');
    expect(reminder).toContain('&gt;');
    expect(reminder).toContain('auth.getUser(token)');
    expect(reminder).toContain("timeZone: 'Asia/Ho_Chi_Minh'");
    expect(reminder).toContain(".replace(/^bot/i, '')");
    expect(reminder).toContain('fullMessage.length <= 4000');
  });

  it('Frontend src/ không sử dụng pattern XSS/code-injection nguy hiểm', () => {
    const srcFiles = collectFiles(resolve(ROOT, 'src'));
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8');
      expect(content, `dangerouslySetInnerHTML trong ${file}`).not.toContain(
        'dangerouslySetInnerHTML'
      );
      expect(content, `eval() trong ${file}`).not.toMatch(/\beval\s*\(/);
      expect(content, `new Function() trong ${file}`).not.toMatch(/\bnew\s+Function\s*\(/);
    }
  });
});
