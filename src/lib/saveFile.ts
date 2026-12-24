export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Descarga un archivo o, si `share`, abre el menú para enviarlo (WhatsApp y otros). */
export async function saveFile(blob: Blob, title: string, ext: string, share: boolean): Promise<'shared' | 'cancelled' | 'saved'> {
  const name = `${title.replace(/ · /g, ' - ').replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 100)}.${ext}`;
  if (share) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return 'shared';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'cancelled';
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'saved';
}
