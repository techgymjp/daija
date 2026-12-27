import { AD_MODE } from './ads-config.js';
import { NATIVE, plugin } from './native.js';

// Google AdMob の広告。アプリのときだけ動き、Web 版では何もしない
const UNITS = {
  // Google 公式のテスト用
  test: {
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    banner: 'ca-app-pub-3940256099942544/9214589741',
  },
  // 本番。AdMob で広告ユニットを作ったら入れる。空の種類は出さない
  production: { interstitial: 'ca-app-pub-6411535997477460/1962088270', rewarded: 'ca-app-pub-6411535997477460/3043711985', banner: 'ca-app-pub-6411535997477460/8752380417' },
};
const RETRY = 20000;
const AdMob = plugin('AdMob'), testing = AD_MODE !== 'production', ids = UNITS[testing ? 'test' : 'production'];

let ready = false, showing = false, privacy = false, onClose = () => {};
const waiters = {};
const slots = {
  inter: { id: ids.interstitial, loaded: false, pending: null, load: () => AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting: testing }) },
  reward: { id: ids.rewarded, loaded: false, pending: null, load: () => AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: testing }) },
};

// 先読み。失敗したら、少し待ってやり直す
function prepare(kind) {
  const s = slots[kind];
  if (!ready || !s.id || s.loaded || s.pending) return;
  s.pending = s.load().then(() => { s.loaded = true; }).catch(() => { setTimeout(() => prepare(kind), RETRY); }).finally(() => { s.pending = null; });
}
function finish(kind, result) {
  const w = waiters[kind]; if (!w) return;
  waiters[kind] = null; showing = false; prepare(kind); onClose(); w(result); setTimeout(updateBanner);      // 次の画面が決まってから、バナーを出し直す
}
function open(kind, run) {
  showing = true; slots[kind].loaded = false; updateBanner();
  return new Promise((ok) => { waiters[kind] = ok; run().catch(() => finish(kind, false)); });
}

async function init() {
  try { await AdMob.initialize({ initializeForTesting: testing }); } catch { return; }
  // EU・英国などでは、広告の同意確認を出す。確認そのものが失敗したら、同意のいらない地域とみなして続ける
  try {
    let c = await AdMob.requestConsentInfo();
    if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = await AdMob.showConsentForm();
    ready = c.canRequestAds !== false; privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch { ready = true; }
  let earned = false;
  AdMob.addListener('bannerAdSizeChanged', (i) => { height = i?.height || 0; space(); });
  AdMob.addListener('bannerAdFailedToLoad', () => { height = 0; space(); });
  AdMob.addListener('interstitialAdDismissed', () => finish('inter'));
  AdMob.addListener('interstitialAdFailedToShow', () => finish('inter'));
  AdMob.addListener('onRewardedVideoAdShowed', () => { earned = false; });
  AdMob.addListener('onRewardedVideoAdReward', () => { earned = true; });
  AdMob.addListener('onRewardedVideoAdDismissed', () => { finish('reward', earned); earned = false; });
  AdMob.addListener('onRewardedVideoAdFailedToShow', () => finish('reward', false));
  prepare('inter'); prepare('reward'); updateBanner();
}

// バナー。画面ごとに出す・隠すを切り替え、出している間は CSS の --banner-h だけ下をあける
let wanted = false, made = false, visible = false, height = 0;
const space = () => document.documentElement.style.setProperty('--banner-h', `${visible ? height : 0}px`);
function updateBanner() {
  if (!ready || !ids.banner) return;
  const want = wanted && !showing; if (want === visible) return;
  visible = want; space();
  if (!want) AdMob.hideBanner().catch(() => {});
  else if (made) AdMob.resumeBanner().catch(() => {});
  else {
    made = true;
    AdMob.showBanner({ adId: ids.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: testing }).catch(() => { made = visible = false; space(); });
  }
}

export const Ads = {
  get showing() { return showing; },
  get canReward() { return ready && slots.reward.loaded && !showing; },
  banner(on) { wanted = on; if (AdMob) updateBanner(); },
  // 全画面広告が閉じてから fn を呼ぶ。読み込めていなければ、待たずにすぐ呼ぶ
  then(fn) {
    if (showing) return;
    if (ready && slots.inter.loaded) open('inter', () => AdMob.showInterstitial()).then(fn); else fn();
  },
  // 最後まで見たら true
  reward() { return this.canReward ? open('reward', () => AdMob.showRewardVideoAd()) : Promise.resolve(false); },
  privacyForm() { AdMob?.showPrivacyOptionsForm().catch(() => {}); },
  // closed: 広告が閉じるたびに呼ぶ。戻り値は、「広告の設定」を出す必要がある地域なら true
  async start(closed) { onClose = closed; if (NATIVE && AdMob) await init(); return privacy; },
};
