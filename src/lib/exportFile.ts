import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNativePlatform } from './nativeBridge';

export interface ExportResult {
  ok: boolean;
  method: 'native_share' | 'web_download' | 'error';
  error?: string;
}

/**
 * Cross-platform file export without raw /storage/emulated/0 paths
 * and without MANAGE_EXTERNAL_STORAGE.
 */
export async function exportTextFile(
  filename: string,
  content: string,
  mimeType = 'application/json'
): Promise<ExportResult> {
  if (isNativePlatform()) {
    try {
      const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const result = await Filesystem.writeFile({
        path: safeName,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: safeName,
        url: result.uri,
        dialogTitle: safeName,
      });
      return { ok: true, method: 'native_share' };
    } catch (err) {
      return {
        ok: false,
        method: 'error',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  try {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, method: 'web_download' };
  } catch (err) {
    return {
      ok: false,
      method: 'error',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
