import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Crown,
  Gift,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  formatPlayerId,
  listRegisteredUsersForOwner,
  sendOwnerGift,
  setPlayerOwnerRankGrant,
  type UserProgressData,
} from '../firebase';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import {
  RARITY_META,
  RARITY_ORDER,
  SWORDS,
  type SwordRarity,
} from '../game/swords';
import { SpinningDiamondIcon, SwordArt } from './SwordArt';

interface OwnerPanelModalProps {
  lang?: LanguageCode;
  t?: TranslationBundle;
  authUser: User;
  onClose: () => void;
}

const DIAMOND_PRESETS = [100, 500, 1000, 5000, 25000];

const COPY: Record<'en' | 'uz' | 'ru' | 'tr', {
  defaultMsg: string;
  errLoad: string;
  errSelect: string;
  okSent: string;
  errSend: string;
  verifiedOwner: string;
  subtitleSuffix: string;
  refresh: string;
  playersCount: string;
  clickToSelect: string;
  searchPlayers: string;
  loadingPlayers: string;
  noPlayers: string;
  noEmail: string;
  swordsWord: string;
  recipient: string;
  currentLabel: string;
  diamondAmt: string;
  giftSwords: string;
  selectedCount: string;
  clear: string;
  all: string;
  searchSword: string;
  giftMessage: string;
  giftPlaceholder: string;
  sending: string;
  sendTo: string;
  selectLeft: string;
  grantOwnerRank: string;
  revokeOwnerRank: string;
  ownerGrantedOk: string;
  ownerRevokedOk: string;
  ownerGrantErr: string;
  ownerRankBadge: string;
}> = {
  en: {
    defaultMsg: 'Special gift from the Owner!',
    errLoad: 'Failed to load registered players.',
    errSelect: 'Enter a diamond amount or select at least 1 sword!',
    okSent: 'Gift successfully sent to {name} ({email})!',
    errSend: 'Failed to send gift. Please try again.',
    verifiedOwner: 'Verified Owner',
    subtitleSuffix: 'Send Diamonds, Swords & Owner Rank to any player',
    refresh: 'Refresh',
    playersCount: 'Players',
    clickToSelect: 'Click to select',
    searchPlayers: 'Search by name or Gmail...',
    loadingPlayers: 'Loading players...',
    noPlayers: 'No matching players found.',
    noEmail: 'Email hidden',
    swordsWord: 'swords',
    recipient: 'Recipient Player',
    currentLabel: 'Current',
    diamondAmt: 'Diamond Amount',
    giftSwords: 'Gift Swords',
    selectedCount: '{n}/20 selected',
    clear: 'Clear',
    all: 'All',
    searchSword: 'Search sword by name...',
    giftMessage: 'Gift Message (optional)',
    giftPlaceholder: 'Congratulations message from Owner...',
    sending: 'Sending...',
    sendTo: 'Send Gift to {name}',
    selectLeft: 'Select a player from the left panel.',
    grantOwnerRank: 'Grant Owner Rank',
    revokeOwnerRank: 'Revoke Owner Rank',
    ownerGrantedOk: 'Owner Rank granted to {name}!',
    ownerRevokedOk: 'Owner Rank revoked from {name}.',
    ownerGrantErr: 'Failed to update Owner Rank.',
    ownerRankBadge: 'OWNER RANK',
  },
  uz: {
    defaultMsg: "Ownerdan maxsus sovg'a!",
    errLoad: "O'yinchilar ro'yxatini yuklashda xatolik yuz berdi.",
    errSelect: 'Kamida diamond miqdori yoki 1 ta qilich tanlang!',
    okSent: "{name} ({email}) akkauntiga sovg'a muvaffaqiyatli yuborildi!",
    errSend: "Sovg'a yuborishda xatolik yuz berdi. Qayta urinib ko'ring.",
    verifiedOwner: 'Tasdiqlangan Owner',
    subtitleSuffix: "Istalgan o'yinchiga Diamond, Qilich va Owner Rangini bering",
    refresh: 'Yangilash',
    playersCount: "O'yinchilar",
    clickToSelect: 'Tanlash uchun bosing',
    searchPlayers: "Ism yoki Gmail bo'yicha qidirish...",
    loadingPlayers: "O'yinchilar yuklanmoqda...",
    noPlayers: "Mos keluvchi o'yinchi topilmadi.",
    noEmail: "Email ko'rsatilmagan",
    swordsWord: 'qilich',
    recipient: "Qabul qiluvchi o'yinchi",
    currentLabel: 'Hozirgi',
    diamondAmt: 'Diamond miqdori',
    giftSwords: "Sovg'a Qilichlari",
    selectedCount: '{n}/20 tanlandi',
    clear: 'Tozalash',
    all: 'Hammasi',
    searchSword: "Qilich nomi bo'yicha qidirish...",
    giftMessage: "Sovg'a xabari (ixtiyoriy)",
    giftPlaceholder: 'Ownerdan tabrik xabari...',
    sending: 'Yuborilmoqda...',
    sendTo: "{name}ga Sovg'a Yuborish",
    selectLeft: "Chap tarafdan o'yinchi tanlang.",
    grantOwnerRank: 'Owner Rangini Berish',
    revokeOwnerRank: 'Owner Rangini Olib Tashlash',
    ownerGrantedOk: '{name}ga Owner Rangi berildi!',
    ownerRevokedOk: '{name}dan Owner Rangi olib tashlandi.',
    ownerGrantErr: 'Owner Rangini yangilashda xatolik.',
    ownerRankBadge: 'OWNER RANG',
  },
  ru: {
    defaultMsg: 'Особый подарок от Владельца!',
    errLoad: 'Не удалось загрузить список игроков.',
    errSelect: 'Укажите количество алмазов или выберите хотя бы 1 меч!',
    okSent: 'Подарок успешно отправлен игроку {name} ({email})!',
    errSend: 'Не удалось отправить подарок. Попробуйте снова.',
    verifiedOwner: 'Подтверждённый Владелец',
    subtitleSuffix: 'Выдавайте алмазы, мечи и ранг Owner любому игроку',
    refresh: 'Обновить',
    playersCount: 'Игроки',
    clickToSelect: 'Нажмите для выбора',
    searchPlayers: 'Поиск по имени или Gmail...',
    loadingPlayers: 'Загрузка игроков...',
    noPlayers: 'Подходящие игроки не найдены.',
    noEmail: 'Email скрыт',
    swordsWord: 'меч.',
    recipient: 'Получатель',
    currentLabel: 'Сейчас',
    diamondAmt: 'Количество алмазов',
    giftSwords: 'Подарочные мечи',
    selectedCount: 'выбрано {n}/20',
    clear: 'Очистить',
    all: 'Все',
    searchSword: 'Поиск меча по названию...',
    giftMessage: 'Сообщение (необязательно)',
    giftPlaceholder: 'Поздравление от Владельца...',
    sending: 'Отправка...',
    sendTo: 'Отправить подарок {name}',
    selectLeft: 'Выберите игрока слева.',
    grantOwnerRank: 'Выдать ранг Owner',
    revokeOwnerRank: 'Забрать ранг Owner',
    ownerGrantedOk: 'Ранг Owner выдан игроку {name}!',
    ownerRevokedOk: 'Ранг Owner снят у {name}.',
    ownerGrantErr: 'Не удалось обновить ранг Owner.',
    ownerRankBadge: 'OWNER РАНГ',
  },
  tr: {
    defaultMsg: 'Sahipten özel hediye!',
    errLoad: 'Oyuncu listesi yüklenemedi.',
    errSelect: 'En az elmas miktarı veya 1 kılıç seçin!',
    okSent: 'Hediye {name} ({email}) hesabına gönderildi!',
    errSend: 'Hediye gönderilirken hata oluştu. Tekrar deneyin.',
    verifiedOwner: 'Onaylı Sahip',
    subtitleSuffix: 'İstediğiniz oyuncuya Elmas, Kılıç ve Owner Rütbesi verin',
    refresh: 'Yenile',
    playersCount: 'Oyuncular',
    clickToSelect: 'Seçmek için dokunun',
    searchPlayers: 'İsim veya Gmail ile ara...',
    loadingPlayers: 'Oyuncular yükleniyor...',
    noPlayers: 'Eşleşen oyuncu bulunamadı.',
    noEmail: 'E-posta yok',
    swordsWord: 'kılıç',
    recipient: 'Alıcı Oyuncu',
    currentLabel: 'Mevcut',
    diamondAmt: 'Elmas Miktarı',
    giftSwords: 'Hediye Kılıçlar',
    selectedCount: '{n}/20 seçildi',
    clear: 'Temizle',
    all: 'Tümü',
    searchSword: 'Kılıç adına göre ara...',
    giftMessage: 'Hediye Mesajı (isteğe bağlı)',
    giftPlaceholder: 'Sahipten tebrik mesajı...',
    sending: 'Gönderiliyor...',
    sendTo: '{name} Oyuncusuna Gönder',
    selectLeft: 'Sol panelden bir oyuncu seçin.',
    grantOwnerRank: 'Owner Rütbesi Ver',
    revokeOwnerRank: 'Owner Rütbesini Al',
    ownerGrantedOk: '{name} oyuncusuna Owner Rütbesi verildi!',
    ownerRevokedOk: '{name} oyuncusundan Owner Rütbesi alındı.',
    ownerGrantErr: 'Owner Rütbesi güncellenemedi.',
    ownerRankBadge: 'OWNER RÜTBE',
  },
};

export function OwnerPanelModal({ lang = 'en', t, authUser, onClose }: OwnerPanelModalProps) {
  const c = COPY[lang as keyof typeof COPY] ?? COPY.en;
  const [players, setPlayers] = useState<UserProgressData[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(true);
  const [playerQuery, setPlayerQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string>('');

  const [diamondsInput, setDiamondsInput] = useState<string>('500');
  const [selectedSwordIds, setSelectedSwordIds] = useState<string[]>([]);
  const [swordFilter, setSwordFilter] = useState<'all' | SwordRarity>('all');
  const [swordQuery, setSwordQuery] = useState('');
  const [messageInput, setMessageInput] = useState(c.defaultMsg);

  const [sending, setSending] = useState(false);
  const [updatingRank, setUpdatingRank] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const loadPlayers = async () => {
    setLoadingPlayers(true);
    try {
      const list = await listRegisteredUsersForOwner();
      setPlayers(list);
      setSelectedUid((prev) => {
        if (prev && list.some((u) => u.uid === prev)) return prev;
        const firstNonSelf = list.find((u) => u.uid !== authUser.uid);
        return (firstNonSelf ?? list[0])?.uid ?? '';
      });
    } catch {
      setStatusBanner({
        kind: 'err',
        text: c.errLoad,
      });
    } finally {
      setLoadingPlayers(false);
    }
  };

  useEffect(() => {
    void loadPlayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    const digitsOnly = q.replace(/\s+/g, '');
    if (!q) return players;
    return players.filter((p) => {
      if (
        p.displayName.toLowerCase().includes(q) ||
        p.nickname.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
      ) {
        return true;
      }
      const idFormatted = formatPlayerId(p.playerNumericId);
      const compact = idFormatted.replace(/\s+/g, '');
      return (
        idFormatted.includes(q) ||
        (digitsOnly.length > 0 && compact.includes(digitsOnly)) ||
        (typeof p.playerNumericId === 'number' && String(p.playerNumericId) === digitsOnly)
      );
    });
  }, [players, playerQuery]);

  const selectedPlayer = useMemo(
    () => players.find((p) => p.uid === selectedUid) ?? null,
    [players, selectedUid]
  );

  const filteredSwords = useMemo(() => {
    const q = swordQuery.trim().toLowerCase();
    return SWORDS.filter((s) => {
      if (swordFilter !== 'all' && s.rarity !== swordFilter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [swordFilter, swordQuery]);

  const toggleSword = (id: string) => {
    audio.playSfx('ui');
    setSelectedSwordIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 20) return prev;
      return [...prev, id];
    });
  };

  const handleSendGift = async () => {
    if (!selectedPlayer || sending) return;
    const diamondAmount = Math.max(
      0,
      Math.min(9999999, Math.floor(Number(diamondsInput) || 0))
    );
    if (diamondAmount <= 0 && selectedSwordIds.length === 0) {
      audio.playSfx('uiClose');
      setStatusBanner({
        kind: 'err',
        text: c.errSelect,
      });
      return;
    }

    setSending(true);
    setStatusBanner(null);
    try {
      await sendOwnerGift(
        authUser,
        selectedPlayer,
        diamondAmount,
        selectedSwordIds,
        messageInput || c.defaultMsg
      );
      audio.playOwnerGiftFanfare();
      setStatusBanner({
        kind: 'ok',
        text: c.okSent
          .replace('{name}', selectedPlayer.displayName)
          .replace('{email}', selectedPlayer.email || 'Google'),
      });
      setSelectedSwordIds([]);
    } catch {
      audio.playSfx('uiClose');
      setStatusBanner({
        kind: 'err',
        text: c.errSend,
      });
    } finally {
      setSending(false);
    }
  };

  const handleToggleOwnerRank = async () => {
    if (!selectedPlayer || updatingRank || selectedPlayer.uid === authUser.uid) return;
    const nextGranted = !Boolean(selectedPlayer.grantedOwnerRank);
    setUpdatingRank(true);
    setStatusBanner(null);
    try {
      await setPlayerOwnerRankGrant(authUser, selectedPlayer, nextGranted);
      setPlayers((prev) =>
        prev.map((p) =>
          p.uid === selectedPlayer.uid
            ? {
                ...p,
                grantedOwnerRank: nextGranted,
                highestRankId: nextGranted ? 'owner' : 'demon',
              }
            : p
        )
      );
      audio.playSfx(nextGranted ? 'rankUp' : 'ui');
      setStatusBanner({
        kind: 'ok',
        text: (nextGranted ? c.ownerGrantedOk : c.ownerRevokedOk).replace(
          '{name}',
          selectedPlayer.displayName
        ),
      });
    } catch {
      audio.playSfx('uiClose');
      setStatusBanner({
        kind: 'err',
        text: c.ownerGrantErr,
      });
    } finally {
      setUpdatingRank(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="my-auto relative aaa-glass-panel border border-amber-400/55 rounded-2xl max-w-6xl w-full p-4 sm:p-6 space-y-4 animate-modal-reveal overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/80 to-transparent"
        />
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/25 to-amber-900/45 border border-amber-300/70 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.3)]">
              <Crown className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 tracking-wider uppercase">
                {t?.ownerPanel ?? 'Owner Control Panel'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {c.verifiedOwner}: <strong className="text-amber-200">{authUser.email}</strong> · {c.subtitleSuffix}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingPlayers}
              onClick={() => {
                audio.playSfx('ui');
                void loadPlayers();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-400/45 bg-slate-900/90 text-xs font-semibold text-cyan-200 hover:border-cyan-300 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPlayers ? 'animate-spin' : ''}`} />
              <span>{c.refresh}</span>
            </button>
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
        </div>

        {statusBanner && (
          <div
            role="status"
            className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
              statusBanner.kind === 'ok'
                ? 'bg-emerald-950/85 border-emerald-400/70 text-emerald-100'
                : 'bg-rose-950/85 border-rose-400/75 text-rose-100'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{statusBanner.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left Column: Registered Players */}
          <div className="lg:col-span-5 flex flex-col gap-2.5 rounded-xl bg-slate-950/75 border border-slate-800/85 p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Users className="w-4 h-4 text-amber-300" />
                <span>{c.playersCount} ({players.length})</span>
              </span>
              <span className="text-[10px] text-slate-400">{c.clickToSelect}</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                placeholder={c.searchPlayers}
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5 max-h-[50vh] overflow-y-auto aether-scroll pr-1">
              {loadingPlayers ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {c.loadingPlayers}
                </div>
              ) : filteredPlayers.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {c.noPlayers}
                </div>
              ) : (
                filteredPlayers.map((pl) => {
                  const active = pl.uid === selectedUid;
                  return (
                    <button
                      key={pl.uid}
                      type="button"
                      onClick={() => {
                        audio.playSfx('ui');
                        setSelectedUid(pl.uid);
                      }}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'border-amber-400/85 bg-gradient-to-r from-amber-500/20 via-amber-900/20 to-slate-900 ring-1 ring-amber-300/40'
                          : 'border-slate-800 bg-slate-900/65 hover:border-slate-600'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <span>{pl.displayName}</span>
                          {pl.uid === authUser.uid ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-200">
                              OWNER
                            </span>
                          ) : pl.grantedOwnerRank ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-300/55 text-amber-200">
                              {c.ownerRankBadge}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[10px] text-cyan-200/80 truncate flex items-center gap-1.5">
                          <span className="font-mono text-amber-200/90">
                            {formatPlayerId(pl.playerNumericId)}
                          </span>
                          <span>·</span>
                          <span className="truncate">{pl.email || c.noEmail}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-[10px] tabular-nums space-y-0.5">
                        <div className="text-cyan-300 font-bold">{pl.diamonds} ◆</div>
                        <div className="text-slate-400">{pl.ownedSwords.length} {c.swordsWord}</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Gift Builder */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-3 rounded-xl bg-slate-950/75 border border-amber-400/30 p-3.5">
            {selectedPlayer ? (
              <>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div>
                      <div className="text-[10px] font-extrabold tracking-widest uppercase text-amber-300 flex items-center gap-2">
                        <span>{c.recipient}</span>
                        <span className="font-mono text-cyan-300">
                          ID: {formatPlayerId(selectedPlayer.playerNumericId)}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white">
                        {selectedPlayer.displayName}{' '}
                        <span className="text-xs font-normal text-cyan-300">
                          ({selectedPlayer.email || selectedPlayer.uid.slice(0, 8)})
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedPlayer.uid !== authUser.uid && (
                        <button
                          type="button"
                          disabled={updatingRank}
                          onClick={() => void handleToggleOwnerRank()}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[11px] font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
                            selectedPlayer.grantedOwnerRank
                              ? 'border-rose-400/60 bg-rose-950/70 text-rose-200 hover:bg-rose-900/75'
                              : 'border-amber-300/75 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                          }`}
                        >
                          <Crown className="w-3.5 h-3.5" />
                          <span>
                            {updatingRank
                              ? '...'
                              : selectedPlayer.grantedOwnerRank
                              ? c.revokeOwnerRank
                              : c.grantOwnerRank}
                          </span>
                        </button>
                      )}
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs tabular-nums text-cyan-100">
                        <SpinningDiamondIcon size={14} />
                        <span>{c.currentLabel}: {selectedPlayer.diamonds}</span>
                      </div>
                    </div>
                  </div>

                  {/* Diamond Amount */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-cyan-200">
                      {c.diamondAmt}
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[150px]">
                        <input
                          type="number"
                          min={0}
                          max={9999999}
                          value={diamondsInput}
                          onChange={(e) => setDiamondsInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-cyan-400/45 focus:border-cyan-300 focus:outline-none text-sm font-bold text-white tabular-nums"
                        />
                      </div>
                      {DIAMOND_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            audio.playSfx('ui');
                            setDiamondsInput(String(amt));
                          }}
                          className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-cyan-950 border border-cyan-400/35 text-[11px] font-bold text-cyan-200 tabular-nums cursor-pointer transition-colors"
                        >
                          +{amt}◆
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sword Selection */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-200">
                        {c.giftSwords} ({c.selectedCount.replace('{n}', String(selectedSwordIds.length))})
                      </span>
                      <div className="flex items-center gap-1.5">
                        {selectedSwordIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedSwordIds([])}
                            className="text-[10px] text-rose-300 hover:text-rose-200 underline cursor-pointer"
                          >
                            {c.clear}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSwordFilter('all')}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                          swordFilter === 'all'
                            ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                            : 'border-slate-800 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {c.all}
                      </button>
                      {RARITY_ORDER.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSwordFilter(r)}
                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                            swordFilter === r
                              ? `${RARITY_META[r].borderClass} bg-slate-900`
                              : 'border-slate-800 bg-slate-900 text-slate-400'
                          }`}
                          style={swordFilter === r ? { color: RARITY_META[r].color } : undefined}
                        >
                          {RARITY_META[r].label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={swordQuery}
                      onChange={(e) => setSwordQuery(e.target.value)}
                      placeholder={c.searchSword}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none text-xs text-white placeholder:text-slate-500"
                    />

                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1.5 max-h-44 overflow-y-auto aether-scroll pr-1">
                      {filteredSwords.map((sw) => {
                        const chosen = selectedSwordIds.includes(sw.id);
                        const meta = RARITY_META[sw.rarity];
                        return (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => toggleSword(sw.id)}
                            className={`relative rounded-lg border p-1.5 flex flex-col items-center text-center gap-0.5 transition-all cursor-pointer ${
                              chosen
                                ? `${meta.borderClass} bg-gradient-to-b ${meta.badgeBg} ring-2 ring-amber-300/70`
                                : 'border-slate-800 bg-slate-900/75 hover:border-slate-600'
                            }`}
                          >
                            {chosen && (
                              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                            <SwordArt sword={sw} size={30} />
                            <div className="text-[9.5px] font-bold text-white truncate w-full">
                              {sw.name}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Gift Message */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      {c.giftMessage}
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder={c.giftPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none text-xs text-white"
                    />
                  </div>
                </div>

                {/* Send CTA */}
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSendGift()}
                  className="aaa-btn-forged w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 border border-amber-200 shadow-[0_8px_28px_rgba(251,191,36,0.4)] cursor-pointer disabled:opacity-60"
                >
                  <Gift className="w-4 h-4" />
                  <Send className="w-4 h-4" />
                  <span>
                    {sending ? c.sending : c.sendTo.replace('{name}', selectedPlayer.displayName)}
                  </span>
                </button>
              </>
            ) : (
              <div className="py-16 text-center text-xs text-slate-400">
                {c.selectLeft}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
