import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Inbox,
  LifeBuoy,
  LogIn,
  Mail,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  SUPPORT_EMAIL,
  deleteSupportReport,
  listAllSupportReportsForOwner,
  listUserSupportReports,
  submitSupportReport,
  updateSupportReportStatus,
  type SupportReportCategory,
  type SupportReportRecord,
  type SupportReportStatus,
} from '../firebase';
import { audio } from '../game/audio';
import type { LanguageCode } from '../game/i18n';

interface SupportSectionProps {
  lang: LanguageCode;
  authUser: User | null;
  isOwner: boolean;
  playerName: string;
  worldContext: string;
  onOpenAccountModal?: () => void;
}

interface SupportCopy {
  title: string;
  subtitle: string;
  directEmailLabel: string;
  emailDesc: string;
  copyEmail: string;
  copied: string;
  openEmailApp: string;
  tabReport: string;
  tabMyReports: string;
  tabOwnerInbox: string;
  categoryLabel: string;
  catBug: string;
  catBalance: string;
  catGraphics: string;
  catAccount: string;
  catSuggestion: string;
  subjectLabel: string;
  subjectPlaceholder: string;
  messageLabel: string;
  messagePlaceholder: string;
  contextLabel: string;
  submitBtn: string;
  submitting: string;
  guestHint: string;
  signInBtn: string;
  errSubject: string;
  errMessage: string;
  errSubmit: string;
  okSubmitted: string;
  loadingReports: string;
  noReports: string;
  noOwnerReports: string;
  refresh: string;
  statusOpen: string;
  statusReviewed: string;
  statusResolved: string;
  ownerReplyLabel: string;
  ownerNotePlaceholder: string;
  markReviewed: string;
  markResolved: string;
  reopenBtn: string;
  deleteBtn: string;
  savingNote: string;
  fromLabel: string;
}

const COPY: Record<'en' | 'uz' | 'ru' | 'tr', SupportCopy> = {
  en: {
    title: 'Support & Bug Reports',
    subtitle: 'Found a bug or flaw? Report directly to the developer',
    directEmailLabel: 'Official Support Email',
    emailDesc: 'Report game errors, glitches, balance flaws, or account issues anytime.',
    copyEmail: 'Copy',
    copied: 'Copied!',
    openEmailApp: 'Email App',
    tabReport: 'Report Issue',
    tabMyReports: 'My Reports',
    tabOwnerInbox: 'Player Inbox',
    categoryLabel: 'Issue Category',
    catBug: 'Bug / Crash',
    catBalance: 'Gameplay / Balance',
    catGraphics: 'Visual / Animation',
    catAccount: 'Account / Save',
    catSuggestion: 'Suggestion',
    subjectLabel: 'Short Title',
    subjectPlaceholder: 'e.g. Boss animation stuck or world portal bug...',
    messageLabel: 'Describe the Bug or Issue',
    messagePlaceholder: 'Explain what happened, which world/boss you were fighting, and how to reproduce it...',
    contextLabel: 'Attached Game Context',
    submitBtn: 'Send Report to Support',
    submitting: 'Sending...',
    guestHint: 'Sign in with Google to submit & track tickets in-game, or send directly via Email App.',
    signInBtn: 'Sign In',
    errSubject: 'Please enter a short title (at least 3 characters).',
    errMessage: 'Please describe the issue in at least 10 characters.',
    errSubmit: 'Failed to submit report. Try again or use the Email App button.',
    okSubmitted: 'Report sent! Thank you for helping improve Shadow of Aether.',
    loadingReports: 'Loading reports...',
    noReports: 'You have not submitted any bug reports yet.',
    noOwnerReports: 'No player bug reports yet.',
    refresh: 'Refresh',
    statusOpen: 'Open',
    statusReviewed: 'Reviewed',
    statusResolved: 'Resolved',
    ownerReplyLabel: 'Developer Note',
    ownerNotePlaceholder: 'Write a note or fix update for this player...',
    markReviewed: 'Reviewed',
    markResolved: 'Resolved',
    reopenBtn: 'Reopen',
    deleteBtn: 'Delete',
    savingNote: 'Saving...',
    fromLabel: 'Player',
  },
  uz: {
    title: "Qo'llab-quvvatlash xizmati",
    subtitle: "O'yinda xatolik yoki kamchilik topsangiz darhol bildiring",
    directEmailLabel: "Rasmiy Qo'llab-quvvatlash Emaili",
    emailDesc: "O'yindagi xatolik, animatsiya kamchiligi, balans yoki akkaunt muammosini yuboring.",
    copyEmail: 'Nusxalash',
    copied: 'Nusxalandi!',
    openEmailApp: 'Email orqali yozish',
    tabReport: 'Xatolik bildirish',
    tabMyReports: 'Mening xabarlarim',
    tabOwnerInbox: 'Player xabarlari',
    categoryLabel: 'Muammo turi',
    catBug: 'Xatolik / Bug',
    catBalance: "O'yin / Balans",
    catGraphics: 'Grafika / Animatsiya',
    catAccount: 'Akkaunt / Saqlash',
    catSuggestion: 'Taklif',
    subjectLabel: 'Qisqa sarlavha',
    subjectPlaceholder: 'Masalan: Boss animatsiyasi yoki dunyo xatosi...',
    messageLabel: 'Xatolik yoki kamchilikni yozing',
    messagePlaceholder: "Qaysi dunyoda, qaysi boss/demonda yoki qanday holatda xatolik chiqqanini batafsil yozing...",
    contextLabel: 'Biriktirilgan holat',
    submitBtn: 'Xabarni Yuborish',
    submitting: 'Yuborilmoqda...',
    guestHint: "O'yin ichidan xabar yuborish va holatini kuzatish uchun Google orqali kiring yoki Email tugmasidan foydalaning.",
    signInBtn: 'Kirish',
    errSubject: 'Kamida 3 ta belgidan iborat sarlavha kiriting.',
    errMessage: 'Muammoni kamida 10 ta belgi bilan batafsil yozing.',
    errSubmit: "Xabarni yuborib bo'lmadi. Qayta urinib ko'ring yoki Email orqali yozing.",
    okSubmitted: "Xabaringiz yuborildi! O'yinni yaxshilashga yordam berganingiz uchun rahmat.",
    loadingReports: 'Xabarlar yuklanmoqda...',
    noReports: 'Siz hali xatolik xabari yubormagansiz.',
    noOwnerReports: "Hozircha o'yinchilardan xabar kelmagan.",
    refresh: 'Yangilash',
    statusOpen: 'Yangi',
    statusReviewed: "Ko'rildi",
    statusResolved: 'Hal qilindi',
    ownerReplyLabel: 'Dasturchi javobi',
    ownerNotePlaceholder: "O'yinchiga javob yoki tuzatish izohi yozing...",
    markReviewed: "Ko'rildi",
    markResolved: 'Hal qilindi',
    reopenBtn: 'Qayta ochish',
    deleteBtn: "O'chirish",
    savingNote: 'Saqlanmoqda...',
    fromLabel: "O'yinchi",
  },
  ru: {
    title: 'Служба поддержки',
    subtitle: 'Нашли ошибку или недочёт? Сообщите напрямую разработчику',
    directEmailLabel: 'Почта поддержки',
    emailDesc: 'Сообщайте о багах, недочётах анимации, баланса или проблемах с аккаунтом.',
    copyEmail: 'Копировать',
    copied: 'Скопировано!',
    openEmailApp: 'Написать на Email',
    tabReport: 'Сообщить об ошибке',
    tabMyReports: 'Мои обращения',
    tabOwnerInbox: 'Входящие игроков',
    categoryLabel: 'Категория',
    catBug: 'Ошибка / Баг',
    catBalance: 'Геймплей / Баланс',
    catGraphics: 'Графика / Анимация',
    catAccount: 'Аккаунт / Сохранение',
    catSuggestion: 'Предложение',
    subjectLabel: 'Краткий заголовок',
    subjectPlaceholder: 'Например: ошибка босса или портала...',
    messageLabel: 'Опишите ошибку или недочёт',
    messagePlaceholder: 'Опишите, что произошло, в каком мире и как воспроизвести проблему...',
    contextLabel: 'Контекст игры',
    submitBtn: 'Отправить сообщение',
    submitting: 'Отправка...',
    guestHint: 'Войдите через Google, чтобы отправлять и отслеживать тикеты в игре, или напишите на Email.',
    signInBtn: 'Войти',
    errSubject: 'Введите заголовок (минимум 3 символа).',
    errMessage: 'Опишите проблему подробнее (минимум 10 символов).',
    errSubmit: 'Не удалось отправить. Попробуйте снова или воспользуйтесь кнопкой Email.',
    okSubmitted: 'Сообщение отправлено! Спасибо за помощь в улучшении игры.',
    loadingReports: 'Загрузка обращений...',
    noReports: 'Вы ещё не отправляли сообщений об ошибках.',
    noOwnerReports: 'Пока нет обращений от игроков.',
    refresh: 'Обновить',
    statusOpen: 'Открыто',
    statusReviewed: 'Просмотрено',
    statusResolved: 'Исправлено',
    ownerReplyLabel: 'Ответ разработчика',
    ownerNotePlaceholder: 'Напишите комментарий или статус исправления...',
    markReviewed: 'Просмотрено',
    markResolved: 'Исправлено',
    reopenBtn: 'Открыть снова',
    deleteBtn: 'Удалить',
    savingNote: 'Сохранение...',
    fromLabel: 'Игрок',
  },
  tr: {
    title: 'Destek Hizmeti',
    subtitle: 'Oyunda hata veya eksik bulursanız doğrudan geliştiriciye bildirin',
    directEmailLabel: 'Resmi Destek E-postası',
    emailDesc: 'Oyun hataları, animasyon sorunları, denge veya hesap sorunlarını bildirin.',
    copyEmail: 'Kopyala',
    copied: 'Kopyalandı!',
    openEmailApp: 'E-posta Gönder',
    tabReport: 'Hata Bildir',
    tabMyReports: 'Bildirimlerim',
    tabOwnerInbox: 'Oyuncu Kutusu',
    categoryLabel: 'Sorun Türü',
    catBug: 'Hata / Bug',
    catBalance: 'Oynanış / Denge',
    catGraphics: 'Görsel / Animasyon',
    catAccount: 'Hesap / Kayıt',
    catSuggestion: 'Öneri',
    subjectLabel: 'Kısa Başlık',
    subjectPlaceholder: 'Örn: Boss animasyonu veya dünya kapısı hatası...',
    messageLabel: 'Hatayı veya Eksiği Açıklayın',
    messagePlaceholder: 'Hangi dünyada, hangi boss veya durumda hata oluştuğunu yazın...',
    contextLabel: 'Ekli Oyun Bilgisi',
    submitBtn: 'Bildirimi Gönder',
    submitting: 'Gönderiliyor...',
    guestHint: 'Oyun içi bildirim göndermek için Google ile giriş yapın veya E-posta Gönder butonunu kullanın.',
    signInBtn: 'Giriş Yap',
    errSubject: 'En az 3 karakterlik kısa bir başlık girin.',
    errMessage: 'Sorunu en az 10 karakterle açıklayın.',
    errSubmit: 'Bildirim gönderilemedi. Tekrar deneyin veya E-posta kullanın.',
    okSubmitted: 'Bildiriminiz gönderildi! Oyunu geliştirmemize yardım ettiğiniz için teşekkürler.',
    loadingReports: 'Bildirimler yükleniyor...',
    noReports: 'Henüz hata bildirimi göndermediniz.',
    noOwnerReports: 'Henüz oyuncu bildirimi yok.',
    refresh: 'Yenile',
    statusOpen: 'Açık',
    statusReviewed: 'İncelendi',
    statusResolved: 'Çözüldü',
    ownerReplyLabel: 'Geliştirici Notu',
    ownerNotePlaceholder: 'Oyuncu için not veya çözüm açıklaması yazın...',
    markReviewed: 'İncelendi',
    markResolved: 'Çözüldü',
    reopenBtn: 'Yeniden Aç',
    deleteBtn: 'Sil',
    savingNote: 'Kaydediliyor...',
    fromLabel: 'Oyuncu',
  },
};

export function SupportSection({
  lang,
  authUser,
  isOwner,
  playerName,
  worldContext,
  onOpenAccountModal,
}: SupportSectionProps) {
  const c = COPY[lang as keyof typeof COPY] ?? COPY.en;
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'report' | 'my' | 'inbox'>('report');
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Report form state
  const [category, setCategory] = useState<SupportReportCategory>('bug');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Tickets state
  const [myReports, setMyReports] = useState<SupportReportRecord[]>([]);
  const [loadingMy, setLoadingMy] = useState(false);

  const [ownerReports, setOwnerReports] = useState<SupportReportRecord[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  const canUseCloudSupport = Boolean(authUser && authUser.emailVerified);

  const categories: { id: SupportReportCategory; label: string }[] = useMemo(
    () => [
      { id: 'bug', label: c.catBug },
      { id: 'balance', label: c.catBalance },
      { id: 'graphics', label: c.catGraphics },
      { id: 'account', label: c.catAccount },
      { id: 'suggestion', label: c.catSuggestion },
    ],
    [c]
  );

  const mailtoHref = useMemo(() => {
    const cleanSub = subject.trim() || `[Shadow of Aether - ${category.toUpperCase()}]`;
    const bodyLines = [
      message.trim() || '',
      '',
      '---',
      `Player: ${playerName || 'Guest'}`,
      `Context: ${worldContext}`,
      `Category: ${category}`,
    ].join('\n');
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      `Shadow of Aether Support: ${cleanSub}`
    )}&body=${encodeURIComponent(bodyLines)}`;
  }, [subject, message, category, playerName, worldContext]);

  const loadMyReports = async () => {
    if (!authUser || !authUser.emailVerified) return;
    setLoadingMy(true);
    try {
      const rows = await listUserSupportReports(authUser.uid);
      setMyReports(rows);
    } catch {
      // Keep existing list on transient error
    } finally {
      setLoadingMy(false);
    }
  };

  const loadOwnerInbox = async () => {
    if (!isOwner) return;
    setLoadingInbox(true);
    try {
      const rows = await listAllSupportReportsForOwner();
      setOwnerReports(rows);
      setNoteDrafts((prev) => {
        const next = { ...prev };
        for (const r of rows) {
          if (!(r.reportId in next)) {
            next[r.reportId] = r.ownerNote;
          }
        }
        return next;
      });
    } catch {
      // Keep existing list on transient error
    } finally {
      setLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (!expanded) return;
    if (activeTab === 'my' && canUseCloudSupport) {
      void loadMyReports();
    } else if (activeTab === 'inbox' && isOwner) {
      void loadOwnerInbox();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, activeTab, canUseCloudSupport, isOwner]);

  const handleCopyEmail = async () => {
    audio.playSfx('ui');
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !authUser || !authUser.emailVerified) return;
    const cleanSub = subject.trim();
    const cleanMsg = message.trim();
    if (cleanSub.length < 3) {
      audio.playSfx('uiClose');
      setBanner({ kind: 'err', text: c.errSubject });
      return;
    }
    if (cleanMsg.length < 10) {
      audio.playSfx('uiClose');
      setBanner({ kind: 'err', text: c.errMessage });
      return;
    }

    setSubmitting(true);
    setBanner(null);
    try {
      const created = await submitSupportReport(authUser, {
        senderName: playerName,
        category,
        subject: cleanSub,
        message: cleanMsg,
        worldContext,
      });
      audio.playSfx('ui');
      setSubject('');
      setMessage('');
      setMyReports((prev) => [created, ...prev]);
      if (isOwner) {
        setOwnerReports((prev) => [created, ...prev]);
      }
      setBanner({ kind: 'ok', text: c.okSubmitted });
    } catch {
      audio.playSfx('uiClose');
      setBanner({ kind: 'err', text: c.errSubmit });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerUpdate = async (
    reportId: string,
    status: SupportReportStatus
  ) => {
    if (!isOwner || busyReportId) return;
    setBusyReportId(reportId);
    try {
      const note = noteDrafts[reportId] ?? '';
      await updateSupportReportStatus(reportId, status, note);
      audio.playSfx('ui');
      setOwnerReports((prev) =>
        prev.map((r) =>
          r.reportId === reportId
            ? { ...r, status, ownerNote: note.trim().slice(0, 300), updatedAtMs: Date.now() }
            : r
        )
      );
    } catch {
      audio.playSfx('uiClose');
    } finally {
      setBusyReportId(null);
    }
  };

  const handleDeleteTicket = async (reportId: string, fromInbox: boolean) => {
    if (busyReportId) return;
    setBusyReportId(reportId);
    try {
      await deleteSupportReport(reportId);
      audio.playSfx('ui');
      if (fromInbox) {
        setOwnerReports((prev) => prev.filter((r) => r.reportId !== reportId));
      }
      setMyReports((prev) => prev.filter((r) => r.reportId !== reportId));
    } catch {
      audio.playSfx('uiClose');
    } finally {
      setBusyReportId(null);
    }
  };

  const renderStatusBadge = (status: SupportReportStatus) => {
    if (status === 'resolved') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-bold text-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          {c.statusResolved}
        </span>
      );
    }
    if (status === 'reviewed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/45 text-[10px] font-bold text-cyan-200">
          <Clock className="w-3 h-3" />
          {c.statusReviewed}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-200">
        <AlertTriangle className="w-3 h-3" />
        {c.statusOpen}
      </span>
    );
  };

  const getCategoryLabel = (cat: SupportReportCategory) =>
    categories.find((x) => x.id === cat)?.label ?? cat;

  return (
    <div className="space-y-2.5">
      {/* Expandable Support Service Header Button */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          audio.playSfx('ui');
          setExpanded((v) => !v);
        }}
        className={`aaa-card-interactive w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all ${
          expanded
            ? 'border-emerald-300/75 bg-gradient-to-r from-[#0d2a2d] via-[#101c34] to-[#0a1124] shadow-[0_0_22px_rgba(16,185,129,0.2)]'
            : 'border-emerald-400/30 bg-gradient-to-r from-[#0d1d29] via-[#0d142c] to-[#090e1f] hover:border-emerald-300/65'
        }`}
      >
        <div className="flex items-center gap-3 text-left min-w-0">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500/25 to-teal-700/25 border border-emerald-300/50 text-emerald-200 shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.25)]">
            <LifeBuoy className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-slate-100 font-bold truncate">{c.title}</div>
            <div className="text-[10px] text-emerald-200/85 truncate">{SUPPORT_EMAIL}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-300/40 text-[10px] font-bold text-emerald-100">
            <Bug className="w-3 h-3 text-emerald-300" />
            <span>{c.tabReport}</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-emerald-200 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {expanded && (
        <div className="rounded-xl border border-emerald-400/35 bg-[#070d1b]/95 p-3.5 space-y-3 shadow-[inset_0_1px_0_rgba(110,231,183,0.12),0_16px_40px_rgba(2,6,23,0.65)] animate-modal-reveal">
          {/* Direct Email Banner */}
          <div className="rounded-xl border border-emerald-400/30 bg-gradient-to-r from-emerald-950/55 via-slate-900/80 to-cyan-950/45 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-4 h-4 text-emerald-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-300/90">
                    {c.directEmailLabel}
                  </div>
                  <div className="text-xs font-extrabold text-white select-all truncate">
                    {SUPPORT_EMAIL}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] font-bold text-emerald-100 cursor-pointer transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{c.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{c.copyEmail}</span>
                    </>
                  )}
                </button>
                <a
                  href={mailtoHref}
                  onClick={() => audio.playSfx('ui')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-300/50 bg-cyan-500/20 hover:bg-cyan-500/30 text-[11px] font-bold text-cyan-100 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-cyan-200" />
                  <span>{c.openEmailApp}</span>
                </a>
              </div>
            </div>
            <p className="text-[10.5px] text-slate-300 leading-relaxed">
              {c.emailDesc}
            </p>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                audio.playSfx('ui');
                setActiveTab('report');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                activeTab === 'report'
                  ? 'border-emerald-300/75 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-emerald-400/40'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>{c.tabReport}</span>
            </button>

            {canUseCloudSupport && (
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('ui');
                  setActiveTab('my');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                  activeTab === 'my'
                    ? 'border-cyan-300/75 bg-cyan-500/20 text-cyan-100'
                    : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-cyan-400/40'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{c.tabMyReports}</span>
              </button>
            )}

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('ui');
                  setActiveTab('inbox');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                  activeTab === 'inbox'
                    ? 'border-amber-300/75 bg-amber-500/20 text-amber-100'
                    : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-amber-400/40'
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>{c.tabOwnerInbox}</span>
              </button>
            )}
          </div>

          {/* Tab 1: Report Form */}
          {activeTab === 'report' && (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              {banner && (
                <div
                  role="status"
                  className={`px-3 py-2 rounded-lg border text-[11px] font-semibold ${
                    banner.kind === 'ok'
                      ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-100'
                      : 'bg-rose-950/80 border-rose-400/60 text-rose-100'
                  }`}
                >
                  {banner.text}
                </div>
              )}

              <div>
                <div className="text-[10.5px] font-bold text-slate-300 mb-1.5">
                  {c.categoryLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          audio.playSfx('ui');
                          setCategory(cat.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-all ${
                          active
                            ? 'border-emerald-300/80 bg-emerald-500/25 text-white shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                            : 'border-white/10 bg-[#0b1328] text-slate-300 hover:border-emerald-400/45'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-300 mb-1">
                  {c.subjectLabel}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={c.subjectPlaceholder}
                  className="w-full px-3 py-2 rounded-lg bg-[#0b1227] border border-white/15 focus:border-emerald-300/75 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10.5px] font-bold text-slate-300">
                    {c.messageLabel}
                  </label>
                  <span className="text-[10px] tabular-nums text-slate-400">
                    {message.length}/1000
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={c.messagePlaceholder}
                  className="w-full px-3 py-2 rounded-lg bg-[#0b1227] border border-white/15 focus:border-emerald-300/75 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500 resize-y min-h-[76px]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/75 border border-white/10 text-[10px] text-slate-400">
                <span className="font-semibold text-slate-300 shrink-0">
                  {c.contextLabel}:
                </span>
                <span className="truncate text-cyan-200/85">{worldContext}</span>
              </div>

              {canUseCloudSupport ? (
                <button
                  type="submit"
                  disabled={submitting}
                  className="aaa-btn-forged w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300/65 bg-gradient-to-r from-emerald-600/35 via-teal-600/30 to-cyan-600/30 hover:border-emerald-200 text-xs font-extrabold text-emerald-50 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? c.submitting : c.submitBtn}</span>
                </button>
              ) : (
                <div className="rounded-xl border border-amber-400/35 bg-amber-950/30 p-2.5 space-y-2">
                  <p className="text-[11px] text-amber-100/90 leading-relaxed">
                    {c.guestHint}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    {onOpenAccountModal && (
                      <button
                        type="button"
                        onClick={() => {
                          audio.playSfx('ui');
                          onOpenAccountModal();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300/60 bg-amber-500/20 hover:bg-amber-500/30 text-[11px] font-bold text-amber-100 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{c.signInBtn}</span>
                      </button>
                    )}
                    <a
                      href={mailtoHref}
                      onClick={() => audio.playSfx('ui')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-300/60 bg-cyan-500/20 hover:bg-cyan-500/30 text-[11px] font-bold text-cyan-100"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{c.openEmailApp}</span>
                    </a>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Tab 2: My Reports */}
          {activeTab === 'my' && canUseCloudSupport && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-300">
                  {c.tabMyReports} ({myReports.length})
                </span>
                <button
                  type="button"
                  disabled={loadingMy}
                  onClick={() => {
                    audio.playSfx('ui');
                    void loadMyReports();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 bg-slate-900 text-[10.5px] font-bold text-cyan-200 hover:border-cyan-400/50 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingMy ? 'animate-spin' : ''}`} />
                  <span>{c.refresh}</span>
                </button>
              </div>

              {loadingMy && myReports.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400">
                  {c.loadingReports}
                </div>
              ) : myReports.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400 border border-white/10 rounded-lg bg-slate-950/50">
                  {c.noReports}
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto aether-scroll pr-1">
                  {myReports.map((rep) => (
                    <div
                      key={rep.reportId}
                      className="rounded-lg border border-white/12 bg-[#0b1227]/90 p-2.5 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/10 text-[9.5px] font-bold text-cyan-200">
                            {getCategoryLabel(rep.category)}
                          </span>
                          <span className="font-bold text-slate-100 truncate">
                            {rep.subject}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {renderStatusBadge(rep.status)}
                          {rep.status === 'open' && (
                            <button
                              type="button"
                              disabled={busyReportId === rep.reportId}
                              onClick={() => void handleDeleteTicket(rep.reportId, false)}
                              title={c.deleteBtn}
                              className="p-1 rounded border border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/30 cursor-pointer disabled:opacity-40"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300 whitespace-pre-wrap break-words">
                        {rep.message}
                      </p>
                      <div className="flex items-center justify-between text-[9.5px] text-slate-400">
                        <span className="truncate">{rep.worldContext}</span>
                        <span className="shrink-0">
                          {new Date(rep.createdAtMs).toLocaleDateString()}
                        </span>
                      </div>
                      {rep.ownerNote && (
                        <div className="mt-1 rounded-md border border-emerald-400/35 bg-emerald-950/40 px-2.5 py-1.5 text-[10.5px] text-emerald-100">
                          <span className="font-bold text-emerald-300 mr-1">
                            {c.ownerReplyLabel}:
                          </span>
                          <span>{rep.ownerNote}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Owner Inbox (abdulvorisabduraximov7@gmail.com only) */}
          {activeTab === 'inbox' && isOwner && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {c.tabOwnerInbox} ({ownerReports.length})
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loadingInbox}
                  onClick={() => {
                    audio.playSfx('ui');
                    void loadOwnerInbox();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-400/40 bg-slate-900 text-[10.5px] font-bold text-amber-200 hover:border-amber-300 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingInbox ? 'animate-spin' : ''}`} />
                  <span>{c.refresh}</span>
                </button>
              </div>

              {loadingInbox && ownerReports.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400">
                  {c.loadingReports}
                </div>
              ) : ownerReports.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400 border border-white/10 rounded-lg bg-slate-950/50">
                  {c.noOwnerReports}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto aether-scroll pr-1">
                  {ownerReports.map((rep) => {
                    const isBusy = busyReportId === rep.reportId;
                    return (
                      <div
                        key={rep.reportId}
                        className="rounded-lg border border-amber-400/25 bg-[#0b1227]/95 p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/10 text-[9.5px] font-bold text-cyan-200">
                                {getCategoryLabel(rep.category)}
                              </span>
                              <span className="font-bold text-slate-100">
                                {rep.subject}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {c.fromLabel}: <strong className="text-slate-200">{rep.senderName}</strong>
                              {rep.senderEmail ? ` (${rep.senderEmail})` : ''} ·{' '}
                              {new Date(rep.createdAtMs).toLocaleString()}
                            </div>
                          </div>
                          {renderStatusBadge(rep.status)}
                        </div>

                        <p className="text-[11px] text-slate-200 whitespace-pre-wrap break-words bg-slate-950/60 rounded-md p-2 border border-white/5">
                          {rep.message}
                        </p>

                        {rep.worldContext && (
                          <div className="text-[10px] text-cyan-200/80">
                            {rep.worldContext}
                          </div>
                        )}

                        <input
                          type="text"
                          maxLength={300}
                          value={noteDrafts[rep.reportId] ?? rep.ownerNote ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [rep.reportId]: e.target.value,
                            }))
                          }
                          placeholder={c.ownerNotePlaceholder}
                          className="w-full px-2.5 py-1.5 rounded-md bg-slate-950 border border-white/15 focus:border-amber-300/70 focus:outline-none text-[11px] text-slate-100 placeholder:text-slate-500"
                        />

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOwnerUpdate(rep.reportId, 'reviewed')}
                            className="px-2.5 py-1 rounded-md border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 text-[10.5px] font-bold text-cyan-100 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? c.savingNote : c.markReviewed}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOwnerUpdate(rep.reportId, 'resolved')}
                            className="px-2.5 py-1 rounded-md border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-[10.5px] font-bold text-emerald-100 cursor-pointer disabled:opacity-50"
                          >
                            {c.markResolved}
                          </button>
                          {rep.status !== 'open' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleOwnerUpdate(rep.reportId, 'open')}
                              className="px-2.5 py-1 rounded-md border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 text-[10.5px] font-bold text-amber-100 cursor-pointer disabled:opacity-50"
                            >
                              {c.reopenBtn}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteTicket(rep.reportId, true)}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 text-[10.5px] font-bold text-rose-200 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{c.deleteBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
