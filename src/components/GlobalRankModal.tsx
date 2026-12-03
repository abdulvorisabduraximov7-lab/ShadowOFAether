import React, { useEffect, useMemo, useState } from 'react';
import { Crown, RefreshCw, Search, Shield, Trophy, X } from 'lucide-react';
import { fetchLeaderboard, formatPlayerId, type LeaderboardEntry } from '../firebase';
import { audio } from '../game/audio';
import { getAvailableTitles } from '../game/achievements';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { getRaceDef, type PlayerRaceId } from '../game/races';
import { PLAYER_RANKS, type PlayerRankId } from '../game/ranks';
import { RaceCrownEmblem } from './RaceCrest';
import { RankCrest } from './RankCrest';

interface GlobalRankModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  currentUid: string | null;
  currentPlayerNumericId?: number;
  currentNickname: string;
  currentRankId: PlayerRankId;
  currentRankScore: number;
  currentTitle: string;
  currentRace?: PlayerRaceId | null;
  isGoogleUser: boolean;
  onClose: () => void;
}

export const GlobalRankModal: React.FC<GlobalRankModalProps> = ({
  lang,
  t,
  currentUid,
  currentPlayerNumericId,
  currentNickname,
  currentRankId,
  currentRankScore,
  currentRace,
  isGoogleUser,
  onClose,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const isUz = lang === 'uz';
  const isRu = lang === 'ru';
  const isTr = lang === 'tr';

  const loadRows = async () => {
    setLoading(true);
    try {
      const list = await fetchLeaderboard(180);
      setEntries(list);
    } catch (err) {
      console.error('Leaderboard load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRows();
  }, []);

  const rankedEntries = useMemo(() => {
    return entries.map((entry, index) => ({
      ...entry,
      placement: index + 1,
    }));
  }, [entries]);

  const top10 = useMemo(() => rankedEntries.slice(0, 10), [rankedEntries]);
  const top3 = useMemo(() => top10.slice(0, 3), [top10]);
  const rank4to10 = useMemo(() => top10.slice(3, 10), [top10]);

  const searchedResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digitsOnly = q.replace(/\s+/g, '');
    if (!q) return [];
    return rankedEntries.filter((e) => {
      if (e.nickname.toLowerCase().includes(q)) return true;
      const formatted = formatPlayerId(e.isOwnerBadge ? 1 : e.playerNumericId);
      const compact = formatted.replace(/\s+/g, '');
      return (
        formatted.toLowerCase().includes(q) ||
        (digitsOnly.length > 0 && compact.includes(digitsOnly)) ||
        (typeof e.playerNumericId === 'number' && String(e.playerNumericId) === digitsOnly)
      );
    });
  }, [rankedEntries, searchQuery]);

  const selfStanding = useMemo(() => {
    if (!currentUid) return null;
    return rankedEntries.find((e) => e.uid === currentUid) ?? null;
  }, [currentUid, rankedEntries]);

  const resolveTitleLabel = (titleId: string): string => {
    if (!titleId) return '';
    const all = getAvailableTitles([titleId], titleId === 'owner_creator');
    const found = all.find((x) => x.id === titleId);
    if (!found) return titleId;
    return isUz ? found.labelUz : isRu ? found.labelRu : isTr ? found.labelTr : found.labelEn;
  };

  const getPlacementBadgeStyle = (place: number) => {
    if (place === 1) {
      return {
        border: 'border-amber-300',
        bg: 'from-amber-950/92 via-[#2a1a05]/96 to-slate-950/95',
        numColor: 'text-amber-300',
        glow: 'shadow-[0_0_38px_rgba(251,191,36,0.45)]',
      };
    }
    if (place === 2) {
      return {
        border: 'border-cyan-300/85',
        bg: 'from-slate-800/95 via-[#0f1c36]/95 to-slate-950/95',
        numColor: 'text-cyan-200',
        glow: 'shadow-[0_0_26px_rgba(103,232,249,0.32)]',
      };
    }
    if (place === 3) {
      return {
        border: 'border-orange-400/85',
        bg: 'from-orange-950/90 via-[#241108]/95 to-slate-950/95',
        numColor: 'text-orange-300',
        glow: 'shadow-[0_0_26px_rgba(251,146,60,0.32)]',
      };
    }
    return {
      border: 'border-white/15',
      bg: 'from-slate-900/90 to-slate-950/95',
      numColor: 'text-slate-200',
      glow: '',
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t.globalRankTitle}
    >
      <div className="relative w-full max-w-5xl max-h-[93vh] overflow-y-auto aether-scroll rounded-2xl border border-amber-300/45 aaa-glass-panel p-4 sm:p-6 space-y-5 animate-modal-reveal">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400/25 via-purple-500/20 to-cyan-500/20 border border-amber-300/65 flex items-center justify-center shadow-[0_0_24px_rgba(251,191,36,0.32)]">
              <Crown className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-wider uppercase bg-gradient-to-r from-amber-100 via-yellow-300 to-cyan-200 bg-clip-text text-transparent">
                {t.globalRankTitle}
              </h2>
              <p className="text-xs text-slate-300">{t.globalRankSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audio.playSfx('ui');
                void loadRows();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-slate-900/90 text-xs font-semibold text-cyan-200 hover:border-cyan-300 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t.refreshBtn}</span>
            </button>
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

        {/* Player Search Box (Nickname or Player ID) */}
        <div className="rounded-xl border border-purple-400/35 bg-slate-950/75 p-3.5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-purple-300 shrink-0" />
            <input
              type="text"
              maxLength={24}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`${t.searchPlayerPlaceholder} (ID / Nickname)`}
              className="flex-1 min-w-0 bg-slate-900/90 border border-white/12 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-purple-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {t.clearBtn}
              </button>
            )}
          </div>

          {searchQuery.trim() && (
            <div className="space-y-2">
              {searchedResults.length > 0 ? (
                searchedResults.map((row) => {
                  const rMeta = PLAYER_RANKS[row.rankId] ?? PLAYER_RANKS.starter;
                  const displayId = formatPlayerId(row.isOwnerBadge ? 1 : row.playerNumericId);
                  return (
                    <div
                      key={row.uid}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-400/50 bg-purple-950/35 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-display font-extrabold text-base text-amber-300 tabular-nums w-8">
                          #{row.placement}
                        </span>
                        <RankCrest rankId={row.rankId} size={42} animate />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-white truncate">
                              {row.nickname}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase"
                              style={{
                                color: rMeta.primaryColor,
                                backgroundColor: `${rMeta.secondaryColor}44`,
                              }}
                            >
                              {rMeta.name}
                            </span>
                            <span className="text-[10px] font-mono text-cyan-300/90 bg-slate-950/75 px-1.5 py-0.5 rounded border border-cyan-400/25">
                              {displayId}
                            </span>
                          </div>
                          {row.equippedTitle && (
                            <div className="text-[11px] text-amber-200/85 truncate">
                              {resolveTitleLabel(row.equippedTitle)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-sm font-extrabold text-white">
                          {row.rankScore.toLocaleString()} pts
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Sanctuary Lv {row.sanctuaryLevel} · {row.achievementsCount} Yutuq
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-400 text-center py-2">
                  {t.noPlayersFound}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Own Current Standing Banner (Google users) */}
        {isGoogleUser && (
          <div className="rounded-xl border border-cyan-300/45 bg-gradient-to-r from-cyan-950/55 via-slate-900/90 to-indigo-950/55 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <RankCrest rankId={currentRankId} size={42} animate />
              <div>
                <div className="text-[10px] uppercase tracking-wider font-extrabold text-cyan-300 flex items-center gap-2">
                  <span>{t.yourGlobalPosition}</span>
                  <span className="font-mono text-cyan-200/90">
                    ID: {formatPlayerId(currentRankId === 'owner' ? 1 : currentPlayerNumericId)}
                  </span>
                </div>
                <div className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>{currentNickname}</span>
                  <span style={{ color: PLAYER_RANKS[currentRankId].primaryColor }}>
                    [{PLAYER_RANKS[currentRankId].name}]
                  </span>
                  {currentRace && (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase border"
                      style={{
                        color: getRaceDef(currentRace, lang).palette.primary,
                        borderColor: getRaceDef(currentRace, lang).palette.borderHex,
                        backgroundColor: getRaceDef(currentRace, lang).palette.darkBg,
                      }}
                    >
                      <RaceCrownEmblem raceId={currentRace} className="w-4 h-2.5" />
                      {getRaceDef(currentRace, lang).name}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4 tabular-nums">
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase">{t.placementLabel}</div>
                <div className="font-display font-extrabold text-base text-amber-300">
                  {selfStanding ? `#${selfStanding.placement}` : '—'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase">{t.scoreLabel}</div>
                <div className="font-extrabold text-sm text-white">
                  {currentRankScore.toLocaleString()} pts
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Loading / Empty */}
        {loading && entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-300">{t.loadingLeaderboard}</div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">{t.emptyLeaderboard}</div>
        ) : (
          <div className="space-y-4">
            {/* TOP 3 EPIC PODIUM (#1, #2, #3) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-end pt-2">
              {top3.map((row) => {
                const st = getPlacementBadgeStyle(row.placement);
                const rMeta = PLAYER_RANKS[row.rankId] ?? PLAYER_RANKS.starter;
                const isSelf = currentUid === row.uid;
                const displayId = formatPlayerId(row.isOwnerBadge ? 1 : row.playerNumericId);
                return (
                  <div
                    key={row.uid}
                    className={`relative overflow-hidden rounded-2xl border-2 ${st.border} bg-gradient-to-b ${st.bg} ${st.glow} p-4 text-center flex flex-col items-center gap-2 ${
                      row.placement === 1 ? 'md:order-2 md:-translate-y-2' : row.placement === 2 ? 'md:order-1' : 'md:order-3'
                    } ${isSelf ? 'ring-2 ring-cyan-300' : ''}`}
                  >
                    {row.placement === 1 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full opacity-25 animate-gacha-rays"
                        style={{
                          background:
                            'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.45) 22deg, transparent 45deg, transparent 90deg, rgba(251,191,36,0.45) 112deg, transparent 135deg, transparent 180deg, rgba(251,191,36,0.45) 202deg, transparent 225deg, transparent 270deg, rgba(251,191,36,0.45) 292deg, transparent 315deg)',
                        }}
                      />
                    )}
                    <div className="relative flex items-center justify-between w-full gap-1">
                      <span className={`font-display font-extrabold text-xl tabular-nums ${st.numColor}`}>
                        #{row.placement}
                      </span>
                      <div className="flex items-center gap-1">
                        {row.race && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border"
                            style={{
                              color: getRaceDef(row.race, lang).palette.primary,
                              borderColor: `${getRaceDef(row.race, lang).palette.borderHex}99`,
                              backgroundColor: getRaceDef(row.race, lang).palette.darkBg,
                            }}
                          >
                            <RaceCrownEmblem raceId={row.race} className="w-3.5 h-2" />
                            {getRaceDef(row.race, lang).name}
                          </span>
                        )}
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border"
                          style={{
                            color: rMeta.primaryColor,
                            borderColor: `${rMeta.primaryColor}77`,
                            backgroundColor: `${rMeta.secondaryColor}44`,
                          }}
                        >
                          {rMeta.name}
                        </span>
                      </div>
                    </div>

                    <div className="relative my-0.5">
                      <RankCrest rankId={row.rankId} size={row.placement === 1 ? 84 : 68} animate />
                    </div>

                    <div className="relative space-y-0.5 max-w-full">
                      <div className="font-display font-extrabold text-base text-white truncate flex items-center justify-center gap-1.5">
                        {row.isOwnerBadge && <Crown className="w-4 h-4 text-amber-300 shrink-0" />}
                        <span className="truncate">{row.nickname}</span>
                      </div>
                      <div className="text-[10px] font-mono text-cyan-300/85 tabular-nums">
                        ID: {displayId}
                      </div>
                      {row.equippedTitle && (
                        <div className="text-[11px] font-semibold text-amber-200/85 truncate">
                          {resolveTitleLabel(row.equippedTitle)}
                        </div>
                      )}
                    </div>

                    <div className="relative w-full pt-2 border-t border-white/10 flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-300">
                        Lv {row.sanctuaryLevel} · {row.achievementsCount} <Trophy className="inline w-3 h-3 text-amber-300" />
                      </span>
                      <span className="font-extrabold text-amber-200">
                        {row.rankScore.toLocaleString()} pts
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* PLACES 4 TO 10 */}
            {rank4to10.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-200/90 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-300" />
                  TOP 4 — 10
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {rank4to10.map((row) => {
                    const rMeta = PLAYER_RANKS[row.rankId] ?? PLAYER_RANKS.starter;
                    const isSelf = currentUid === row.uid;
                    const displayId = formatPlayerId(row.isOwnerBadge ? 1 : row.playerNumericId);
                    return (
                      <div
                        key={row.uid}
                        className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-900/92 to-slate-950/92 transition-all ${
                          isSelf
                            ? 'border-cyan-300 ring-1 ring-cyan-400/50'
                            : 'border-white/12 hover:border-amber-300/45'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-display font-extrabold text-base text-amber-200 tabular-nums w-8 shrink-0">
                            #{row.placement}
                          </span>
                          <RankCrest rankId={row.rankId} size={44} animate />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-white truncate">
                                {row.nickname}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border"
                                style={{
                                  color: rMeta.primaryColor,
                                  borderColor: `${rMeta.primaryColor}66`,
                                  backgroundColor: `${rMeta.secondaryColor}40`,
                                }}
                              >
                                {rMeta.name}
                              </span>
                              {row.race && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase border"
                                  style={{
                                    color: getRaceDef(row.race, lang).palette.primary,
                                    borderColor: `${getRaceDef(row.race, lang).palette.borderHex}88`,
                                    backgroundColor: getRaceDef(row.race, lang).palette.darkBg,
                                  }}
                                >
                                  <RaceCrownEmblem raceId={row.race} className="w-4 h-2.5" />
                                  {getRaceDef(row.race, lang).name}
                                </span>
                              )}
                              <span className="text-[10px] font-mono text-cyan-300/80 bg-slate-950/80 px-1.5 py-0.5 rounded border border-cyan-400/20">
                                {displayId}
                              </span>
                            </div>
                            {row.equippedTitle && (
                              <div className="text-[11px] text-slate-300 truncate">
                                {resolveTitleLabel(row.equippedTitle)}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 tabular-nums">
                          <span className="text-[11px] text-slate-400 hidden sm:inline">
                            Sanctuary Lv {row.sanctuaryLevel} · {row.achievementsCount} Yutuq
                          </span>
                          <span className="font-extrabold text-sm text-amber-200">
                            {row.rankScore.toLocaleString()} pts
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ranks 11+ */}
            {rankedEntries.length > 10 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t.otherRankedPlayersLabel} ({rankedEntries.length - 10})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {rankedEntries.slice(10, 60).map((row) => {
                    const rMeta = PLAYER_RANKS[row.rankId] ?? PLAYER_RANKS.starter;
                    const displayId = formatPlayerId(row.isOwnerBadge ? 1 : row.playerNumericId);
                    return (
                      <div
                        key={row.uid}
                        className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 bg-slate-900/75 ${
                          currentUid === row.uid ? 'border-cyan-300' : 'border-white/8'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-bold text-slate-400 tabular-nums w-7">
                            #{row.placement}
                          </span>
                          <RankCrest rankId={row.rankId} size={32} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {row.nickname}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px]">
                              <span style={{ color: rMeta.primaryColor }}>{rMeta.name}</span>
                              <span className="text-slate-500 font-mono">{displayId}</span>
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-slate-200 tabular-nums shrink-0">
                          {row.rankScore.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
