import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Crown,
  Flame,
  Hammer,
  Lock,
  Search,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { audio } from '../game/audio';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_DIFFICULTY_META,
  type AchievementCategory,
  type AchievementDifficulty,
  type AchievementEvalState,
} from '../game/achievements';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { SANCTUARY_DECORATIONS } from '../game/sanctuary';
import { getSwordById, RARITY_META } from '../game/swords';
import { SpinningDiamondIcon, SwordArt } from './SwordArt';

interface AchievementsModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  isOwner?: boolean;
  evalState: AchievementEvalState;
  claimedIds: string[];
  onClaimAchievement: (achievementId: string) => void;
  onClose: () => void;
}

const DIFFICULTY_FILTERS: Array<'all' | AchievementDifficulty> = [
  'all',
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
  'immortal',
  'impossible',
];

const CATEGORY_FILTERS: Array<{
  id: 'all' | AchievementCategory;
  labelUz: string;
  labelEn: string;
  labelRu: string;
  labelTr: string;
}> = [
  { id: 'all', labelUz: 'Barchasi', labelEn: 'All Categories', labelRu: 'Все', labelTr: 'Tümü' },
  { id: 'combat', labelUz: 'Jang', labelEn: 'Combat', labelRu: 'Бой', labelTr: 'Savaş' },
  { id: 'worlds', labelUz: 'Dunyolar', labelEn: 'Realms', labelRu: 'Миры', labelTr: 'Dünyalar' },
  { id: 'arsenal', labelUz: 'Qurollar', labelEn: 'Arsenal', labelRu: 'Арсенал', labelTr: 'Cephanelik' },
  { id: 'sanctuary', labelUz: 'Baza', labelEn: 'Sanctuary', labelRu: 'База', labelTr: 'Sığınak' },
  { id: 'secret', labelUz: 'Sirli', labelEn: 'Secrets', labelRu: 'Тайны', labelTr: 'Gizli' },
];

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  lang,
  t,
  isOwner = false,
  evalState,
  claimedIds,
  onClaimAchievement,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | AchievementDifficulty>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AchievementCategory>('all');
  const [searchText, setSearchText] = useState('');

  const isUz = lang === 'uz';
  const isRu = lang === 'ru';
  const isTr = lang === 'tr';

  const pickLoc = (uz: string, en: string, ru: string, tr: string) =>
    isUz ? uz : isRu ? ru : isTr ? tr : en;

  const evaluated = useMemo(() => {
    return ACHIEVEMENTS.map((ach) => {
      const baseProg = ach.getProgress(evalState);
      const prog = isOwner
        ? { current: baseProg.target, target: baseProg.target, completed: true }
        : baseProg;
      const claimed = isOwner || claimedIds.includes(ach.id);
      return {
        ach,
        prog,
        claimed,
        claimable: !isOwner && prog.completed && !claimed,
      };
    });
  }, [evalState, claimedIds, isOwner]);

  const completedCount = evaluated.filter((e) => e.prog.completed).length;
  const claimedCount = isOwner ? ACHIEVEMENTS.length : claimedIds.length;
  const claimableList = evaluated.filter((e) => e.claimable);
  const claimableCount = claimableList.length;

  const filteredList = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const base = evaluated.filter((e) => {
      if (filter !== 'all' && e.ach.difficulty !== filter) return false;
      if (categoryFilter !== 'all' && e.ach.category !== categoryFilter) return false;
      if (!q) return true;
      const localizedName = pickLoc(e.ach.nameUz, e.ach.nameEn, e.ach.nameRu, e.ach.nameTr).toLowerCase();
      const localizedDesc = pickLoc(e.ach.descUz, e.ach.descEn, e.ach.descRu, e.ach.descTr).toLowerCase();
      return (
        localizedName.includes(q) ||
        localizedDesc.includes(q) ||
        e.ach.difficulty.includes(q) ||
        e.ach.category.includes(q)
      );
    });
    return [...base].sort((a, b) => {
      if (a.claimable !== b.claimable) return a.claimable ? -1 : 1;
      if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
      return (
        ACHIEVEMENT_DIFFICULTY_META[a.ach.difficulty].order -
        ACHIEVEMENT_DIFFICULTY_META[b.ach.difficulty].order
      );
    });
  }, [evaluated, filter, categoryFilter, searchText, lang]);

  const demonEntrySword = getSwordById('demon_amethyst_fiend');

  const categoryIcon = (cat: AchievementCategory) => {
    switch (cat) {
      case 'combat':
        return <Swords className="w-3 h-3" />;
      case 'worlds':
        return <Compass className="w-3 h-3" />;
      case 'arsenal':
        return <Crown className="w-3 h-3" />;
      case 'sanctuary':
        return <Hammer className="w-3 h-3" />;
      case 'secret':
        return <Sparkles className="w-3 h-3" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t.achievementsTitle}
    >
      <div className="relative w-full max-w-6xl max-h-[94vh] overflow-y-auto aether-scroll rounded-2xl border border-amber-400/40 aaa-glass-panel p-4 sm:p-6 space-y-4 animate-modal-reveal">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/75 to-transparent"
        />
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500/25 via-rose-500/20 to-purple-500/20 border border-amber-300/65 flex items-center justify-center shadow-[0_0_24px_rgba(251,191,36,0.3)]">
              <Trophy className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-wider uppercase bg-gradient-to-r from-amber-100 via-yellow-300 to-rose-300 bg-clip-text text-transparent">
                  {t.achievementsTitle}
                </h2>
                <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/50 text-[10px] font-extrabold text-amber-200 tabular-nums">
                  {completedCount}/{ACHIEVEMENTS.length}
                </span>
                <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/45 text-[10px] font-bold text-purple-200 tabular-nums">
                  {claimedCount} {t.claimedLabel}
                </span>
                {claimableCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-extrabold tabular-nums shadow-[0_0_12px_rgba(52,211,153,0.65)]">
                    {claimableCount} {t.readyToClaimTag}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">{t.achievementsSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {claimableCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('achievementUnlock');
                  for (const item of claimableList) {
                    onClaimAchievement(item.ach.id);
                  }
                }}
                className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-[0_0_18px_rgba(52,211,153,0.45)]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pickLoc(
                    `Hammasini olish (${claimableCount})`,
                    `Claim All (${claimableCount})`,
                    `Забрать все (${claimableCount})`,
                    `Tümünü Al (${claimableCount})`
                  )}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                audio.playSfx('uiClose');
                onClose();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:border-amber-300/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{t.close}</span>
            </button>
          </div>
        </div>

        {/* Apex Impossible Showcase Banner */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-red-500/75 bg-gradient-to-r from-red-950/90 via-[#1f0611]/95 to-slate-950/95 p-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_0_32px_rgba(239,68,68,0.28)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl border border-red-400/80 bg-black/50 flex items-center justify-center shrink-0">
              {demonEntrySword ? (
                <SwordArt sword={demonEntrySword} size={44} animate />
              ) : (
                <Flame className="w-7 h-7 text-red-400" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-red-300">
                <Crown className="w-3.5 h-3.5 text-red-400" />
                <span>IMPOSSIBLE APEX REWARDS · {evaluated.filter((e) => e.ach.difficulty === 'impossible').length} CHALLENGES</span>
              </div>
              <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                {t.impossibleBannerTitle}
              </h3>
              <p className="text-xs text-rose-200/90">
                {demonEntrySword?.name} (DEMON · +{demonEntrySword?.damageBonus} DMG) + 2,000 ◆ + Demonbane Sovereign Throne
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audio.playSfx('ui');
              setFilter('impossible');
              setCategoryFilter('all');
            }}
            className="aaa-btn-forged px-4 py-2 rounded-xl border border-red-400/70 bg-red-600/30 hover:bg-red-600/45 text-xs font-extrabold text-red-100 cursor-pointer shrink-0"
          >
            {t.viewImpossibleBtn}
          </button>
        </div>

        {/* Category + Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_FILTERS.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    audio.playSfx('uiHover');
                    setCategoryFilter(cat.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'border-amber-300/70 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                      : 'border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {cat.id !== 'all' && categoryIcon(cat.id)}
                  <span>{pickLoc(cat.labelUz, cat.labelEn, cat.labelRu, cat.labelTr)}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={pickLoc('Yutuq qidirish...', 'Search achievements...', 'Поиск достижений...', 'Başarım ara...')}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950/90 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-300/65"
            />
          </div>
        </div>

        {/* Difficulty Rank Filter Strip */}
        <div className="flex flex-wrap gap-1.5">
          {DIFFICULTY_FILTERS.map((f) => {
            const active = filter === f;
            const meta = f === 'all' ? null : ACHIEVEMENT_DIFFICULTY_META[f];
            const tierItems = f === 'all' ? evaluated : evaluated.filter((e) => e.ach.difficulty === f);
            const tierDone = tierItems.filter((e) => e.prog.completed).length;
            return (
              <button
                key={f}
                type="button"
                onClick={() => {
                  audio.playSfx('uiHover');
                  setFilter(f);
                }}
                className={`px-3 py-1.5 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'border-white/70 bg-white/15 text-white shadow-[0_0_14px_rgba(255,255,255,0.18)]'
                    : 'border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/30'
                }`}
                style={meta && active ? { borderColor: meta.color, color: meta.color } : undefined}
              >
                <span>{f === 'all' ? t.allDifficultiesLabel : meta?.label}</span>
                <span className="text-[10px] opacity-75 tabular-nums">
                  ({tierDone}/{tierItems.length})
                </span>
              </button>
            );
          })}
        </div>

        {/* Achievements Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredList.map(({ ach, prog, claimed, claimable }) => {
            const diffMeta = ACHIEVEMENT_DIFFICULTY_META[ach.difficulty];
            const rewardSword = ach.reward.swordId ? getSwordById(ach.reward.swordId) : null;
            const rewardDec = ach.reward.decorationId
              ? SANCTUARY_DECORATIONS.find((d) => d.id === ach.reward.decorationId)
              : null;
            const pct = Math.max(0, Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100)));

            return (
              <div
                key={ach.id}
                className={`relative rounded-xl border p-4 flex flex-col justify-between gap-3 bg-gradient-to-br ${diffMeta.badgeBg} ${
                  claimable
                    ? 'border-emerald-300 ring-1 ring-emerald-400/50 shadow-[0_0_26px_rgba(52,211,153,0.28)]'
                    : diffMeta.borderClass
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-extrabold tracking-widest border bg-black/40"
                        style={{ color: diffMeta.color, borderColor: `${diffMeta.color}77` }}
                      >
                        {diffMeta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-slate-300 uppercase">
                        {categoryIcon(ach.category)}
                        {ach.category}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold tabular-nums text-slate-300">
                      {prog.current.toLocaleString()} / {prog.target.toLocaleString()}
                    </span>
                  </div>

                  <h4 className="font-display font-bold text-base text-white">
                    {pickLoc(ach.nameUz, ach.nameEn, ach.nameRu, ach.nameTr)}
                  </h4>
                  <p className="text-xs text-slate-200/90 leading-relaxed">
                    {pickLoc(ach.descUz, ach.descEn, ach.descRu, ach.descTr)}
                  </p>

                  {/* Progress Bar */}
                  <div className="h-2 rounded-full bg-slate-950/90 border border-white/10 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: prog.completed ? '#34d399' : diffMeta.color,
                      }}
                    />
                  </div>
                </div>

                {/* Reward Preview Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-cyan-400/35 text-xs font-extrabold text-cyan-200 tabular-nums">
                      <SpinningDiamondIcon size={13} />
                      +{ach.reward.diamonds.toLocaleString()}
                    </span>

                    {rewardSword && (
                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-950/85 border text-[11px] font-bold"
                        style={{
                          borderColor: `${RARITY_META[rewardSword.rarity].color}88`,
                          color: RARITY_META[rewardSword.rarity].color,
                        }}
                      >
                        <SwordArt sword={rewardSword} size={18} />
                        {rewardSword.name}
                      </span>
                    )}

                    {rewardDec && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/85 border text-[11px] font-bold"
                        style={{ borderColor: `${rewardDec.rarityColor}77`, color: rewardDec.rarityColor }}
                      >
                        <Sparkles className="w-3 h-3" />
                        {isUz ? rewardDec.nameUz : rewardDec.nameEn}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/15 text-[10px] font-bold text-amber-200">
                      <Crown className="w-3 h-3 text-amber-300" />
                      {pickLoc(
                        ach.reward.titleUz,
                        ach.reward.titleEn,
                        ach.reward.titleRu,
                        ach.reward.titleTr
                      )}
                    </span>
                  </div>

                  {claimed ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-400/50 text-xs font-extrabold text-emerald-300 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      {t.claimedLabel}
                    </span>
                  ) : claimable ? (
                    <button
                      type="button"
                      onClick={() => onClaimAchievement(ach.id)}
                      className="aaa-btn-forged px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer shadow-[0_0_18px_rgba(52,211,153,0.55)] shrink-0"
                    >
                      {t.claimRewardBtn}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-950/70 border border-white/10 text-xs font-semibold text-slate-400 shrink-0">
                      <Lock className="w-3 h-3" />
                      {t.inProgressLabel}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
