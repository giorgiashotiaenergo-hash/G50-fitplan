import { APP_VERSION } from './appVersion';
import {
  isNativeAndroidWorkoutSupported,
  saveNativeApkToDownloads,
  saveNativeTextFileToDownloads,
  shareNativeApk,
} from './nativeWorkoutNotification';

export interface StandardAppDownloadOutcome {
  ok: boolean;
  fileName: string;
  location: 'Downloads' | 'browser';
  kind: 'apk' | 'html';
  sizeBytes?: number;
  error?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildStandardAppInstallerHtml(appUrl: string): string {
  const safeUrl = appUrl.replace(/#.*$/, '');
  const cleanLauncherUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}standard=1`;
  const escapedUrl = escapeHtml(cleanLauncherUrl);
  const escapedVersion = escapeHtml(APP_VERSION);

  return `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>G50 fitplan — სტანდარტული ვერსია (${escapedVersion})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #020617;
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 24px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    }
    .badge {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(249, 115, 22, 0.15);
      border: 1px solid rgba(249, 115, 22, 0.35);
      color: #fb923c;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 14px;
    }
    h1 { font-size: 24px; font-weight: 900; margin-bottom: 8px; letter-spacing: -0.02em; }
    p { font-size: 14px; line-height: 1.55; color: #94a3b8; margin-bottom: 22px; }
    .btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 50px;
      border-radius: 14px;
      background: #ea580c;
      color: #ffffff;
      font-weight: 800;
      font-size: 15px;
      text-decoration: none;
      transition: background 0.15s ease;
    }
    .btn:hover { background: #f97316; }
    .meta { margin-top: 16px; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">G50 fitplan · სტანდარტული ვერსია ${escapedVersion}</div>
    <h1>G50 fitplan</h1>
    <p>გახსენით აპლიკაციის სტანდარტული ვერსია და საჭიროების შემთხვევაში ატვირთეთ გაზიარებული პროფილის ან ჩექლისტის ფაილი.</p>
    <a class="btn" href="${escapedUrl}">სტანდარტული აპის გახსნა</a>
    <div class="meta">ვერსია ${escapedVersion} · მუშაობს Android-ზე, iPhone-ზე და ბრაუზერში</div>
  </div>
</body>
</html>`;
}

export async function downloadStandardAppFile(appUrl: string): Promise<StandardAppDownloadOutcome> {
  if (isNativeAndroidWorkoutSupported()) {
    const res = await saveNativeApkToDownloads();
    return {
      ok: res.ok,
      fileName: res.fileName || `G50-fitplan-${APP_VERSION}.apk`,
      location: 'Downloads',
      kind: 'apk',
      sizeBytes: res.sizeBytes,
      error: res.error,
    };
  }

  const safeVer = APP_VERSION.replace(/[^a-zA-Z0-9._-]/g, '');
  const fileName = `G50-fitplan-${safeVer}-standard.html`;
  const html = buildStandardAppInstallerHtml(appUrl);

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);

  return {
    ok: true,
    fileName,
    location: 'browser',
    kind: 'html',
    sizeBytes: blob.size,
  };
}

export async function downloadStandardAppLauncherFile(appUrl: string): Promise<StandardAppDownloadOutcome> {
  const safeVer = APP_VERSION.replace(/[^a-zA-Z0-9._-]/g, '');
  const fileName = `G50-fitplan-${safeVer}-standard.html`;
  const html = buildStandardAppInstallerHtml(appUrl);

  if (isNativeAndroidWorkoutSupported()) {
    const res = await saveNativeTextFileToDownloads(fileName, html, 'text/html');
    return {
      ok: res.ok,
      fileName: res.fileName || fileName,
      location: 'Downloads',
      kind: 'html',
      sizeBytes: res.sizeBytes,
      error: res.error,
    };
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);

  return {
    ok: true,
    fileName,
    location: 'browser',
    kind: 'html',
    sizeBytes: blob.size,
  };
}

export { shareNativeApk };
