import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Crown,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { SpinningDiamondIcon } from './SwordArt';

export interface DiamondPackage {
  id: string;
  diamonds: number;
  priceUsd: number;
  priceLabel: string;
  tierName: string;
  badge?: string;
  accent: 'slate' | 'cyan' | 'sky' | 'violet' | 'amber' | 'gold' | 'immortal' | 'ultra_vip';
  iconSize: number;
}

export const DIAMOND_PACKAGES: DiamondPackage[] = [
  {
    id: 'pack_100',
    diamonds: 100,
    priceUsd: 0.9,
    priceLabel: '$0.90',
    tierName: 'Aether Kristalli',
    accent: 'cyan',
    iconSize: 22,
  },
  {
    id: 'pack_200',
    diamonds: 200,
    priceUsd: 1.9,
    priceLabel: '$1.90',
    tierName: "Astral To'plam",
    accent: 'sky',
    iconSize: 24,
  },
  {
    id: 'pack_300',
    diamonds: 300,
    priceUsd: 2.9,
    priceLabel: '$2.90',
    tierName: 'Sehrli Xazina',
    accent: 'violet',
    iconSize: 26,
  },
  {
    id: 'pack_500',
    diamonds: 500,
    priceUsd: 4.9,
    priceLabel: '$4.90',
    tierName: 'Qirollik Paketi',
    badge: 'OMMABOP',
    accent: 'amber',
    iconSize: 28,
  },
  {
    id: 'pack_1000',
    diamonds: 1000,
    priceUsd: 7.9,
    priceLabel: '$7.90',
    tierName: "Imperator Sandig'i",
    accent: 'gold',
    iconSize: 30,
  },
  {
    id: 'pack_5000',
    diamonds: 5000,
    priceUsd: 24.9,
    priceLabel: '$24.90',
    tierName: 'Abadiy Xazina',
    badge: 'ENG FOYDALI',
    accent: 'immortal',
    iconSize: 34,
  },
  {
    id: 'pack_10000',
    diamonds: 10000,
    priceUsd: 49.9,
    priceLabel: '$49.90',
    tierName: 'Mutlaq Hukmdor Xazinasi',
    badge: 'ULTRA VIP',
    accent: 'ultra_vip',
    iconSize: 38,
  },
];

type CardNetwork =
  | 'UZCARD'
  | 'HUMO'
  | 'VISA'
  | 'MASTERCARD'
  | 'UNIONPAY'
  | 'AMEX'
  | 'MIR'
  | 'UNIVERSAL CARD';

interface DetectedCardBrand {
  network: CardNetwork;
  gradientClass: string;
  badgeClass: string;
  glowColor: string;
}

function detectCardBrand(rawDigits: string): DetectedCardBrand {
  if (/^(8600|5614|6262|5440)/.test(rawDigits)) {
    return {
      network: 'UZCARD',
      gradientClass: 'from-[#0d3b3e] via-[#0e2240] to-[#070d1d]',
      badgeClass: 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100',
      glowColor: 'rgba(16, 185, 129, 0.36)',
    };
  }
  if (/^9860/.test(rawDigits)) {
    return {
      network: 'HUMO',
      gradientClass: 'from-[#422a0d] via-[#1c1a38] to-[#080c1c]',
      badgeClass: 'border-amber-300/65 bg-amber-400/20 text-amber-100',
      glowColor: 'rgba(251, 191, 36, 0.36)',
    };
  }
  if (/^4/.test(rawDigits)) {
    return {
      network: 'VISA',
      gradientClass: 'from-[#0e355e] via-[#122047] to-[#070b18]',
      badgeClass: 'border-sky-300/60 bg-sky-400/20 text-sky-100',
      glowColor: 'rgba(56, 189, 248, 0.36)',
    };
  }
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(rawDigits)) {
    return {
      network: 'MASTERCARD',
      gradientClass: 'from-[#4a1622] via-[#221638] to-[#080b18]',
      badgeClass: 'border-rose-300/60 bg-rose-400/20 text-rose-100',
      glowColor: 'rgba(244, 63, 94, 0.34)',
    };
  }
  if (/^3[47]/.test(rawDigits)) {
    return {
      network: 'AMEX',
      gradientClass: 'from-[#143a47] via-[#15223d] to-[#070b18]',
      badgeClass: 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100',
      glowColor: 'rgba(34, 211, 238, 0.34)',
    };
  }
  if (/^62/.test(rawDigits)) {
    return {
      network: 'UNIONPAY',
      gradientClass: 'from-[#3a1632] via-[#122242] to-[#070b18]',
      badgeClass: 'border-fuchsia-300/60 bg-fuchsia-400/20 text-fuchsia-100',
      glowColor: 'rgba(217, 70, 239, 0.34)',
    };
  }
  if (/^220[0-4]/.test(rawDigits)) {
    return {
      network: 'MIR',
      gradientClass: 'from-[#0f382e] via-[#11223f] to-[#070b18]',
      badgeClass: 'border-teal-300/60 bg-teal-400/20 text-teal-100',
      glowColor: 'rgba(45, 212, 191, 0.34)',
    };
  }
  return {
    network: 'UNIVERSAL CARD',
    gradientClass: 'from-[#162348] via-[#131936] to-[#070b18]',
    badgeClass: 'border-cyan-300/45 bg-cyan-500/15 text-cyan-100',
    glowColor: 'rgba(56, 189, 248, 0.28)',
  };
}

function formatCardNumberDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 19);
  return clean.replace(/(.{4})/g, '$1 ').trim();
}

function formatMaskedPreviewNumber(digits: string): string {
  if (!digits) return '•••• •••• •••• ••••';
  const padded = digits.padEnd(16, '•');
  const groups: string[] = [];
  for (let i = 0; i < Math.min(16, padded.length); i += 4) {
    const chunk = padded.slice(i, i + 4);
    if (i === 4 || i === 8) {
      groups.push(
        chunk
          .split('')
          .map((ch) => (ch === '•' ? '•' : '*'))
          .join('')
      );
    } else {
      groups.push(chunk);
    }
  }
  if (digits.length > 16) {
    groups.push(digits.slice(16));
  }
  return groups.join(' ');
}

function formatExpiryInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

const TIER_NAMES: Record<string, Record<'en' | 'uz' | 'ru' | 'tr', string>> = {
  pack_100: { en: 'Aether Crystal', uz: 'Aether Kristalli', ru: 'Кристалл Эфира', tr: 'Aether Kristali' },
  pack_200: { en: 'Astral Bundle', uz: "Astral To'plam", ru: 'Астральный набор', tr: 'Astral Paket' },
  pack_300: { en: 'Arcane Cache', uz: 'Sehrli Xazina', ru: 'Тайник Магии', tr: 'Büyülü Hazine' },
  pack_500: { en: 'Royal Pack', uz: 'Qirollik Paketi', ru: 'Королевский пакет', tr: 'Kraliyet Paketi' },
  pack_1000: { en: "Emperor's Chest", uz: "Imperator Sandig'i", ru: 'Сундук Императора', tr: 'İmparator Sandığı' },
  pack_5000: { en: 'Eternal Vault', uz: 'Abadiy Xazina', ru: 'Вечная сокровищница', tr: 'Ebedi Hazine' },
  pack_10000: { en: 'Sovereign Hoard', uz: 'Mutlaq Hukmdor Xazinasi', ru: 'Сокровище Владыки', tr: 'Hükümdar Hazinesi' },
};

const SHOP_COPY: Record<'en' | 'uz' | 'ru' | 'tr', {
  popular: string;
  bestValue: string;
  packetsBadge: string;
  errExpiryFmt: string;
  errExpiryMonth: string;
  errExpiryPast: string;
  errCardDigits: string;
  errCardZeros: string;
  errExpiryInvalid: string;
  errCvc: string;
  errHolder: string;
  receiptBadge: string;
  receiptTitle: string;
  receiptDesc: string;
  receiptCard: string;
  receiptId: string;
  receiptBalance: string;
  buyAnother: string;
  returnGame: string;
  choosePack: string;
  instantCredit: string;
  cardHolder: string;
  cardHolderPlaceholder: string;
  cardExpiryShort: string;
  accepted: string;
  cardNumberLabel: string;
  expiryLabel: string;
  holderInputLabel: string;
  holderInputPlaceholder: string;
  ownerNote: string;
  confirming: string;
  securityFooter: string;
}> = {
  en: {
    popular: 'POPULAR',
    bestValue: 'BEST VALUE',
    packetsBadge: 'PACKS',
    errExpiryFmt: 'Enter expiration date in MM/YY format.',
    errExpiryMonth: 'Month must be between 01 and 12.',
    errExpiryPast: 'This card is expired.',
    errCardDigits: 'Card number must be between 13 and 19 digits.',
    errCardZeros: 'Enter a valid card number.',
    errExpiryInvalid: 'Invalid expiration date.',
    errCvc: 'Enter the 3 or 4 digit CVC/CVV security code.',
    errHolder: "Enter the cardholder's full name.",
    receiptBadge: 'PAYMENT SUCCESSFUL',
    receiptTitle: '+{n} DIAMONDS ADDED!',
    receiptDesc: '{tier} ({price}) credited immediately to your account.',
    receiptCard: 'Card',
    receiptId: 'Receipt ID',
    receiptBalance: 'New Balance',
    buyAnother: 'Select Another Pack',
    returnGame: 'Return to Game',
    choosePack: 'Select Package',
    instantCredit: 'Instant delivery',
    cardHolder: 'Cardholder',
    cardHolderPlaceholder: 'FULL NAME',
    cardExpiryShort: 'Expires',
    accepted: 'Accepted:',
    cardNumberLabel: 'Card Number (Any Card)',
    expiryLabel: 'Expiry (MM/YY)',
    holderInputLabel: 'Cardholder Name',
    holderInputPlaceholder: 'JOHN DOE',
    ownerNote: 'Unlimited (∞) diamonds are active on Owner account — test checkout works too.',
    confirming: 'Confirming payment...',
    securityFooter: 'Card details are protected and never stored',
  },
  uz: {
    popular: 'OMMABOP',
    bestValue: 'ENG FOYDALI',
    packetsBadge: 'PAKET',
    errExpiryFmt: "Amal qilish muddatini MM/YY formatda kiriting.",
    errExpiryMonth: "Oy 01 dan 12 gacha bo'lishi kerak.",
    errExpiryPast: "Kartaning amal qilish muddati tugagan.",
    errCardDigits: "Karta raqami 13 tadan 19 tagacha raqamdan iborat bo'lishi kerak.",
    errCardZeros: "To'g'ri bank karta raqamini kiriting.",
    errExpiryInvalid: "Amal qilish muddati noto'g'ri.",
    errCvc: 'Karta orqasidagi 3 yoki 4 xonali CVC/CVV kodni kiriting.',
    errHolder: 'Karta egasining ism-familiyasini kiriting.',
    receiptBadge: "TO'LOV MUVAFFAQIYATLI YAKUNLANDI",
    receiptTitle: "+{n} DIAMOND QO'SHILDI!",
    receiptDesc: "{tier} ({price}) hisobingizga darhol o'tkazildi.",
    receiptCard: 'Karta',
    receiptId: 'Chek ID',
    receiptBalance: 'Yangi Balans',
    buyAnother: 'Yana Paket Tanlash',
    returnGame: "O'yinga Qaytish",
    choosePack: 'Paketni Tanlang',
    instantCredit: "Darhol hisobga o'tadi",
    cardHolder: 'Karta Egasi',
    cardHolderPlaceholder: 'ISM FAMILIYA',
    cardExpiryShort: 'Muddati',
    accepted: 'Qabul qilinadi:',
    cardNumberLabel: 'Karta Raqami (Istalgan karta)',
    expiryLabel: 'Muddati (MM/YY)',
    holderInputLabel: 'Karta Egasi (Ism Familiya)',
    holderInputPlaceholder: 'ALI VALIYEV',
    ownerNote: 'Owner hisobida cheksiz (∞) diamond faol — test xaridi ham bemalol ishlaydi.',
    confirming: "To'lov tasdiqlanmoqda...",
    securityFooter: "Karta ma'lumotlari saqlanmaydi va himoyalangan",
  },
  ru: {
    popular: 'ПОПУЛЯРНЫЙ',
    bestValue: 'ВЫГОДНО',
    packetsBadge: 'ПАКЕТОВ',
    errExpiryFmt: 'Введите срок действия в формате MM/YY.',
    errExpiryMonth: 'Месяц должен быть от 01 до 12.',
    errExpiryPast: 'Срок действия карты истёк.',
    errCardDigits: 'Номер карты должен содержать от 13 до 19 цифр.',
    errCardZeros: 'Введите корректный номер карты.',
    errExpiryInvalid: 'Неверный срок действия.',
    errCvc: 'Введите 3- или 4-значный код CVC/CVV.',
    errHolder: 'Введите имя и фамилию владельца карты.',
    receiptBadge: 'ОПЛАТА ПРОШЛА УСПЕШНО',
    receiptTitle: '+{n} АЛМАЗОВ ЗАЧИСЛЕНО!',
    receiptDesc: '{tier} ({price}) мгновенно зачислен на ваш счёт.',
    receiptCard: 'Карта',
    receiptId: 'Чек ID',
    receiptBalance: 'Новый баланс',
    buyAnother: 'Выбрать другой пакет',
    returnGame: 'Вернуться в игру',
    choosePack: 'Выберите пакет',
    instantCredit: 'Мгновенное зачисление',
    cardHolder: 'Владелец карты',
    cardHolderPlaceholder: 'ИМЯ ФАМИЛИЯ',
    cardExpiryShort: 'Срок',
    accepted: 'Принимаются:',
    cardNumberLabel: 'Номер карты (Любая карта)',
    expiryLabel: 'Срок (MM/YY)',
    holderInputLabel: 'Владелец карты',
    holderInputPlaceholder: 'IVAN IVANOV',
    ownerNote: 'На аккаунте Владельца активны бесконечные (∞) алмазы — тестовая покупка работает.',
    confirming: 'Подтверждение оплаты...',
    securityFooter: 'Данные карты защищены и не сохраняются',
  },
  tr: {
    popular: 'POPÜLER',
    bestValue: 'EN AVANTAJLI',
    packetsBadge: 'PAKET',
    errExpiryFmt: 'Son kullanma tarihini AA/YY formatında girin.',
    errExpiryMonth: 'Ay 01 ile 12 arasında olmalıdır.',
    errExpiryPast: 'Kartın son kullanma tarihi geçmiş.',
    errCardDigits: 'Kart numarası 13 ila 19 haneli olmalıdır.',
    errCardZeros: 'Geçerli bir kart numarası girin.',
    errExpiryInvalid: 'Geçersiz son kullanma tarihi.',
    errCvc: '3 veya 4 haneli CVC/CVV kodunu girin.',
    errHolder: 'Kart sahibinin adını ve soyadını girin.',
    receiptBadge: 'ÖDEME BAŞARILI',
    receiptTitle: '+{n} ELMAS EKLENDİ!',
    receiptDesc: '{tier} ({price}) hesabınıza anında aktarıldı.',
    receiptCard: 'Kart',
    receiptId: 'Fiş ID',
    receiptBalance: 'Yeni Bakiye',
    buyAnother: 'Başka Paket Seç',
    returnGame: 'Oyuna Dön',
    choosePack: 'Paket Seçin',
    instantCredit: 'Anında teslimat',
    cardHolder: 'Kart Sahibi',
    cardHolderPlaceholder: 'AD SOYAD',
    cardExpiryShort: 'SKT',
    accepted: 'Kabul edilen:',
    cardNumberLabel: 'Kart Numarası (Herhangi bir kart)',
    expiryLabel: 'SKT (AA/YY)',
    holderInputLabel: 'Kart Sahibi (Ad Soyad)',
    holderInputPlaceholder: 'ALİ YILMAZ',
    ownerNote: 'Sahip hesabında sınırsız (∞) elmas aktif — test ödemesi de çalışır.',
    confirming: 'Ödeme onaylanıyor...',
    securityFooter: 'Kart bilgileri korunur ve kaydedilmez',
  },
};

function validateExpiry(mmYy: string, c: (typeof SHOP_COPY)['en']): { valid: boolean; reason?: string } {
  const match = /^(\d{2})\/(\d{2})$/.exec(mmYy);
  if (!match) {
    return { valid: false, reason: c.errExpiryFmt };
  }
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) {
    return { valid: false, reason: c.errExpiryMonth };
  }
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  if (year < curYear || (year === curYear && month < curMonth)) {
    return { valid: false, reason: c.errExpiryPast };
  }
  return { valid: true };
}

function getPackageStyles(accent: DiamondPackage['accent'], active: boolean) {
  switch (accent) {
    case 'ultra_vip':
      return active
        ? 'bg-gradient-to-r from-[#420d1d]/95 via-[#2c1238]/95 to-[#0b0816]/94 border-rose-400 text-white shadow-[inset_0_1px_0_rgba(253,186,116,0.7),0_0_34px_rgba(244,63,94,0.42)]'
        : 'bg-gradient-to-r from-[#280a16]/92 via-[#1b0d26]/90 to-[#090611]/85 border-rose-400/55 text-amber-50 hover:border-amber-300';
    case 'immortal':
      return active
        ? 'bg-gradient-to-r from-[#3d2511]/95 via-[#211b44]/95 to-[#0b132b]/92 border-amber-300 text-white shadow-[inset_0_1px_0_rgba(254,240,138,0.65),0_0_28px_rgba(251,191,36,0.32)]'
        : 'bg-gradient-to-r from-[#241816]/90 via-[#151533]/88 to-[#090e1f]/82 border-amber-400/50 text-amber-50 hover:border-amber-300/90';
    case 'gold':
      return active
        ? 'bg-gradient-to-r from-[#362610]/95 via-[#1c1d3d]/94 to-[#0a1226]/90 border-amber-300/90 text-white shadow-[inset_0_1px_0_rgba(253,224,71,0.5),0_0_22px_rgba(251,191,36,0.24)]'
        : 'bg-gradient-to-r from-[#1c191a]/88 via-[#11172f]/84 to-[#080c1a]/75 border-amber-400/35 text-slate-100 hover:border-amber-300/75';
    case 'amber':
      return active
        ? 'bg-gradient-to-r from-[#12364d]/95 via-[#1c2345]/94 to-[#0a1328]/90 border-amber-300/90 text-white shadow-[inset_0_1px_0_rgba(253,224,71,0.48),0_0_22px_rgba(56,189,248,0.24)]'
        : 'bg-gradient-to-r from-[#0e2038]/88 via-[#121933]/84 to-[#080d1c]/74 border-amber-300/35 text-slate-100 hover:border-amber-300/70';
    case 'violet':
      return active
        ? 'bg-gradient-to-r from-[#251a4a]/95 via-[#142347]/94 to-[#0a1328]/90 border-fuchsia-300/85 text-white shadow-[inset_0_1px_0_rgba(232,121,249,0.45),0_0_20px_rgba(192,132,252,0.24)]'
        : 'bg-gradient-to-r from-[#141430]/88 via-[#101830]/82 to-[#080c1a]/74 border-white/14 text-slate-200 hover:border-fuchsia-300/60';
    case 'sky':
    case 'cyan':
      return active
        ? 'bg-gradient-to-r from-[#0e3f5e]/95 via-[#12294b]/94 to-[#0a1328]/90 border-cyan-300/95 text-white shadow-[inset_0_1px_0_rgba(165,243,252,0.55),0_0_22px_rgba(34,211,238,0.26)]'
        : 'bg-gradient-to-r from-[#0b172d]/88 via-[#0e172c]/82 to-[#080c1a]/74 border-white/14 text-slate-200 hover:border-cyan-300/60';
    default:
      return active
        ? 'bg-gradient-to-r from-[#0f3652]/95 via-[#122645]/94 to-[#0a1328]/90 border-cyan-300/90 text-white shadow-[inset_0_1px_0_rgba(165,243,252,0.45),0_0_20px_rgba(56,189,248,0.22)]'
        : 'bg-gradient-to-r from-[#0a1021]/88 via-[#0d152a]/80 to-[#070b17]/70 border-white/14 text-slate-200 hover:border-cyan-300/55';
  }
}

interface PurchaseReceipt {
  pkg: DiamondPackage;
  network: CardNetwork;
  last4: string;
  orderId: string;
  newBalanceDisplay: string | number;
}

interface DiamondShopModalProps {
  lang?: LanguageCode;
  diamonds: number;
  isOwner: boolean;
  t?: TranslationBundle;
  onPurchaseComplete: (pkg: DiamondPackage) => number;
  onClose: () => void;
}

export const DiamondShopModal: React.FC<DiamondShopModalProps> = ({
  lang = 'en',
  diamonds,
  isOwner,
  t,
  onPurchaseComplete,
  onClose,
}) => {
  const langKey: 'en' | 'uz' | 'ru' | 'tr' =
    lang === 'uz' || lang === 'ru' || lang === 'tr' ? lang : 'en';
  const c = SHOP_COPY[langKey];
  const getTierName = (pkg: DiamondPackage) => TIER_NAMES[pkg.id]?.[langKey] ?? pkg.tierName;
  const getPkgBadge = (pkg: DiamondPackage) => {
    if (!pkg.badge) return undefined;
    if (pkg.id === 'pack_500') return c.popular;
    if (pkg.id === 'pack_5000') return c.bestValue;
    return pkg.badge;
  };
  const [selectedId, setSelectedId] = useState<string>(DIAMOND_PACKAGES[3].id);
  const [cardDigits, setCardDigits] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [holderName, setHolderName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<PurchaseReceipt | null>(null);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const selectedPkg = useMemo(
    () => DIAMOND_PACKAGES.find((p) => p.id === selectedId) ?? DIAMOND_PACKAGES[0],
    [selectedId]
  );

  const brand = useMemo(() => detectCardBrand(cardDigits), [cardDigits]);
  const formattedCardNumber = useMemo(() => formatCardNumberDisplay(cardDigits), [cardDigits]);
  const maskedPreviewNumber = useMemo(() => formatMaskedPreviewNumber(cardDigits), [cardDigits]);

  const handleSelectPackage = (pkg: DiamondPackage) => {
    if (processing) return;
    audio.unlock();
    audio.playSfx('ui');
    setSelectedId(pkg.id);
    setErrorMsg(null);
  };

  const clearSensitiveFields = () => {
    setCardDigits('');
    setExpiry('');
    setCvc('');
    setHolderName('');
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (processing) return;

    const cleanDigits = cardDigits.replace(/\D/g, '');
    if (cleanDigits.length < 13 || cleanDigits.length > 19) {
      setErrorMsg(c.errCardDigits);
      return;
    }
    if (/^0+$/.test(cleanDigits)) {
      setErrorMsg(c.errCardZeros);
      return;
    }

    const expCheck = validateExpiry(expiry, c);
    if (!expCheck.valid) {
      setErrorMsg(expCheck.reason ?? c.errExpiryInvalid);
      return;
    }

    const cleanCvc = cvc.replace(/\D/g, '');
    if (cleanCvc.length < 3 || cleanCvc.length > 4) {
      setErrorMsg(c.errCvc);
      return;
    }

    const cleanHolder = holderName.trim();
    if (cleanHolder.length < 2) {
      setErrorMsg(c.errHolder);
      return;
    }

    setErrorMsg(null);
    setProcessing(true);
    audio.unlock();
    audio.playSfx('ui');

    const last4 = cleanDigits.slice(-4);
    const network = brand.network;
    const pkgToBuy = selectedPkg;

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const updatedDiamonds = onPurchaseComplete(pkgToBuy);
      clearSensitiveFields();
      setProcessing(false);
      audio.playOwnerGiftFanfare();
      setReceipt({
        pkg: pkgToBuy,
        network,
        last4,
        orderId: `AET-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        newBalanceDisplay: isOwner ? '∞' : updatedDiamonds.toLocaleString(),
      });
    }, 950);
  };

  const currentBalanceDisplay = isOwner ? '∞' : diamonds.toLocaleString();

  return (
    <div className="fixed inset-0 z-50 bg-[#040712]/86 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      {/* Ambient Main Menu Obsidian-Aether Stage Glows & Rising Embers */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[44rem] h-[28rem] rounded-full bg-cyan-500/14 blur-3xl animate-crest-pulse" />
        <div className="absolute top-1/3 right-1/4 w-[24rem] h-[16rem] rounded-full bg-amber-400/10 blur-3xl animate-crest-pulse" />
        {[
          { left: '10%', bottom: '10%', dur: '5.2s', delay: '0s', col: 'bg-cyan-300' },
          { left: '25%', bottom: '6%', dur: '6.1s', delay: '0.9s', col: 'bg-amber-300' },
          { left: '72%', bottom: '9%', dur: '5.4s', delay: '0.4s', col: 'bg-sky-300' },
          { left: '88%', bottom: '7%', dur: '6.4s', delay: '1.5s', col: 'bg-amber-200' },
        ].map((em, idx) => (
          <span
            key={idx}
            className={`absolute w-1.5 h-1.5 rounded-full menu-ember ${em.col} shadow-[0_0_8px_currentColor]`}
            style={
              {
                left: em.left,
                bottom: em.bottom,
                '--ember-dur': em.dur,
                '--ember-delay': em.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="relative aaa-glass-panel border border-cyan-400/45 rounded-2xl max-w-5xl w-full p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-[0_28px_90px_rgba(6,182,212,0.32),0_0_0_1px_rgba(251,191,36,0.14),inset_0_1px_0_rgba(165,243,252,0.24)] animate-modal-reveal overflow-hidden my-auto">
        {/* Top Specular Edge Gleam */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300/85 to-transparent"
        />

        {/* Modal Header (Matches Main Menu Title Crest Lockup) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative inline-flex items-center justify-center w-11 h-11 shrink-0">
              <span className="absolute inset-0 rounded-full border border-cyan-300/55 animate-emblem-rotate" />
              <span className="absolute inset-1 rounded-md border border-amber-300/55 bg-gradient-to-br from-cyan-500/20 to-amber-400/15 rotate-45 shadow-[0_0_18px_rgba(34,211,238,0.4)]" />
              <div className="relative">
                <SpinningDiamondIcon size={22} />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-xl font-extrabold tracking-wider uppercase bg-gradient-to-r from-white via-cyan-100 to-amber-200 bg-clip-text text-transparent">
                  {t?.diamondShopTitle ?? 'DIAMOND VAULT'}
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded border border-cyan-300/40 bg-cyan-500/15 text-[10px] font-bold tracking-wider text-cyan-200">
                  {DIAMOND_PACKAGES.length} {c.packetsBadge}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300/90 truncate">
                {t?.diamondShopSubtitle ?? 'Fast and secure diamond checkout with any bank card'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-cyan-300/35 bg-[#070b18]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <SpinningDiamondIcon size={16} />
              <div className="leading-tight">
                <div className="text-xs font-extrabold tabular-nums text-white">
                  {currentBalanceDisplay}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-cyan-300/80">
                  {t?.balance ?? 'Balance'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (timerRef.current !== null) {
                  window.clearTimeout(timerRef.current);
                  timerRef.current = null;
                }
                audio.playSfx('uiClose');
                clearSensitiveFields();
                setProcessing(false);
                onClose();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t?.close ?? 'Close'}</span>
            </button>
          </div>
        </div>

        {/* Receipt Celebration Overlay View OR Store + Card Checkout Grid */}
        {receipt ? (
          <div className="relative overflow-hidden rounded-2xl border border-amber-300/65 bg-gradient-to-b from-[#151738]/95 via-[#0c1228]/96 to-[#060914]/98 p-6 sm:p-8 text-center space-y-5 shadow-[0_0_70px_rgba(34,211,238,0.28)] animate-modal-reveal">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-28 opacity-35 animate-gacha-rays"
              style={{
                background:
                  'conic-gradient(from 0deg, transparent 0deg, #67e8f966 15deg, transparent 30deg, transparent 90deg, #fde04766 105deg, transparent 120deg, transparent 180deg, #67e8f966 195deg, transparent 210deg, transparent 270deg, #fde04766 285deg, transparent 300deg)',
              }}
            />

            <div className="relative flex justify-center">
              <div className="relative inline-flex items-center justify-center w-20 h-20">
                <span className="absolute inset-0 rounded-full border border-amber-300/60 animate-emblem-rotate" />
                <span className="absolute inset-2 rounded-xl border border-cyan-300/65 bg-gradient-to-br from-cyan-500/25 to-amber-400/20 rotate-45 shadow-[0_0_28px_rgba(56,189,248,0.5)]" />
                <div className="relative">
                  <SpinningDiamondIcon size={42} />
                </div>
              </div>
            </div>

            <div className="relative space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-400/55 bg-emerald-500/15 text-[11px] font-extrabold tracking-widest text-emerald-200 uppercase">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{c.receiptBadge}</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-transparent bg-gradient-to-r from-cyan-200 via-white to-amber-200 bg-clip-text drop-shadow-[0_0_16px_rgba(56,189,248,0.55)]">
                {c.receiptTitle.replace('{n}', receipt.pkg.diamonds.toLocaleString())}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                {c.receiptDesc
                  .replace('{tier}', getTierName(receipt.pkg))
                  .replace('{price}', receipt.pkg.priceLabel)}
              </p>
            </div>

            {/* Ornamental Divider */}
            <div className="relative flex items-center gap-2.5 max-w-md mx-auto" aria-hidden="true">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent via-cyan-400/50 to-amber-300/60" />
              <SpinningDiamondIcon size={12} />
              <span className="h-px flex-1 bg-gradient-to-l from-transparent via-cyan-400/50 to-amber-300/60" />
            </div>

            <div className="relative max-w-md mx-auto grid grid-cols-3 gap-2.5 px-4 py-3 rounded-xl bg-[#070b18]/85 border border-white/12 text-left text-[11px]">
              <div>
                <div className="text-slate-400 text-[10px]">{c.receiptCard}</div>
                <div className="font-bold text-slate-100 mt-0.5">
                  {receipt.network} ···· {receipt.last4}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">{c.receiptId}</div>
                <div className="font-bold text-cyan-200 tabular-nums mt-0.5">{receipt.orderId}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">{c.receiptBalance}</div>
                <div className="font-bold text-amber-200 tabular-nums mt-0.5 inline-flex items-center gap-1">
                  <SpinningDiamondIcon size={11} />
                  <span>{receipt.newBalanceDisplay}</span>
                </div>
              </div>
            </div>

            <div className="relative flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('ui');
                  setReceipt(null);
                }}
                className="aaa-chamfer-plate px-5 py-2.5 border border-cyan-300/65 bg-cyan-500/18 hover:bg-cyan-500/28 text-cyan-100 font-bold text-xs cursor-pointer transition-all"
              >
                {c.buyAnother}
              </button>
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('uiClose');
                  setReceipt(null);
                  onClose();
                }}
                className="aaa-chamfer-primary px-6 py-2.5 border border-amber-300/80 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 font-extrabold text-xs cursor-pointer transition-all shadow-[0_0_24px_rgba(251,191,36,0.4)]"
              >
                {c.returnGame}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
            {/* LEFT COLUMN: FORGED OBSIDIAN-AETHER DIAMOND PACKAGES */}
            <div className="lg:col-span-7 space-y-2.5 max-h-[66vh] overflow-y-auto aether-scroll pr-1">
              <div className="flex items-center justify-between px-0.5 text-[11px] text-slate-400">
                <span className="uppercase tracking-wider font-bold text-cyan-200/90">
                  {c.choosePack}
                </span>
                <span>{c.instantCredit}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DIAMOND_PACKAGES.map((pkg) => {
                  const active = pkg.id === selectedPkg.id;
                  const isUltraVip = pkg.accent === 'ultra_vip';
                  const isImmortal = pkg.accent === 'immortal';
                  const isFeatured = isImmortal || isUltraVip;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => handleSelectPackage(pkg)}
                      className={`group relative text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 transition-[transform,filter] duration-150 ease-out active:scale-[0.985] ${
                        isFeatured ? 'sm:col-span-2' : ''
                      } ${active ? '-translate-y-0.5' : 'hover:-translate-y-0.5'}`}
                    >
                      <div
                        className={`relative overflow-hidden ${
                          isFeatured ? 'aaa-chamfer-primary p-3.5 sm:p-4' : 'aaa-chamfer-plate p-3 sm:p-3.5'
                        } border backdrop-blur-md transition-all duration-150 flex items-center justify-between gap-3 ${getPackageStyles(
                          pkg.accent,
                          active
                        )}`}
                      >
                        {/* Left Forged Energy Bar */}
                        <span
                          aria-hidden="true"
                          className={`absolute left-0 top-1.5 bottom-1.5 w-[3.5px] transition-transform duration-200 origin-center ${
                            active
                              ? isUltraVip
                                ? 'scale-y-100 bg-gradient-to-b from-amber-200 via-rose-400 to-purple-500 shadow-[0_0_14px_#f43f5e]'
                                : isImmortal || pkg.accent === 'gold' || pkg.accent === 'amber'
                                ? 'scale-y-100 bg-gradient-to-b from-amber-100 via-amber-400 to-cyan-300 shadow-[0_0_12px_#fbbf24]'
                                : 'scale-y-100 bg-gradient-to-b from-white via-cyan-300 to-sky-400 shadow-[0_0_12px_#38bdf8]'
                              : 'scale-y-0 bg-slate-500'
                          }`}
                        />

                        {/* Active Light Sweep */}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/20 to-transparent menu-sheen-bar"
                          />
                        )}

                        <div className="relative flex items-center gap-3 min-w-0">
                          <div
                            className={`relative inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-xl border ${
                              active
                                ? isUltraVip
                                  ? 'border-rose-300/85 bg-rose-500/20 shadow-[0_0_20px_rgba(244,63,94,0.5)]'
                                  : isImmortal
                                  ? 'border-amber-200/80 bg-amber-400/20 shadow-[0_0_18px_rgba(251,191,36,0.4)]'
                                  : 'border-cyan-200/80 bg-cyan-400/20 shadow-[0_0_18px_rgba(34,211,238,0.4)]'
                                : 'border-white/12 bg-slate-950/75 group-hover:border-cyan-300/50'
                            }`}
                          >
                            <SpinningDiamondIcon size={pkg.iconSize} />
                            {isFeatured && (
                              <Crown
                                className={`w-3.5 h-3.5 absolute -top-1.5 -right-1.5 ${
                                  isUltraVip
                                    ? 'text-rose-300 drop-shadow-[0_0_7px_#f43f5e]'
                                    : 'text-amber-300 drop-shadow-[0_0_6px_#fde047]'
                                }`}
                              />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display text-base sm:text-lg font-extrabold tabular-nums text-white leading-none">
                                {pkg.diamonds.toLocaleString()}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-200/90">
                                {t?.diamonds ?? 'Diamond'}
                              </span>
                              {(() => {
                                const badgeText = getPkgBadge(pkg);
                                return badgeText ? (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold tracking-wider uppercase border ${
                                      isUltraVip
                                        ? 'bg-gradient-to-r from-rose-500/35 to-amber-400/30 border-amber-300/80 text-amber-100'
                                        : isImmortal
                                        ? 'bg-amber-400/25 border-amber-300/70 text-amber-100'
                                        : 'bg-cyan-400/20 border-cyan-300/60 text-cyan-100'
                                    }`}
                                  >
                                    {badgeText}
                                  </span>
                                ) : null;
                              })()}
                            </div>
                            <div className="text-[11px] text-slate-300/90 truncate mt-1">
                              {getTierName(pkg)}
                            </div>
                          </div>
                        </div>

                        <div className="relative flex items-center gap-2 shrink-0">
                          <div
                            className={`px-2.5 py-1 rounded-md border font-display text-xs sm:text-sm font-extrabold tabular-nums transition-colors ${
                              active
                                ? isUltraVip
                                  ? 'bg-gradient-to-r from-rose-400 to-amber-300 text-slate-950 border-amber-200 shadow-[0_0_16px_rgba(244,63,94,0.55)]'
                                  : isImmortal
                                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.5)]'
                                  : 'bg-cyan-300 text-slate-950 border-cyan-100 shadow-[0_0_14px_rgba(34,211,238,0.5)]'
                                : 'bg-slate-950/85 text-amber-200 border-white/15 group-hover:border-cyan-300/50'
                            }`}
                          >
                            {pkg.priceLabel}
                          </div>
                          {active && (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-400/20 border border-emerald-300/70 text-emerald-200">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT COLUMN: UNIVERSAL BANK CARD CHECKOUT */}
            <form
              onSubmit={handlePaySubmit}
              className="lg:col-span-5 rounded-2xl border border-white/15 bg-gradient-to-b from-[#0e1630]/95 via-[#091022]/96 to-[#060914]/98 p-4 sm:p-4.5 space-y-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-cyan-300" />
                  <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-wider uppercase text-white">
                    {t?.payWithCard ?? 'Pay by Card'}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t?.secure ?? 'Secure'}</span>
                </span>
              </div>

              {/* Live 3D Metallic Virtual Card Preview */}
              <div
                className={`relative overflow-hidden rounded-xl border border-white/20 bg-gradient-to-br ${brand.gradientClass} p-4 space-y-3.5 transition-all duration-300`}
                style={{ boxShadow: `0 12px 32px -8px ${brand.glowColor}, inset 0 1px 0 rgba(255,255,255,0.22)` }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-white/10 blur-2xl"
                />

                <div className="relative flex items-center justify-between gap-2">
                  {/* Gold EMV Chip */}
                  <div className="w-8 h-6 rounded border border-amber-200/65 bg-gradient-to-br from-amber-200 via-amber-400 to-yellow-700 shadow-inner flex items-center justify-center">
                    <span className="w-5 h-3.5 border border-amber-900/45 rounded-[2px]" />
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-extrabold tracking-widest uppercase ${brand.badgeClass}`}
                  >
                    {brand.network}
                  </span>
                </div>

                <div className="relative font-mono text-sm sm:text-base font-bold tracking-[0.14em] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] tabular-nums">
                  {maskedPreviewNumber}
                </div>

                <div className="relative flex items-end justify-between gap-3 text-[10px] uppercase tracking-wider">
                  <div className="min-w-0">
                    <div className="text-slate-400 text-[8.5px]">{c.cardHolder}</div>
                    <div className="text-slate-100 font-bold truncate max-w-[165px]">
                      {holderName.trim() ? holderName.trim().toUpperCase() : c.cardHolderPlaceholder}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-slate-400 text-[8.5px]">{c.cardExpiryShort}</div>
                    <div className="text-slate-100 font-bold tabular-nums">
                      {expiry || 'MM/YY'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Supported Cards Info Row */}
              <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] text-slate-300">
                <span className="text-slate-400 mr-0.5">{c.accepted}</span>
                {['UZCARD', 'HUMO', 'VISA', 'MASTERCARD', 'UNIONPAY', 'AMEX'].map((net) => (
                  <span
                    key={net}
                    className={`px-1.5 py-0.5 rounded border ${
                      brand.network === net
                        ? 'border-cyan-300/75 bg-cyan-400/20 text-cyan-100 font-bold'
                        : 'border-white/10 bg-slate-900/75 text-slate-400'
                    }`}
                  >
                    {net}
                  </span>
                ))}
              </div>

              {/* Card Form Inputs */}
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="shop-card-number"
                    className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                  >
                    {c.cardNumberLabel}
                  </label>
                  <input
                    id="shop-card-number"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="8600 0000 0000 0000"
                    value={formattedCardNumber}
                    disabled={processing}
                    onChange={(e) => {
                      setCardDigits(e.target.value.replace(/\D/g, '').slice(0, 19));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#050814]/90 border border-white/15 focus:border-cyan-300 focus:outline-none text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="shop-card-expiry"
                      className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                    >
                      {c.expiryLabel}
                    </label>
                    <input
                      id="shop-card-expiry"
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="12/28"
                      maxLength={5}
                      value={expiry}
                      disabled={processing}
                      onChange={(e) => {
                        setExpiry(formatExpiryInput(e.target.value));
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#050814]/90 border border-white/15 focus:border-cyan-300 focus:outline-none text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="shop-card-cvc"
                      className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                    >
                      CVC / CVV
                    </label>
                    <input
                      id="shop-card-cvc"
                      type="password"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      placeholder="•••"
                      maxLength={4}
                      value={cvc}
                      disabled={processing}
                      onChange={(e) => {
                        setCvc(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#050814]/90 border border-white/15 focus:border-cyan-300 focus:outline-none text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="shop-card-holder"
                    className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                  >
                    {c.holderInputLabel}
                  </label>
                  <input
                    id="shop-card-holder"
                    type="text"
                    autoComplete="cc-name"
                    placeholder={c.holderInputPlaceholder}
                    maxLength={48}
                    value={holderName}
                    disabled={processing}
                    onChange={(e) => {
                      setHolderName(e.target.value.toUpperCase());
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#050814]/90 border border-white/15 focus:border-cyan-300 focus:outline-none text-xs sm:text-sm font-semibold tracking-wide text-white placeholder:text-slate-500 transition-colors"
                  />
                </div>
              </div>

              {/* Selected Summary Bar */}
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#060b19]/90 border border-cyan-400/30 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <SpinningDiamondIcon size={15} />
                  <span className="font-bold text-white truncate">
                    +{selectedPkg.diamonds.toLocaleString()} {t?.diamonds ?? 'Diamonds'}
                  </span>
                </div>
                <span className="font-display font-extrabold text-amber-300 tabular-nums shrink-0">
                  {selectedPkg.priceLabel}
                </span>
              </div>

              {isOwner && (
                <div className="px-3 py-1.5 rounded-lg bg-amber-500/12 border border-amber-300/35 text-[10.5px] text-amber-200 leading-snug">
                  {c.ownerNote}
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-400/55 text-[11px] font-semibold text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={processing}
                className="group relative w-full overflow-hidden aaa-chamfer-primary py-3 px-4 border border-cyan-200/85 bg-gradient-to-r from-[#0e4a6e] via-[#123261] to-[#0b1838] hover:brightness-110 disabled:opacity-75 text-white font-display font-extrabold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(34,211,238,0.34),inset_0_1px_0_rgba(224,242,254,0.5)] cursor-pointer disabled:cursor-wait transition-all active:scale-[0.985]"
              >
                {!processing && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/25 to-transparent menu-sheen-bar"
                  />
                )}
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-200" />
                    <span>{c.confirming}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {t?.payNow ?? 'Pay Now'} · {selectedPkg.priceLabel}
                    </span>
                    <ChevronRight className="w-4 h-4 text-cyan-200 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
                <Lock className="w-3 h-3 text-cyan-300/80" />
                <span>{c.securityFooter}</span>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
