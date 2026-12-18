import { Check, Crown, Gift, Sparkles, Trash2, X } from 'lucide-react';
import type { OwnerGiftRecord } from '../firebase';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { RARITY_META, SWORD_BY_ID } from '../game/swords';
import { SpinningDiamondIcon, SwordArt } from './SwordArt';

interface OwnerGiftsModalProps {
  lang?: LanguageCode;
  t?: TranslationBundle;
  pendingGifts: OwnerGiftRecord[];
  busyGiftId: string | null;
  errorText?: string | null;
  onAcceptGift: (gift: OwnerGiftRecord) => Promise<void>;
  onDeclineGift: (gift: OwnerGiftRecord) => Promise<void>;
  onClose: () => void;
}

const COPY: Record<'en' | 'uz' | 'ru' | 'tr', {
  subtitle: string;
  emptyTitle: string;
  emptyDesc: string;
  fromOwner: string;
  decline: string;
  accept: string;
}> = {
  en: {
    subtitle: 'Accept or decline gifts sent to you by the Owner',
    emptyTitle: 'No new gifts yet',
    emptyDesc: 'Whenever the Owner sends Diamonds or Swords to your Google account, they will appear here immediately.',
    fromOwner: 'A gift from the Owner!',
    decline: 'Decline',
    accept: 'Accept',
  },
  uz: {
    subtitle: "Owner sizga yuborgan sovg'alarni qabul qiling yoki rad eting",
    emptyTitle: "Hozircha yangi sovg'alar yo'q",
    emptyDesc: "Owner sizning Google akkauntingizga Diamond yoki Qilich yuborganda, bu yerda darhol ko'rinadi.",
    fromOwner: "Sizga Ownerdan sovg'a!",
    decline: 'Rad etish',
    accept: 'Qabul qilish',
  },
  ru: {
    subtitle: 'Примите или отклоните подарки, отправленные вам Владельцем',
    emptyTitle: 'Пока нет новых подарков',
    emptyDesc: 'Когда Владелец отправит алмазы или мечи на ваш Google-аккаунт, они сразу появятся здесь.',
    fromOwner: 'Подарок от Владельца!',
    decline: 'Отклонить',
    accept: 'Принять',
  },
  tr: {
    subtitle: 'Sahip tarafından size gönderilen hediyeleri kabul edin veya reddedin',
    emptyTitle: 'Henüz yeni hediye yok',
    emptyDesc: 'Sahip Google hesabınıza Elmas veya Kılıç gönderdiğinde burada hemen görünür.',
    fromOwner: 'Sahipten size hediye!',
    decline: 'Reddet',
    accept: 'Kabul Et',
  },
};

export function OwnerGiftsModal({
  lang = 'en',
  t,
  pendingGifts,
  busyGiftId,
  errorText,
  onAcceptGift,
  onDeclineGift,
  onClose,
}: OwnerGiftsModalProps) {
  const c = COPY[lang as keyof typeof COPY] ?? COPY.en;
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="relative aaa-glass-panel border border-amber-400/50 rounded-2xl max-w-3xl w-full p-4 sm:p-6 space-y-4 animate-modal-reveal overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/80 to-transparent"
        />
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/25 to-amber-900/45 border border-amber-300/65 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.28)]">
              <Gift className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 tracking-wider uppercase">
                {t?.ownerGifts ?? 'Owner Gifts'}
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5">
                {c.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audio.playSfx('uiClose');
              onClose();
            }}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-amber-400/60 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t?.close ?? 'Close'}</span>
          </button>
        </div>

        {errorText && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/70 bg-rose-950/85 px-3.5 py-2.5 text-xs font-semibold text-rose-100"
          >
            {errorText}
          </div>
        )}

        {/* Gift Queue */}
        {pendingGifts.length === 0 ? (
          <div className="rounded-xl bg-slate-950/75 border border-slate-800 py-14 px-6 text-center space-y-2.5">
            <div className="mx-auto w-12 h-12 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-400">
              <Gift className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-200">
              {c.emptyTitle}
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {c.emptyDesc}
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[65vh] overflow-y-auto aether-scroll pr-1">
            {pendingGifts.map((gift) => {
              const isBusy = busyGiftId === gift.giftId;
              const dateLabel = new Date(gift.createdAtMs).toLocaleString();

              return (
                <div
                  key={gift.giftId}
                  className="relative overflow-hidden rounded-xl border border-amber-400/55 bg-gradient-to-br from-[#1b1736]/95 via-[#0f162d]/95 to-[#080d1d] p-4 space-y-3 shadow-[0_0_26px_rgba(251,191,36,0.16)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="text-xs font-extrabold tracking-wide text-amber-200 uppercase">
                        {c.fromOwner}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {dateLabel}
                    </span>
                  </div>

                  {gift.message && (
                    <p className="text-xs text-cyan-100/90 italic bg-slate-950/60 border border-white/10 rounded-lg px-3 py-2">
                      &ldquo;{gift.message}&rdquo;
                    </p>
                  )}

                  {/* Rewards Preview */}
                  <div className="flex flex-wrap items-center gap-3">
                    {gift.diamondsAmount > 0 && (
                      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/90 border border-cyan-400/50 shadow-[0_0_16px_rgba(56,189,248,0.2)]">
                        <SpinningDiamondIcon size={20} />
                        <div>
                          <div className="text-sm font-extrabold text-cyan-100 tabular-nums">
                            +{gift.diamondsAmount}
                          </div>
                          <div className="text-[9px] uppercase tracking-wider text-cyan-300/80">
                            {t?.diamonds ?? 'Diamonds'}
                          </div>
                        </div>
                      </div>
                    )}

                    {gift.swordIds.map((sid) => {
                      const sw = SWORD_BY_ID[sid];
                      if (!sw) return null;
                      const meta = RARITY_META[sw.rarity];
                      return (
                        <div
                          key={sid}
                          className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl border ${meta.borderClass} bg-gradient-to-r ${meta.badgeBg}`}
                        >
                          <SwordArt sword={sw} size={42} animate />
                          <div>
                            <div
                              className="text-[9px] font-extrabold tracking-widest uppercase"
                              style={{ color: meta.color }}
                            >
                              {meta.label}
                            </div>
                            <div className="text-xs font-bold text-white">{sw.name}</div>
                            <div className="text-[10px] text-amber-300 tabular-nums">
                              +{sw.damageBonus} DMG
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Accept / Decline Controls */}
                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onDeclineGift(gift)}
                      className="aaa-btn-forged inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-500/60 bg-rose-950/85 hover:bg-rose-900 text-rose-100 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{c.decline}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onAcceptGift(gift)}
                      className="aaa-btn-forged inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-emerald-400 via-cyan-300 to-amber-300 hover:brightness-105 text-slate-950 text-xs font-extrabold shadow-[0_6px_22px_rgba(52,211,153,0.4)] cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Sparkles className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      )}
                      <span>{c.accept}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
