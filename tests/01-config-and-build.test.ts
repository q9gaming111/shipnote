import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(process.cwd());
const readText = (relPath: string) => readFileSync(resolve(ROOT, relPath), 'utf8');

describe('01. Config, GitHub Pages, Mobile Anti-Zoom & Cron', () => {
  it('vite.config.ts cấu hình base: "./" và outDir: "dist" chuẩn GitHub Pages', () => {
    const content = readText('vite.config.ts');
    expect(content).toMatch(/base:\s*['"]\.\/['"]/);
    expect(content).toMatch(/outDir:\s*['"]dist['"]/);
    expect(content).toContain('react()');
    expect(content).toContain('tailwindcss()');
  });

  it('index.html cấu hình ngôn ngữ tiếng Việt và viewport chặn tự zoom trên mobile', () => {
    const html = readText('index.html');
    expect(html).toContain('lang="vi"');
    expect(html).toContain('width=device-width');
    expect(html).toContain('initial-scale=1.0');
    expect(html).toContain('maximum-scale=1.0');
    expect(html).toContain('user-scalable=no');
    expect(html).toContain('viewport-fit=cover');
  });

  it('src/index.css có đủ rule chống tự zoom iOS (16px input) và chống tràn ngang', () => {
    const css = readText('src/index.css');
    expect(css).toContain('@import "tailwindcss"');
    expect(css).toContain('-webkit-text-size-adjust: 100%');
    expect(css).toContain('touch-action: manipulation');
    expect(css).toContain('overflow-x: clip');
    expect(css).toMatch(/@media\s*\(max-width:\s*767px\)/);
    expect(css).toContain('font-size: 16px !important');
    expect(css).toMatch(/input\[type=['"]date['"]\]/);
    expect(css).toContain('min-width: 0');
  });

  it('.github/workflows/deploy.yml chạy test, truyền đủ 3 VITE_* Secrets và deploy ./dist', () => {
    const yml = readText('.github/workflows/deploy.yml');
    expect(yml).toContain('branches:');
    expect(yml).toContain('- main');
    expect(yml).toContain('npm test');
    expect(yml).toContain('npm run build');
    expect(yml).toContain('VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}');
    expect(yml).toContain('VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}');
    expect(yml).toContain('VITE_TELEGRAM_BOT_USERNAME: ${{ secrets.VITE_TELEGRAM_BOT_USERNAME }}');
    expect(yml).toContain('if [ -f package-lock.json ]');
    expect(yml).toContain('path: ./dist');
  });

  it('.env.example liệt kê đủ 3 biến môi trường và chỉ chứa giá trị mẫu (placeholder)', () => {
    const envExample = readText('.env.example');
    expect(envExample).toContain('VITE_SUPABASE_URL=');
    expect(envExample).toContain('VITE_SUPABASE_ANON_KEY=');
    expect(envExample).toContain('VITE_TELEGRAM_BOT_USERNAME=');
    expect(envExample).toContain('your-project-ref.supabase.co');
    expect(envExample).not.toMatch(/sb_publishable_[A-Za-z0-9_-]{10,}/);
  });

  it('supabase/cron.sql bật pg_cron/pg_net, idempotent và đặt đúng lịch 08:00 & 18:00 VN', () => {
    const sql = readText('supabase/cron.sql');
    expect(sql).toMatch(/create extension if not exists pg_cron/i);
    expect(sql).toMatch(/create extension if not exists pg_net/i);
    expect(sql).toContain("cron.unschedule('shipnote-reminder-morning-8am-vn')");
    expect(sql).toContain("cron.unschedule('shipnote-reminder-evening-6pm-vn')");
    expect(sql).toContain("'0 1 * * *'");
    expect(sql).toContain("'0 11 * * *'");
    expect(sql).toContain('<YOUR_PROJECT_REF>');
    expect(sql).toContain('<YOUR_SERVICE_ROLE_KEY>');
  });
});
