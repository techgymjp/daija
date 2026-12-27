// アプリ（Capacitor）でだけ使う機能。Web 版では NATIVE が false で、何もしない
const cap = globalThis.Capacitor;
export const NATIVE = !!cap?.isNativePlatform?.();
export const plugin = (name) => (NATIVE ? cap.Plugins?.[name] : null) || null;

const base64 = (blob) => new Promise((ok, ng) => {
  const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => ng(r.error); r.readAsDataURL(blob);
});

// Android の共有メニューを出す。画像は、いったん一時フォルダに置いて渡す
export async function shareNative(text, img) {
  const o = text ? { text } : {};
  if (img) {
    try {
      const { uri } = await plugin('Filesystem').writeFile({ path: img.type === 'image/jpeg' ? 'daija.jpg' : 'daija.png', data: await base64(img), directory: 'CACHE' });
      o.files = [uri];
    } catch (e) { console.warn('share image', e); }
  }
  if (o.text || o.files) await plugin('Share').share(o).catch(() => {});      // 閉じただけでもエラーになるので、何もしない
}

// 写真アプリに保存する。できない端末（Android 9 以前）では共有メニューを出す。保存できたら true
export async function saveNative(img) {
  try { await plugin('SaveImage').save({ data: await base64(img) }); return true; }
  catch { await shareNative('', img); return false; }
}
