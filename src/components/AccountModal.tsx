import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Copy, Crown, ExternalLink, LogOut, Sparkles, UserCheck, UserX } from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  getAuthErrorCode,
  isOwnerAccount,
  preloadGoogleSignInSupport,
} from '../firebase';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { SWORDS } from '../game/swords';

interface AccountModalProps {
  lang?: LanguageCode;
  t?: TranslationBundle;
  mode: 'prompt' | 'google' | 'guest';
  authUser: User | null;
  canClose: boolean;
  onSignInGoogle: () => Promise<void>;
  onContinueGuest: () => void;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

const COPY: Record<'en' | 'uz' | 'ru' | 'tr', {
  errDefault: string;
  errClosed: string;
  errBlocked: string;
  errIframe: string;
  errCookie: string;
  errDomain: string;
  errDomainHint: string;
  copyDomain: string;
  copiedDomain: string;
  openFirebaseAuth: string;
  errNetwork: string;
  errSignOut: string;
  subCanClose: string;
  subPrompt: string;
  ownerSub: string;
  saved: string;
  guestTitle: string;
  guestSub: string;
  signOut: string;
  openNewTab: string;
  connecting: string;
  googleBtn: string;
  googleSub: string;
  enterArrow: string;
  guestBtn: string;
  guestBtnSub: string;
}> = {
  en: {
    errDefault: 'Failed to sign in with Google.',
    errClosed: 'Sign-in window was closed. Please try again.',
    errBlocked: 'Browser blocked the sign-in popup. Please allow popups or open in a new tab.',
    errIframe: 'Embedded browser restrictions blocked Google Sign-In. Open in a new tab or continue as Guest.',
    errCookie: 'Browser cookie/cache restrictions blocked sign-in. Enable cookies or try again.',
    errDomain: 'This published domain is not authorized for Google Sign-In yet.',
    errDomainHint: 'Copy this domain and add it in Firebase Console → Authentication → Settings → Authorized domains, then sign in again.',
    copyDomain: 'Copy domain',
    copiedDomain: 'Copied!',
    openFirebaseAuth: 'Open Firebase Auth Settings',
    errNetwork: 'Network connection failed. Check your internet and try again.',
    errSignOut: 'Failed to sign out of account.',
    subCanClose: 'Connect a Google account or continue as Guest',
    subPrompt: 'Choose an account so your game progress is saved',
    ownerSub: `∞ Diamonds · ${SWORDS.length} Swords · All Worlds`,
    saved: 'Synced & Saved',
    guestTitle: 'Guest Mode',
    guestSub: 'Progress is not cloud-saved',
    signOut: 'Sign Out',
    openNewTab: 'Open in new tab',
    connecting: 'Connecting...',
    googleBtn: 'Sign in with Google',
    googleSub: `Diamonds, ${SWORDS.length} swords & cleared worlds are saved`,
    enterArrow: 'Sign In →',
    guestBtn: 'Continue as Guest',
    guestBtnSub: '1 Common starter sword gift · Progress not saved',
  },
  uz: {
    errDefault: 'Google bilan kirishda xatolik yuz berdi.',
    errClosed: "Kirish oynasi yopildi. Qaytadan urinib ko'ring.",
    errBlocked: 'Brauzer kirish oynasini (popup) blokladi. Ruxsat bering yoki yangi oynada oching.',
    errIframe: 'Brauzer ichki oynada (iframe) Google kirishni cheklamoqda. Yangi oynada ochib kiring yoki Mehmon sifatida davom eting.',
    errCookie: "Brauzer kesh/cookie cheklovi sababli kirib bo'lmadi. Brauzer cookie ruxsatini yoqing yoki qayta urining.",
    errDomain: "Ushbu nashr qilingan domen Google kirish uchun hali ruxsat etilmagan.",
    errDomainHint: "Quyidagi domenni nusxalab, Firebase Console → Authentication → Settings → Authorized domains bo'limiga qo'shing, so'ng qayta kiring.",
    copyDomain: 'Domenni nusxalash',
    copiedDomain: 'Nusxalandi!',
    openFirebaseAuth: 'Firebase Auth sozlamalarini ochish',
    errNetwork: 'Internet aloqasi uzildi. Tarmoqni tekshirib qayta urining.',
    errSignOut: 'Hisobdan chiqishda xatolik yuz berdi.',
    subCanClose: 'Google akkauntga ulanish yoki mehmon sifatida davom etish',
    subPrompt: "O'yin natijalari saqlanishi uchun akkaunt tanlang",
    ownerSub: `∞ Diamonds · ${SWORDS.length} Qilich · Barcha Worldlar`,
    saved: 'Saqlanadi',
    guestTitle: 'Mehmon (Guest)',
    guestSub: 'Progress saqlanmaydi',
    signOut: 'Chiqish',
    openNewTab: 'Yangi oynada ochish',
    connecting: 'Ulanmoqda...',
    googleBtn: 'Google bilan kirish',
    googleSub: `Diamondlar, ${SWORDS.length} qilich va bosilgan worldlar saqlanadi`,
    enterArrow: 'Kirish →',
    guestBtn: 'Mehmon sifatida kirish',
    guestBtnSub: "1 ta Common qilich sovg'a · Natijalar saqlanmaydi",
  },
  ru: {
    errDefault: 'Ошибка входа через Google.',
    errClosed: 'Окно входа закрыто. Попробуйте снова.',
    errBlocked: 'Браузер заблокировал всплывающее окно. Разрешите popup или откройте в новой вкладке.',
    errIframe: 'Встроенное окно (iframe) ограничивает вход Google. Откройте в новой вкладке или войдите как гость.',
    errCookie: 'Ограничения cookie/кэша мешают входу. Включите cookie или попробуйте снова.',
    errDomain: 'Этот опубликованный домен ещё не добавлен в разрешённые для входа Google.',
    errDomainHint: 'Скопируйте домен ниже и добавьте его в Firebase Console → Authentication → Settings → Authorized domains, затем войдите снова.',
    copyDomain: 'Копировать домен',
    copiedDomain: 'Скопировано!',
    openFirebaseAuth: 'Открыть настройки Firebase Auth',
    errNetwork: 'Потеряно соединение с сетью. Проверьте интернет и повторите попытку.',
    errSignOut: 'Ошибка при выходе из аккаунта.',
    subCanClose: 'Подключите Google-аккаунт или продолжите как гость',
    subPrompt: 'Выберите аккаунт для сохранения прогресса',
    ownerSub: `∞ Алмазов · ${SWORDS.length} Мечей · Все миры`,
    saved: 'Сохраняется',
    guestTitle: 'Гость (Guest)',
    guestSub: 'Прогресс не сохраняется',
    signOut: 'Выйти',
    openNewTab: 'Открыть в новой вкладке',
    connecting: 'Подключение...',
    googleBtn: 'Войти через Google',
    googleSub: `Алмазы, ${SWORDS.length} мечей и пройденные миры сохраняются`,
    enterArrow: 'Войти →',
    guestBtn: 'Войти как гость',
    guestBtnSub: '1 меч Common в подарок · Прогресс не сохраняется',
  },
  tr: {
    errDefault: 'Google ile giriş yapılırken hata oluştu.',
    errClosed: 'Giriş penceresi kapatıldı. Lütfen tekrar deneyin.',
    errBlocked: 'Tarayıcı açılır pencereyi engelledi. İzin verin veya yeni sekmede açın.',
    errIframe: 'Gömülü pencere (iframe) Google girişini kısıtlıyor. Yeni sekmede açın veya Misafir olarak devam edin.',
    errCookie: 'Tarayıcı çerez/önbellek kısıtlaması nedeniyle giriş yapılamadı.',
    errDomain: 'Bu yayınlanan alan adı henüz Google Girişi için yetkilendirilmemiş.',
    errDomainHint: 'Aşağıdaki alan adını kopyalayıp Firebase Console → Authentication → Settings → Authorized domains bölümüne ekleyin ve tekrar deneyin.',
    copyDomain: 'Alan adını kopyala',
    copiedDomain: 'Kopyalandı!',
    openFirebaseAuth: 'Firebase Auth Ayarlarını Aç',
    errNetwork: 'İnternet bağlantısı kesildi. Bağlantınızı kontrol edin.',
    errSignOut: 'Hesaptan çıkış yapılırken hata oluştu.',
    subCanClose: 'Google hesabınıza bağlanın veya misafir olarak devam edin',
    subPrompt: 'İlerlemenizin kaydedilmesi için bir hesap seçin',
    ownerSub: `∞ Elmas · ${SWORDS.length} Kılıç · Tüm Dünyalar`,
    saved: 'Kaydediliyor',
    guestTitle: 'Misafir (Guest)',
    guestSub: 'İlerleme kaydedilmez',
    signOut: 'Çıkış',
    openNewTab: 'Yeni sekmede aç',
    connecting: 'Bağlanıyor...',
    googleBtn: 'Google ile Giriş Yap',
    googleSub: `Elmaslar, ${SWORDS.length} kılıç ve geçilen dünyalar kaydedilir`,
    enterArrow: 'Giriş →',
    guestBtn: 'Misafir olarak devam et',
    guestBtnSub: '1 adet Common kılıç hediye · İlerleme kaydedilmez',
  },
};

export function AccountModal({
  lang = 'en',
  t,
  mode,
  authUser,
  canClose,
  onSignInGoogle,
  onContinueGuest,
  onSignOut,
  onClose,
}: AccountModalProps) {
  const c = COPY[lang as keyof typeof COPY] ?? COPY.en;
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showOpenTabHint, setShowOpenTabHint] = useState(false);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const isOwner = mode === 'google' && isOwnerAccount(authUser);
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  useEffect(() => {
    void preloadGoogleSignInSupport();
  }, []);

  const handleCopyDomain = async () => {
    if (!unauthorizedDomainHost || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(unauthorizedDomainHost);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setShowOpenTabHint(false);
    setUnauthorizedDomainHost(null);
    setCopiedDomain(false);
    setBusy(true);
    audio.unlock();
    audio.playSfx('ui');
    try {
      await onSignInGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : c.errDefault;
      const code = getAuthErrorCode(err);
      if (code.includes('popup-closed') || code.includes('cancelled-popup') || msg.includes('popup-closed') || msg.includes('cancelled-popup')) {
        setErrorMsg(c.errClosed);
      } else if (code.includes('popup-blocked') || msg.includes('popup-blocked')) {
        setErrorMsg(c.errBlocked);
        if (inIframe) setShowOpenTabHint(true);
      } else if (
        code.includes('internal-error') ||
        code.includes('web-storage-unsupported') ||
        msg.includes('internal-error') ||
        msg.includes('web-storage-unsupported')
      ) {
        setErrorMsg(inIframe ? c.errIframe : c.errCookie);
        if (inIframe) setShowOpenTabHint(true);
      } else if (code.includes('unauthorized-domain') || msg.includes('unauthorized-domain')) {
        setErrorMsg(c.errDomain);
        if (typeof window !== 'undefined' && window.location.hostname) {
          setUnauthorizedDomainHost(window.location.hostname);
        }
      } else if (code.includes('network-request-failed') || msg.includes('network-request-failed')) {
        setErrorMsg(c.errNetwork);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGuestClick = () => {
    setErrorMsg(null);
    audio.unlock();
    audio.playSfx('ui');
    onContinueGuest();
  };

  const handleSignOutClick = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await onSignOut();
    } catch {
      setErrorMsg(c.errSignOut);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative aaa-glass-panel border border-cyan-400/45 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 animate-modal-reveal overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent"
        />
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/25 to-sky-900/45 border border-cyan-300/50 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.22)]">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 tracking-wider uppercase">
                {canClose ? (t?.switchAccount ?? 'Switch Account') : 'Shadow of Aether'}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {canClose ? c.subCanClose : c.subPrompt}
              </p>
            </div>
          </div>

          {canClose && (
            <button
              type="button"
              onClick={() => {
                audio.playSfx('uiClose');
                onClose();
              }}
              className="aaa-btn-forged px-3.5 py-1.5 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 cursor-pointer"
            >
              {t?.close ?? 'Close'}
            </button>
          )}
        </div>

        {/* Active Account Status Banner */}
        {mode !== 'prompt' && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-900/85 border border-slate-700/75 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {isOwner && authUser ? (
                <>
                  <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-amber-200 truncate">
                      Owner · {authUser.displayName || 'Abdulvoris'}
                    </div>
                    <div className="text-[10px] text-cyan-300/90 truncate">
                      {c.ownerSub}
                    </div>
                  </div>
                </>
              ) : mode === 'google' && authUser ? (
                <>
                  <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {authUser.displayName || (t?.googleAccount ?? 'Google Account')}
                    </div>
                    <div className="text-[10px] text-emerald-300/90 truncate">
                      {authUser.email} · {c.saved}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <UserX className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-amber-200">{c.guestTitle}</div>
                    <div className="text-[10px] text-slate-400">{c.guestSub}</div>
                  </div>
                </>
              )}
            </div>
            {mode === 'google' && authUser && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSignOutClick}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/45 text-[11px] font-semibold text-rose-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3 h-3" />
                <span>{c.signOut}</span>
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-lg bg-rose-950/85 border border-rose-500/75 text-xs font-semibold text-rose-100 space-y-2"
          >
            <div className="font-bold">{errorMsg}</div>
            {unauthorizedDomainHost && (
              <div className="space-y-2 pt-1 border-t border-rose-400/30">
                <p className="text-[11px] font-normal text-rose-200/95 leading-relaxed">
                  {c.errDomainHint}
                </p>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-950/85 border border-rose-300/35">
                  <code className="text-[11px] text-amber-200 truncate select-all">
                    {unauthorizedDomainHost}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyDomain}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/50 text-[10px] font-bold text-amber-100 shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedDomain ? c.copiedDomain : c.copyDomain}</span>
                  </button>
                </div>
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-300/60 text-[11px] font-bold text-cyan-100 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{c.openFirebaseAuth}</span>
                </a>
              </div>
            )}
            {showOpenTabHint && typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-300/60 text-[11px] font-bold text-cyan-100 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{c.openNewTab}</span>
              </a>
            )}
          </div>
        )}

        <div className="space-y-3">
          {/* Google Sign-In Option */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleClick}
            className="aaa-btn-forged aaa-card-interactive w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-cyan-400/75 bg-gradient-to-r from-[#0e344e]/95 via-[#0f2442]/95 to-[#0b1428] hover:border-cyan-300 text-left cursor-pointer disabled:opacity-60 shadow-[0_0_24px_rgba(34,211,238,0.22)]"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0 shadow">
                <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.31 0 3.26 2.69 1.29 6.61l3.67 2.85C5.83 6.89 8.67 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M4.96 14.54A7.01 7.01 0 0 1 4.6 12c0-.88.15-1.73.36-2.54L1.29 6.61A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.67-2.85z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.94-2.92l-3.71-2.88c-1.08.72-2.45 1.16-4.23 1.16-3.33 0-6.17-1.89-7.04-4.46L1.29 17.39C3.26 21.31 7.31 24 12 24z"
                  />
                </svg>
              </span>
              <div>
                <div className="text-sm font-bold text-white">
                  {busy ? c.connecting : c.googleBtn}
                </div>
                <div className="text-[11px] text-cyan-200/85">
                  {c.googleSub}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-cyan-300 shrink-0">{c.enterArrow}</span>
          </button>

          {/* Guest Mode Option */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGuestClick}
            className="aaa-btn-forged aaa-card-interactive w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-white/15 bg-gradient-to-r from-[#111a34]/95 to-[#0b1124]/95 hover:border-amber-400/65 text-left cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-slate-800/90 border border-slate-600 flex items-center justify-center shrink-0 text-amber-300">
                <UserX className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-bold text-slate-100">
                  {c.guestBtn}
                </div>
                <div className="text-[11px] text-slate-400">
                  {c.guestBtnSub}
                </div>
              </div>
            </div>
            <span className="text-xs font-semibold text-amber-300 shrink-0">Guest →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
