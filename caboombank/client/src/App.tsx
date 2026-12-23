import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BadgePercent,
  Barcode,
  Camera,
  Check,
  Copy,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  HandCoins,
  Home,
  Landmark,
  Lock,
  Minus,
  Moon,
  Nfc,
  PackageCheck,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sun,
  Ticket,
  Trash2,
  TrendingUp,
  Unlock,
  User,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import logoBank from "./assets/logo-caboombank.webp";
import shopMoletom from "./assets/shop/moletom.jpg";
import shopSneaker from "./assets/shop/sneaker.jpg";
import shopBone from "./assets/shop/bone.jpg";
import shopPuffer from "./assets/shop/puffer.jpg";
import shopFone from "./assets/shop/fone.jpg";
import shopCamiseta from "./assets/shop/camiseta.jpg";
import shopMochila from "./assets/shop/mochila.jpg";
import shopCargo from "./assets/shop/cargo.jpg";
import shopSmartwatch from "./assets/shop/smartwatch.jpg";
import shopOculos from "./assets/shop/oculos.jpg";
import shopSlide from "./assets/shop/slide.jpg";
import shopCortaVento from "./assets/shop/corta-vento.jpg";
import shopBermuda from "./assets/shop/bermuda.jpg";
import shopCaixaSom from "./assets/shop/caixa-som.jpg";
import shopBag from "./assets/shop/bag.jpg";
import shopRunner from "./assets/shop/runner.jpg";

/* fotos do Shopping que o Admin escolhe pra cada produto */
const PRODUCT_IMAGE_OPTIONS = [
  { key: "moletom", label: "Moletom", src: shopMoletom },
  { key: "sneaker", label: "Sneaker", src: shopSneaker },
  { key: "puffer", label: "Puffer", src: shopPuffer },
  { key: "camiseta", label: "Camiseta", src: shopCamiseta },
  { key: "cargo", label: "Calça cargo", src: shopCargo },
  { key: "fone", label: "Fone", src: shopFone },
  { key: "mochila", label: "Mochila", src: shopMochila },
  { key: "bone", label: "Boné", src: shopBone },
  { key: "smartwatch", label: "Smartwatch", src: shopSmartwatch },
  { key: "oculos", label: "Óculos", src: shopOculos },
  { key: "slide", label: "Slide", src: shopSlide },
  { key: "corta-vento", label: "Corta-vento", src: shopCortaVento },
  { key: "bermuda", label: "Bermuda", src: shopBermuda },
  { key: "caixa-som", label: "Caixa de som", src: shopCaixaSom },
  { key: "bag", label: "Bag", src: shopBag },
  { key: "runner", label: "Tênis runner", src: shopRunner },
] as const;
const PRODUCT_IMAGES: Record<string, string> = Object.fromEntries(
  PRODUCT_IMAGE_OPTIONS.map((o) => [o.key, o.src]),
);

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Account = NonNullable<State["account"]>;
type Tx = State["transactions"][number];
type DigitalCard = State["digitalCards"][number];
type Invite = State["invites"][number];
type Loan = State["loans"][number];
type Product = State["products"][number];
type Order = State["orders"][number];
type Settings = State["settings"];
type Tab =
  | "inicio"
  | "cartoes"
  | "extrato"
  | "perfil"
  | "emprestimos"
  | "shopping"
  | "poupanca"
  | "admin";
type Sheet = "pix" | "deposit" | "bill" | "credit" | "invoice" | null;
type CardKind = "debito" | "credito";
type CardTheme =
  | "acido"
  | "laranja"
  | "gelo"
  | "blackout"
  | "ultravioleta"
  | "alerta";
type CardsView = "fisicos" | "digitais";
type DigitalSheet =
  | { mode: "create" }
  | { mode: "edit"; card: DigitalCard }
  | { mode: "use"; card: DigitalCard }
  | null;

const DEBIT_THEMES = [
  { id: "acido", name: "Ácido", swatch: "linear-gradient(135deg,#dcf72e 55%,#ff5a1f 55%)" },
  { id: "laranja", name: "Explosão Laranja", swatch: "linear-gradient(135deg,#ff6a1f 55%,#ffd21f 55%)" },
  { id: "gelo", name: "Branco Gelo", swatch: "linear-gradient(135deg,#f4f2ec 55%,#aecd08 55%)" },
] as const;
const CREDIT_THEMES = [
  { id: "blackout", name: "Blackout", swatch: "linear-gradient(135deg,#1b1c1f 55%,#ff5a1f 55%)" },
  { id: "ultravioleta", name: "Ultravioleta", swatch: "linear-gradient(135deg,#3b1470 55%,#d9f527 55%)" },
  { id: "alerta", name: "Vermelho Alerta", swatch: "linear-gradient(135deg,#c40f1d 55%,#ffd21f 55%)" },
] as const;
/* digital cards can wear any of the six CaboomBank colors */
const ALL_THEMES = [...DEBIT_THEMES, ...CREDIT_THEMES] as const;

function formatCardNumber(digits: string): string {
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}
function maskedCardNumber(digits: string): string {
  return `5312 •••• •••• ${digits.slice(-4)}`;
}

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/* taxas do Admin: bps -> "5%", "2,5%", "36%" */
function fmtPct(bps: number): string {
  const pct = bps / 100;
  const text = Number.isInteger(pct)
    ? String(pct)
    : pct.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return `${text}%`;
}
/* juros do empréstimo: % ao ano -> % ao mês equivalente */
function loanMonthlyPct(loanAnnualRateBps: number): string {
  const monthly = (Math.pow(1 + loanAnnualRateBps / 10_000, 1 / 12) - 1) * 100;
  return `${monthly.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

/* cheque especial: saldo + limite é o que dá pra usar; saldo negativo é o
   tanto do cheque especial já em uso */
function spendableCents(account: Account): number {
  return account.balanceCents + account.overdraftLimitCents;
}
function overdraftUsedCents(account: Account): number {
  return Math.max(0, -account.balanceCents);
}

function txDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return `Hoje · ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Ontem · ${time}`;
  return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} · ${time}`;
}

const TX_META: Record<
  Tx["kind"],
  { sign: string; tone: string; icon: ReactNode }
> = {
  deposit: { sign: "+", tone: "text-[var(--accent-text)]", icon: <ArrowDownLeft size={18} /> },
  pix_out: { sign: "−", tone: "text-[var(--text)]", icon: <Zap size={18} /> },
  bill: { sign: "−", tone: "text-[var(--text)]", icon: <Barcode size={18} /> },
  debit_purchase: { sign: "−", tone: "text-[var(--text)]", icon: <Smartphone size={18} /> },
  credit_purchase: { sign: "", tone: "text-[var(--orange)]", icon: <CreditCard size={18} /> },
  invoice_payment: { sign: "−", tone: "text-[var(--text)]", icon: <Receipt size={18} /> },
  loan_in: { sign: "+", tone: "text-[var(--accent-text)]", icon: <HandCoins size={18} /> },
  loan_payment: { sign: "−", tone: "text-[var(--text)]", icon: <HandCoins size={18} /> },
  savings_deposit: { sign: "−", tone: "text-[var(--text)]", icon: <PiggyBank size={18} /> },
  savings_withdraw: { sign: "+", tone: "text-[var(--accent-text)]", icon: <PiggyBank size={18} /> },
  savings_yield: { sign: "+", tone: "text-[var(--accent-text)]", icon: <TrendingUp size={18} /> },
  shopping_purchase: { sign: "−", tone: "text-[var(--text)]", icon: <ShoppingBag size={18} /> },
  cashback: { sign: "+", tone: "text-[var(--accent-text)]", icon: <BadgePercent size={18} /> },
};

/* entradas/saídas da conta corrente (poupança rende fora, crédito é fatura) */
const TX_ENTRADAS: Tx["kind"][] = [
  "deposit",
  "loan_in",
  "savings_withdraw",
  "cashback",
];
const TX_SAIDAS: Tx["kind"][] = [
  "pix_out",
  "bill",
  "debit_purchase",
  "invoice_payment",
  "loan_payment",
  "savings_deposit",
  "shopping_purchase",
];

/* ---------------- profile photo ---------------- */

/** Center-crops the picked photo to a 512×512 JPEG for the avatar. */
async function photoToAvatarBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("canvas");
  ctx2d.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    512,
    512,
  );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.88).split(",")[1] ?? "";
}

function Avatar({
  account,
  className,
  textClassName,
}: {
  account: Account;
  className: string;
  textClassName: string;
}) {
  if (account.profilePhotoUrl) {
    return (
      <img
        src={account.profilePhotoUrl}
        alt={`Foto de perfil de ${account.holderName}`}
        className={`${className} rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      className={`${className} flex items-center justify-center rounded-full bg-[var(--accent)] font-display text-[var(--on-accent)] ${textClassName}`}
    >
      {account.holderName.trim().charAt(0).toUpperCase() || "C"}
    </span>
  );
}

/* ---------------- money input (masked cents) ---------------- */

function MoneyField({
  label,
  cents,
  onChange,
  autoFocus,
}: {
  label: string;
  cents: number;
  onChange: (cents: number) => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]"
      >
        {label}
      </label>
      <div className="mt-2 flex items-baseline gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 focus-within:border-[var(--accent-text)]">
        <span className="font-mono2 text-sm text-[var(--dim)]">R$</span>
        <input
          id={id}
          aria-label={label}
          inputMode="numeric"
          autoFocus={autoFocus}
          className="w-full bg-transparent text-3xl font-extrabold tracking-tight outline-none"
          value={(cents / 100).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
            onChange(digits ? parseInt(digits, 10) : 0);
          }}
        />
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  fieldProps,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  fieldProps?: Record<string, unknown>;
}) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]"
      >
        {label}
      </label>
      <input
        id={id}
        aria-label={label}
        {...fieldProps}
        className="mt-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-base font-semibold outline-none placeholder:font-normal placeholder:text-[var(--dim)] focus:border-[var(--accent-text)]"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/* ---------------- the physical card ---------------- */

function BankCard({
  kind,
  theme,
  holder,
  blocked,
  showNumber,
  flipped,
  digital,
}: {
  kind: CardKind;
  theme: string;
  holder: string;
  blocked?: boolean;
  showNumber?: boolean;
  flipped?: boolean;
  /** when set, renders this digital card's own number/CVV/expiry */
  digital?: { number: string; cvv: string; expiry: string; nickname: string };
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const last = kind === "debito" ? "0001" : "0002";
  const number = digital
    ? showNumber
      ? formatCardNumber(digital.number)
      : maskedCardNumber(digital.number)
    : showNumber
      ? `5312 8841 2207 ${last}`
      : `5312 •••• •••• ${last}`;
  const cvv = digital ? digital.cvv : kind === "debito" ? "481" : "926";
  const expiry = digital ? digital.expiry : "12/30";
  return (
    <div className="card-flip-scene">
      <div className={`card-flip ${flipped ? "flipped" : ""}`}>
        {/* front */}
        <div className="bank-card card-face" data-theme={theme}>
          <div className="rays" />
          <div className="bigword">BOOM</div>
          <div className="card-inner">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoBank}
                  alt="Logo CaboomBank"
                  className="h-11 w-auto drop-shadow-[0_2px_7px_rgba(0,0,0,0.45)]"
                />
                <div className="logo-word">
                  Caboom<small>Bank</small>
                </div>
              </div>
              <span className="kind">
                {digital ? "Digital" : kind === "debito" ? "Débito" : "Crédito"}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <svg viewBox="0 0 60 44" className="h-8 w-11 flex-none" aria-hidden="true">
                <defs>
                  <linearGradient id={`chip-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="var(--c-chip1)" />
                    <stop offset="1" stopColor="var(--c-chip2)" />
                  </linearGradient>
                </defs>
                <rect x="1" y="1" width="58" height="42" rx="8" fill={`url(#chip-${uid})`} stroke="#00000033" />
                <path
                  d="M1 15h18M1 29h18M41 15h18M41 29h18M19 1v42M41 1v42M19 15h22v14H19z"
                  fill="none"
                  stroke="#00000055"
                  strokeWidth="1.6"
                />
              </svg>
              <Nfc size={26} aria-hidden="true" />
            </div>
            <div className="number">{number}</div>
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="lbl">{digital ? digital.nickname : "Titular"}</div>
                <div className="holder-name">{holder || "Seu nome"}</div>
              </div>
              <div>
                <div className="lbl">Validade</div>
                <div className="valid-val">{expiry}</div>
              </div>
              <div className="paymark">
                caboom·pay<small>aproximação</small>
              </div>
            </div>
          </div>
          {blocked && <div className="blocked-veil">Bloqueado</div>}
        </div>
        {/* back */}
        <div className="bank-card card-face back flex flex-col" data-theme={theme} aria-hidden={!flipped}>
          <div className="mt-[5%] h-[12%] flex-none bg-[#101012]" />
          <div className="flex min-h-0 flex-1 flex-col gap-2 px-[6%] pb-[4%] pt-[3.5%]">
            <div className="flex items-stretch gap-3">
              <div
                className="flex flex-1 flex-col justify-center rounded-lg px-3 py-1.5 text-[#222]"
                style={{
                  background:
                    "repeating-linear-gradient(-45deg,#f4f2ec 0 10px,#e7e3d8 10px 20px)",
                }}
              >
                <span className="font-mono2 text-[9px] uppercase tracking-[0.28em] text-[#777]">
                  Assinatura do titular
                </span>
                <span className="truncate text-[13px] font-extrabold uppercase italic tracking-wide">
                  {holder || "Seu nome"}
                </span>
              </div>
              <div className="flex min-w-16 flex-col items-center justify-center rounded-lg bg-[#101012] px-3 py-1.5 text-white">
                <span className="font-mono2 text-[9px] uppercase tracking-[0.28em] text-[#9a978f]">
                  CVV
                </span>
                <span className="font-mono2 text-base font-semibold tracking-[0.2em]">
                  {showNumber ? cvv : "•••"}
                </span>
              </div>
            </div>
            <p className="max-w-[92%] text-[10px] leading-snug" style={{ color: "var(--c-sub)" }}>
              {digital
                ? `Cartão digital "${digital.nickname}" pra compras online. Vazou o número? Gera um novo ou exclui o cartão pelo app.`
                : `Cartão ${kind === "debito" ? "de débito" : "de crédito"} pessoal e intransferível. Perdeu ou roubaram? Bloqueie na hora pelo app.`}{" "}
              Nunca compartilhe senha ou CVV.
            </p>
            <div className="mt-auto flex items-end justify-between">
              <div className="flex items-center gap-2">
                <img src={logoBank} alt="" className="h-7 w-auto" />
                <span className="font-display text-base uppercase tracking-wide">
                  Caboom<span style={{ color: "var(--c-accent)" }}>Bank</span>
                </span>
              </div>
              <span className="font-mono2 text-[10px] uppercase tracking-[0.2em]" style={{ color: "var(--c-sub)" }}>
                ESTD · 2021
              </span>
            </div>
          </div>
          {blocked && <div className="blocked-veil">Bloqueado</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- sheet ---------------- */

function SheetShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="sheet-in max-h-[92dvh] w-full max-w-[560px] overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl uppercase tracking-wide">{title}</h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]"
          >
            <X size={18} />
          </button>
        </div>
        {subtitle && <p className="mb-4 text-sm text-[var(--dim)]">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
  orange,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  orange?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-full py-3.5 text-base font-extrabold uppercase tracking-wide transition active:scale-[0.98] disabled:opacity-40 ${
        orange
          ? "bg-[var(--orange)] text-[var(--on-orange)]"
          : "bg-[var(--accent)] text-[var(--on-accent)]"
      }`}
    >
      {children}
    </button>
  );
}

function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-[#ff4d4d1a] px-4 py-3 text-sm font-semibold text-[var(--error-text)]">
      {message}
    </p>
  );
}

function TxRow({ tx, hideAmounts }: { tx: Tx; hideAmounts?: boolean }) {
  const meta = TX_META[tx.kind];
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]">
        {meta.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{tx.description}</span>
        <span className="block truncate text-sm text-[var(--dim)]">
          {tx.counterparty ? `${tx.counterparty} · ` : ""}
          {txDate(tx.createdAt)}
        </span>
      </span>
      <span className={`font-mono2 text-[15px] font-semibold ${meta.tone}`}>
        {hideAmounts ? "••••" : `${meta.sign} ${brl(tx.amountCents)}`}
      </span>
    </li>
  );
}

/* ---------------- onboarding ---------------- */

function Onboarding({
  onOpen,
  pending,
  error,
}: {
  onOpen: (name: string, depositCents: number) => void;
  pending: boolean;
  error: string;
}) {
  const [name, setName] = useState("");
  const [deposit, setDeposit] = useState(0);
  const [localError, setLocalError] = useState("");
  return (
    <main className="relative z-10 mx-auto w-full max-w-[560px] px-5 pb-16 pt-8">
      <div className="flex items-center gap-3">
        <img src={logoBank} alt="Logo CaboomBank" className="h-12 w-auto" />
        <span className="font-display text-2xl uppercase tracking-wide">
          Caboom<span className="text-[var(--accent-text)]">Bank</span>
        </span>
      </div>

      <h1 className="rise mt-8 font-display text-[52px] uppercase leading-[0.95]">
        Seu banco.
        <br />
        Sua loja.
        <br />
        <span className="text-[var(--accent-text)]">Suas regras.</span>
      </h1>
      <p className="mt-4 max-w-md text-[17px] leading-relaxed text-[var(--dim)]">
        Conta com Pix, cartão de débito ácido e crédito blackout, poupança
        rendendo todo mês, empréstimos e Shopping com cashback. Abre a conta
        e já sai usando.
      </p>

      <div className="rise mt-8" style={{ animationDelay: "80ms" }}>
        <BankCard kind="debito" theme="acido" holder={name} />
      </div>

      <form
        className="mt-8 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2) {
            setLocalError("Informe o nome do titular pra abrir a conta.");
            return;
          }
          setLocalError("");
          onOpen(name.trim(), deposit);
        }}
      >
        <TextField
          label="Nome do titular"
          value={name}
          onChange={setName}
          placeholder="Seu nome completo"
          fieldProps={{ ...FIELDS.openAccount.holderName }}
        />
        <MoneyField
          label="Depósito inicial (opcional)"
          cents={deposit}
          onChange={setDeposit}
        />
        <FormError message={localError || error} />
        <PrimaryButton
          disabled={pending}
          onClick={() => {
            if (name.trim().length < 2) {
              setLocalError("Informe o nome do titular pra abrir a conta.");
              return;
            }
            setLocalError("");
            onOpen(name.trim(), deposit);
          }}
        >
          {pending ? "Abrindo sua conta…" : "Abrir minha conta"}
        </PrimaryButton>
        <p className="flex items-center justify-center gap-2 text-center text-sm text-[var(--dim)]">
          <ShieldCheck size={16} className="text-[var(--accent-text)]" />
          Sem mensalidade · Pix ilimitado · Débito + crédito
        </p>
      </form>
    </main>
  );
}

/* ---------------- splash (logo first, then the app) ---------------- */

function Splash({ leaving }: { leaving: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`halftone fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg)] transition-opacity duration-[350ms] ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="splash-in relative z-10 flex flex-col items-center gap-5 px-6">
        <img src={logoBank} alt="" className="h-44 w-auto sm:h-52" />
        <span className="font-display text-4xl uppercase tracking-wide text-[var(--text)]">
          Caboom<span className="text-[var(--accent-text)]">Bank</span>
        </span>
        <span className="block h-1 w-36 overflow-hidden rounded-full bg-[var(--surface-2)]">
          <span className="splash-bar block h-full rounded-full bg-[var(--accent-text)]" />
        </span>
      </div>
    </div>
  );
}

/* ---------------- aparência (preto ou branco) ---------------- */

/* Fundo do app: preto como estava, ou branco com botões azul clarinho e
   preto (escolha do dono, 2026-12-22). Fica salvo neste aparelho. */
type Appearance = "preto" | "branco";
const APPEARANCE_KEY = "caboombank-appearance";

function loadAppearance(): Appearance {
  try {
    return window.localStorage.getItem(APPEARANCE_KEY) === "branco"
      ? "branco"
      : "preto";
  } catch {
    return "preto";
  }
}

/* ---------------- app ---------------- */

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [tab, setTab] = useState<Tab>("inicio");
  const [cardsView, setCardsView] = useState<CardsView>("fisicos");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [digitalSheet, setDigitalSheet] = useState<DigitalSheet>(null);
  const [hideBalance, setHideBalance] = useState(false);
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance);

  useEffect(() => {
    document.documentElement.dataset.appearance = appearance;
    try {
      window.localStorage.setItem(APPEARANCE_KEY, appearance);
    } catch {
      /* sem storage, vale só nesta abertura */
    }
  }, [appearance]);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [limitError, setLimitError] = useState("");
  const [overdraftError, setOverdraftError] = useState("");
  const [inviteError, setInviteError] = useState("");
  /* splash: the logo opens the app on every start, then the app comes in */
  const [splash, setSplash] = useState<"on" | "leaving" | "off">("on");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hold = reduced ? 350 : 1250;
    const fade = reduced ? 0 : 350;
    const t1 = setTimeout(() => setSplash("leaving"), hold);
    const t2 = setTimeout(() => setSplash("off"), hold + fade);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4200);
    return () => clearTimeout(t);
  }, [notice]);

  const hasAccount = !!state.data?.account;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab, hasAccount]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["state"] });

  const done = (message: string) => () => {
    setSheet(null);
    setDigitalSheet(null);
    setFormError("");
    setNotice(message);
    void invalidate();
  };
  const failed = (error: unknown) => {
    setFormError(
      error instanceof Error ? error.message : "Algo deu errado. Tenta de novo.",
    );
  };

  const openAccount = useMutation({
    mutationFn: (args: { holderName: string; initialDepositCents: number }) =>
      api.openAccount(args),
    onSuccess: done("Conta aberta. Bem-vindo ao CaboomBank!"),
    onError: failed,
  });
  const deposit = useMutation({
    mutationFn: (args: { amountCents: number; from: string }) => api.deposit(args),
    onSuccess: done("Dinheiro na conta!"),
    onError: failed,
  });
  const transferPix = useMutation({
    mutationFn: (args: { amountCents: number; recipient: string; pixKey: string }) =>
      api.transferPix(args),
    onSuccess: done("Pix enviado!"),
    onError: failed,
  });
  const payBill = useMutation({
    mutationFn: (args: { amountCents: number; description: string }) =>
      api.payBill(args),
    onSuccess: done("Boleto pago!"),
    onError: failed,
  });
  const creditPurchase = useMutation({
    mutationFn: (args: { amountCents: number; description: string }) =>
      api.creditPurchase(args),
    onSuccess: done("Compra registrada no crédito!"),
    onError: failed,
  });
  const payInvoice = useMutation({
    mutationFn: (args: { amountCents: number }) => api.payInvoice(args),
    onSuccess: done("Fatura paga!"),
    onError: failed,
  });
  const updateCard = useMutation({
    mutationFn: (args: {
      kind: CardKind;
      theme?: "acido" | "laranja" | "gelo" | "blackout" | "ultravioleta" | "alerta";
      blocked?: boolean;
    }) => api.updateCard(args),
    onSuccess: () => void invalidate(),
    onError: failed,
  });
  const updateLimit = useMutation({
    mutationFn: (args: { limitCents: number }) => api.updateLimit(args),
    onSuccess: () => {
      setLimitError("");
      setNotice("Limite do crédito atualizado!");
      void invalidate();
    },
    onError: (error: unknown) =>
      setLimitError(
        error instanceof Error ? error.message : "Não consegui mudar o limite.",
      ),
  });
  const updateOverdraft = useMutation({
    mutationFn: (args: { limitCents: number }) =>
      api.updateOverdraftLimit(args),
    onSuccess: () => {
      setOverdraftError("");
      setNotice("Cheque especial atualizado!");
      void invalidate();
    },
    onError: (error: unknown) =>
      setOverdraftError(
        error instanceof Error
          ? error.message
          : "Não consegui mudar o cheque especial.",
      ),
  });
  const setInviteOverdraft = useMutation({
    mutationFn: (args: { id: number; limitCents: number }) =>
      api.setInviteOverdraft(args),
    onSuccess: (_data, args) => {
      setInviteError("");
      setNotice(
        args.limitCents > 0
          ? "Cheque especial liberado pro convite aprovado!"
          : "Cheque especial removido do convite.",
      );
      void invalidate();
    },
    onError: (error: unknown) =>
      setInviteError(
        error instanceof Error
          ? error.message
          : "Não consegui liberar o cheque especial.",
      ),
  });
  const createInvite = useMutation({
    mutationFn: (args: { recipient: string }) => api.createInvite(args),
    onSuccess: () => {
      setInviteError("");
      setNotice("Convite gerado! Copia a mensagem e manda pra pessoa.");
      void invalidate();
    },
    onError: (error: unknown) =>
      setInviteError(
        error instanceof Error ? error.message : "Não consegui gerar o convite.",
      ),
  });
  const setInviteUsed = useMutation({
    mutationFn: (args: { id: number; used: boolean }) => api.setInviteUsed(args),
    onSuccess: () => void invalidate(),
    onError: (error: unknown) =>
      setInviteError(
        error instanceof Error ? error.message : "Não consegui atualizar o convite.",
      ),
  });
  const deleteInvite = useMutation({
    mutationFn: (args: { id: number }) => api.deleteInvite(args),
    onSuccess: () => {
      setNotice("Convite excluído.");
      void invalidate();
    },
    onError: (error: unknown) =>
      setInviteError(
        error instanceof Error ? error.message : "Não consegui excluir o convite.",
      ),
  });
  const updateHolder = useMutation({
    mutationFn: (args: { holderName: string }) => api.updateHolder(args),
    onSuccess: done("Nome atualizado!"),
    onError: failed,
  });
  const createDigitalCard = useMutation({
    mutationFn: (args: {
      nickname: string;
      kind: CardKind;
      theme: CardTheme;
      limitCents: number;
    }) => api.createDigitalCard(args),
    onSuccess: done("Cartão digital criado! Já pode usar online."),
    onError: failed,
  });
  const updateDigitalCard = useMutation({
    mutationFn: (args: {
      id: number;
      nickname?: string;
      theme?: CardTheme;
      limitCents?: number;
      blocked?: boolean;
    }) => api.updateDigitalCard(args),
    onSuccess: () => {
      setDigitalSheet(null);
      setFormError("");
      void invalidate();
    },
    onError: failed,
  });
  const regenerateDigitalCard = useMutation({
    mutationFn: (args: { id: number }) => api.regenerateDigitalCard(args),
    onSuccess: done("Número novo gerado! O antigo não vale mais."),
    onError: failed,
  });
  const deleteDigitalCard = useMutation({
    mutationFn: (args: { id: number }) => api.deleteDigitalCard(args),
    onSuccess: done("Cartão digital excluído."),
    onError: failed,
  });
  const useDigitalCard = useMutation({
    mutationFn: (args: { id: number; amountCents: number; description: string }) =>
      api.useDigitalCard(args),
    onSuccess: done("Compra registrada no cartão digital!"),
    onError: failed,
  });
  const updateProfilePhoto = useMutation({
    mutationFn: (args: { dataBase64: string; mimeType: "image/jpeg" }) =>
      api.updateProfilePhoto(args),
    onSuccess: () => {
      setPhotoError("");
      setNotice("Foto de perfil atualizada!");
      void invalidate();
    },
    onError: (error: unknown) =>
      setPhotoError(
        error instanceof Error ? error.message : "Não consegui salvar a foto.",
      ),
  });
  const removeProfilePhoto = useMutation({
    mutationFn: () => api.removeProfilePhoto({}),
    onSuccess: () => {
      setPhotoError("");
      setNotice("Foto de perfil removida.");
      void invalidate();
    },
    onError: (error: unknown) =>
      setPhotoError(
        error instanceof Error ? error.message : "Não consegui remover a foto.",
      ),
  });
  const handlePhotoFile = async (file: File) => {
    setPhotoError("");
    if (!file.type.startsWith("image/")) {
      setPhotoError("Escolha uma imagem pra foto de perfil.");
      return;
    }
    try {
      const dataBase64 = await photoToAvatarBase64(file);
      if (!dataBase64) throw new Error("empty");
      updateProfilePhoto.mutate({ dataBase64, mimeType: "image/jpeg" });
    } catch {
      setPhotoError("Não consegui ler essa foto. Tenta uma JPG ou PNG.");
    }
  };
  const resetAccount = useMutation({
    mutationFn: () => api.resetAccount({}),
    onSuccess: () => {
      setTab("inicio");
      setNotice("Conta encerrada.");
      void invalidate();
    },
    onError: failed,
  });

  const openSheet = (s: Sheet) => {
    setFormError("");
    setSheet(s);
  };
  const openDigitalSheet = (s: DigitalSheet) => {
    setFormError("");
    setDigitalSheet(s);
  };

  if (state.isPending) {
    return (
      <div className="halftone flex min-h-dvh items-center justify-center bg-[var(--bg)]">
        {splash !== "off" && <Splash leaving={splash === "leaving"} />}
        <div className="flex flex-col items-center gap-4">
          <img src={logoBank} alt="Logo CaboomBank" className="h-16 w-auto" />
          <span className="font-display text-2xl uppercase tracking-wide">
            Caboom<span className="text-[var(--accent-text)]">Bank</span>
          </span>
          <span className="text-sm text-[var(--dim)]">Carregando sua conta…</span>
        </div>
      </div>
    );
  }

  if (state.error || !state.data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[var(--bg)] px-6 text-center">
        {splash !== "off" && <Splash leaving={splash === "leaving"} />}
        <p className="text-lg font-bold">Não consegui carregar sua conta.</p>
        <button
          type="button"
          onClick={() => void state.refetch()}
          className="rounded-full bg-[var(--accent)] px-6 py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)]"
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  const {
    account,
    digitalCards,
    invites,
    loans,
    products,
    orders,
    transactions,
    settings,
    isOwner,
  } = state.data;
  const maxCashbackBps = products
    .filter((prod) => prod.active)
    .reduce((max, prod) => Math.max(max, prod.cashbackBps), 0);

  return (
    <div className="halftone min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      {splash !== "off" && <Splash leaving={splash === "leaving"} />}
      {!account ? (
        <Onboarding
          pending={openAccount.isPending}
          error={formError}
          onOpen={(holderName, initialDepositCents) =>
            openAccount.mutate({ holderName, initialDepositCents })
          }
        />
      ) : (
        <>
          <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--chrome)] backdrop-blur pt-safe">
            <div className="mx-auto flex w-full max-w-[560px] items-center justify-between px-5 py-3">
              <div className="flex items-center gap-2.5">
                <img src={logoBank} alt="Logo CaboomBank" className="h-9 w-auto" />
                <span className="font-display text-xl uppercase tracking-wide">
                  Caboom<span className="text-[var(--accent-text)]">Bank</span>
                </span>
              </div>
              <button
                type="button"
                aria-label="Ir para o perfil"
                onClick={() => setTab("perfil")}
                className="shrink-0 rounded-full ring-2 ring-[var(--accent-text)] ring-offset-2 ring-offset-[var(--bg)]"
              >
                <Avatar account={account} className="h-10 w-10" textClassName="text-lg" />
              </button>
            </div>
          </header>

          <main className="relative z-10 mx-auto w-full max-w-[560px] px-5 pb-36 pt-5">
            {tab === "inicio" && (
              <HomeScreen
                account={account}
                settings={settings}
                maxCashbackBps={maxCashbackBps}
                transactions={transactions}
                digitalCount={digitalCards.length}
                activeLoans={loans.filter((l) => l.status === "ativo")}
                hideBalance={hideBalance}
                onToggleHide={() => setHideBalance((v) => !v)}
                onSheet={openSheet}
                onTab={setTab}
                onOpenDigital={() => {
                  setCardsView("digitais");
                  setTab("cartoes");
                }}
              />
            )}
            {tab === "poupanca" && (
              <PoupancaScreen
                account={account}
                settings={settings}
                transactions={transactions}
                hideBalance={hideBalance}
                onBack={() => setTab("inicio")}
                onNotice={setNotice}
              />
            )}
            {tab === "emprestimos" && (
              <EmprestimosScreen
                account={account}
                settings={settings}
                loans={loans}
                onBack={() => setTab("inicio")}
                onNotice={setNotice}
              />
            )}
            {tab === "shopping" && (
              <ShoppingScreen
                account={account}
                products={products}
                orders={orders}
                onBack={() => setTab("inicio")}
                onNotice={setNotice}
              />
            )}
            {tab === "cartoes" && (
              <CardsScreen
                account={account}
                isOwner={isOwner}
                digitalCards={digitalCards}
                view={cardsView}
                onView={setCardsView}
                onSheet={openSheet}
                onCreateDigital={() => openDigitalSheet({ mode: "create" })}
                onEditDigital={(card) => openDigitalSheet({ mode: "edit", card })}
                onUseDigital={(card) => openDigitalSheet({ mode: "use", card })}
                onToggleDigitalBlocked={(card) => {
                  updateDigitalCard.mutate({ id: card.id, blocked: !card.blocked });
                  setNotice(
                    card.blocked
                      ? `Cartão digital "${card.nickname}" desbloqueado.`
                      : `Cartão digital "${card.nickname}" bloqueado.`,
                  );
                }}
                onRegenerateDigital={(card) =>
                  regenerateDigitalCard.mutate({ id: card.id })
                }
                onDeleteDigital={(card) => deleteDigitalCard.mutate({ id: card.id })}
                onCopyDigital={(card) => {
                  void navigator.clipboard
                    ?.writeText(card.number)
                    .then(() => setNotice("Número do cartão copiado!"))
                    .catch(() => setNotice("Não consegui copiar. Mostra o número e copia na mão."));
                }}
                onTheme={(kind, theme) => updateCard.mutate({ kind, theme })}
                onBlocked={(kind, blocked) => {
                  updateCard.mutate({ kind, blocked });
                  setNotice(
                    blocked
                      ? `Cartão de ${kind === "debito" ? "débito" : "crédito"} bloqueado.`
                      : `Cartão de ${kind === "debito" ? "débito" : "crédito"} desbloqueado.`,
                  );
                }}
                onLimit={(limitCents) => updateLimit.mutate({ limitCents })}
                limitPending={updateLimit.isPending}
                formError={limitError}
              />
            )}
            {tab === "admin" && isOwner && (
              <AdminScreen
                settings={settings}
                products={products}
                onBack={() => setTab("perfil")}
                onNotice={setNotice}
              />
            )}
            {tab === "extrato" && (
              <StatementScreen transactions={transactions} hideAmounts={hideBalance} />
            )}
            {tab === "perfil" && (
              <ProfileScreen
                account={account}
                settings={settings}
                isOwner={isOwner}
                appearance={appearance}
                onAppearance={setAppearance}
                onOpenAdmin={() => setTab("admin")}
                onPhotoFile={(file) => void handlePhotoFile(file)}
                onRemovePhoto={() => removeProfilePhoto.mutate()}
                photoPending={updateProfilePhoto.isPending || removeProfilePhoto.isPending}
                photoError={photoError}
                invites={invites}
                onCreateInvite={(recipient) => createInvite.mutate({ recipient })}
                invitePending={createInvite.isPending}
                inviteError={inviteError}
                onToggleInviteUsed={(invite) =>
                  setInviteUsed.mutate({ id: invite.id, used: !invite.used })
                }
                onDeleteInvite={(invite) => deleteInvite.mutate({ id: invite.id })}
                onSetInviteOverdraft={(invite, limitCents) =>
                  setInviteOverdraft.mutate({ id: invite.id, limitCents })
                }
                inviteOverdraftPending={setInviteOverdraft.isPending}
                onCopyInvite={(invite) => {
                  const who = invite.recipient ? `, ${invite.recipient}` : "";
                  const cheque =
                    invite.used && invite.overdraftLimitCents > 0
                      ? `\nVocê já entra com cheque especial de ${brl(invite.overdraftLimitCents)} liberado!`
                      : "";
                  const message = `Fala${who}! Você foi convidado pro CaboomBank!\nUsa meu código de convite: ${invite.code}${cheque}\nBora abrir sua conta!`;
                  void navigator.clipboard
                    ?.writeText(message)
                    .then(() => setNotice("Mensagem do convite copiada! É só colar e mandar."))
                    .catch(() => setNotice(`Copia o código na mão: ${invite.code}`));
                }}
                onLimit={(limitCents) => updateLimit.mutate({ limitCents })}
                limitPending={updateLimit.isPending}
                limitError={limitError}
                onOverdraft={(limitCents) =>
                  updateOverdraft.mutate({ limitCents })
                }
                overdraftPending={updateOverdraft.isPending}
                overdraftError={overdraftError}
                onRename={(holderName) => updateHolder.mutate({ holderName })}
                renamePending={updateHolder.isPending}
                onReset={() => resetAccount.mutate()}
                resetPending={resetAccount.isPending}
                formError={formError}
              />
            )}
          </main>

          {/* bottom nav */}
          <nav
            aria-label="Navegação principal"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--chrome)] backdrop-blur pb-safe"
          >
            <div className="mx-auto grid w-full max-w-[560px] grid-cols-5 items-end px-2">
              <NavButton
                label="Início"
                active={
                  tab === "inicio" ||
                  tab === "emprestimos" ||
                  tab === "shopping" ||
                  tab === "poupanca"
                }
                onClick={() => setTab("inicio")}
                icon={<Home size={22} />}
              />
              <NavButton
                label="Cartões"
                active={tab === "cartoes"}
                onClick={() => setTab("cartoes")}
                icon={<CreditCard size={22} />}
              />
              <div className="flex flex-col items-center pb-1">
                <button
                  type="button"
                  aria-label="Fazer Pix"
                  onClick={() => openSheet("pix")}
                  className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] shadow-[0_10px_28px_-8px_var(--accent-glow)] transition active:scale-95"
                >
                  <Zap size={26} />
                </button>
                <span className="mt-1 text-[11px] font-bold uppercase tracking-wide">
                  Pix
                </span>
              </div>
              <NavButton
                label="Extrato"
                active={tab === "extrato"}
                onClick={() => setTab("extrato")}
                icon={<Receipt size={22} />}
              />
              <NavButton
                label="Perfil"
                active={tab === "perfil" || tab === "admin"}
                onClick={() => setTab("perfil")}
                icon={<User size={22} />}
              />
            </div>
          </nav>
        </>
      )}

      {account && sheet && (
        <ActionSheet
          sheet={sheet}
          account={account}
          error={formError}
          onClose={() => setSheet(null)}
          pending={
            deposit.isPending ||
            transferPix.isPending ||
            payBill.isPending ||
            creditPurchase.isPending ||
            payInvoice.isPending
          }
          onDeposit={(amountCents, from) => deposit.mutate({ amountCents, from })}
          onPix={(amountCents, recipient, pixKey) =>
            transferPix.mutate({ amountCents, recipient, pixKey })
          }
          onBill={(amountCents, description) =>
            payBill.mutate({ amountCents, description })
          }
          onCredit={(amountCents, description) =>
            creditPurchase.mutate({ amountCents, description })
          }
          onInvoice={(amountCents) => payInvoice.mutate({ amountCents })}
        />
      )}

      {account && digitalSheet && (
        <DigitalCardSheet
          sheet={digitalSheet}
          account={account}
          error={formError}
          pending={
            createDigitalCard.isPending ||
            updateDigitalCard.isPending ||
            useDigitalCard.isPending
          }
          onClose={() => setDigitalSheet(null)}
          onCreate={(args) => createDigitalCard.mutate(args)}
          onEdit={(args) => updateDigitalCard.mutate(args)}
          onUse={(args) => useDigitalCard.mutate(args)}
        />
      )}

      {notice && (
        <div
          role="status"
          className="sheet-in fixed inset-x-0 bottom-28 z-50 mx-auto flex w-fit max-w-[90vw] items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)] shadow-xl"
        >
          <Check size={18} />
          {notice}
        </div>
      )}
    </div>
  );
}

function NavButton({
  label,
  active,
  onClick,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold uppercase tracking-wide ${
        active ? "text-[var(--accent-text)]" : "text-[var(--dim)]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

/* ---------------- home ---------------- */

function HomeScreen({
  account,
  settings,
  maxCashbackBps,
  transactions,
  digitalCount,
  activeLoans,
  hideBalance,
  onToggleHide,
  onSheet,
  onTab,
  onOpenDigital,
}: {
  account: Account;
  settings: Settings;
  maxCashbackBps: number;
  transactions: Tx[];
  digitalCount: number;
  activeLoans: Loan[];
  hideBalance: boolean;
  onToggleHide: () => void;
  onSheet: (s: Sheet) => void;
  onTab: (t: Tab) => void;
  onOpenDigital: () => void;
}) {
  const firstName = account.holderName.trim().split(/\s+/)[0] ?? "";
  const available = Math.max(0, account.creditLimitCents - account.creditUsedCents);
  const usedPct =
    account.creditLimitCents > 0
      ? Math.min(100, (account.creditUsedCents / account.creditLimitCents) * 100)
      : 0;
  const actions: { label: string; icon: ReactNode; sheet: Sheet; accent?: boolean }[] = [
    { label: "Pix", icon: <Zap size={22} />, sheet: "pix", accent: true },
    { label: "Depositar", icon: <Plus size={22} />, sheet: "deposit" },
    { label: "Boleto", icon: <Barcode size={22} />, sheet: "bill" },
    { label: "Crédito", icon: <CreditCard size={22} />, sheet: "credit" },
  ];
  return (
    <div className="flex flex-col gap-7">
      <section className="rise">
        <div className="flex items-center justify-between">
          <p className="text-lg text-[var(--dim)]">
            Olá, <span className="font-extrabold text-[var(--text)]">{firstName}</span>
          </p>
          <button
            type="button"
            aria-label={hideBalance ? "Mostrar saldo" : "Ocultar saldo"}
            onClick={onToggleHide}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--dim)]"
          >
            {hideBalance ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
        <p className="mt-3 font-mono2 text-[11px] uppercase tracking-[0.22em] text-[var(--dim)]">
          Saldo em conta
        </p>
        <p
          className={`mt-1 text-[44px] font-extrabold leading-none tracking-tight ${
            account.balanceCents < 0 ? "text-[var(--orange)]" : ""
          }`}
        >
          {hideBalance ? "R$ ••••••" : brl(account.balanceCents)}
        </p>
        <p className="mt-2 font-mono2 text-xs uppercase tracking-[0.16em] text-[var(--dim)]">
          Ag 0001 · Conta 0001-9
        </p>

        <div className="mt-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
              <Landmark size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                Cheque especial ·{" "}
                {hideBalance ? "••••" : brl(account.overdraftLimitCents)}
              </p>
              <p className="text-sm text-[var(--dim)]">
                {account.overdraftLimitCents > 0
                  ? `Saldo + cheque especial pra usar: ${hideBalance ? "••••" : brl(spendableCents(account))}`
                  : "Sem cheque especial liberado no momento."}
              </p>
            </div>
          </div>
          {overdraftUsedCents(account) > 0 && (
            <>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"
                role="progressbar"
                aria-label="Cheque especial utilizado"
                aria-valuenow={Math.round(
                  account.overdraftLimitCents > 0
                    ? Math.min(
                        100,
                        (overdraftUsedCents(account) /
                          account.overdraftLimitCents) *
                          100,
                      )
                    : 0,
                )}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[var(--orange)] transition-all"
                  style={{
                    width: `${
                      account.overdraftLimitCents > 0
                        ? Math.min(
                            100,
                            (overdraftUsedCents(account) /
                              account.overdraftLimitCents) *
                              100,
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
              <p className="mt-2 text-sm font-semibold text-[var(--orange)]">
                Você está usando{" "}
                {hideBalance ? "••••" : brl(overdraftUsedCents(account))} do
                cheque especial. Depositando, o saldo volta pro positivo.
              </p>
            </>
          )}
        </div>

        <div className="mt-6 grid grid-cols-4 gap-3">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              aria-label={a.label === "Pix" ? "Fazer Pix" : a.label}
              onClick={() => onSheet(a.sheet)}
              className="flex flex-col items-center gap-2"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-2xl transition active:scale-95 ${
                  a.accent
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface)] text-[var(--text)]"
                }`}
              >
                {a.icon}
              </span>
              <span className="text-[13px] font-bold">{a.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rise flex flex-col gap-3" style={{ animationDelay: "40ms" }}>
        <button
          type="button"
          aria-label="Abrir poupança"
          onClick={() => onTab("poupanca")}
          className="relative overflow-hidden rounded-3xl bg-[var(--accent)] p-5 text-left text-[var(--on-accent)] transition active:scale-[0.99]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full opacity-25"
            style={{
              background:
                "repeating-conic-gradient(from 0deg, #e0442e 0deg 7deg, transparent 7deg 16deg)",
              maskImage: "radial-gradient(circle, #000 0 58%, transparent 72%)",
              WebkitMaskImage:
                "radial-gradient(circle, #000 0 58%, transparent 72%)",
            }}
          />
          <span className="relative flex items-start justify-between gap-3">
            <span className="flex items-center gap-2 font-display text-xl uppercase tracking-wide">
              <PiggyBank size={22} /> Poupança
            </span>
            <span className="rounded-full bg-[var(--on-accent)] px-3 py-1 font-mono2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
              {fmtPct(settings.savingsMonthlyRateBps)} ao mês
            </span>
          </span>
          <span className="relative mt-3 block text-3xl font-extrabold tracking-tight">
            {hideBalance
              ? "R$ ••••••"
              : brl(
                  account.savingsBalanceCents +
                    account.savingsPendingYieldCents,
                )}
          </span>
          <span className="relative mt-1 block text-sm font-semibold opacity-75">
            {account.savingsBalanceCents > 0
              ? account.savingsPendingYieldCents > 0
                ? `Já rendeu ${hideBalance ? "••••" : brl(account.savingsYieldCents + account.savingsPendingYieldCents)} e continua rendendo.`
                : `Seu dinheiro trabalhando a ${fmtPct(settings.savingsMonthlyRateBps)} ao mês.`
              : `Guarda uma grana e vê render ${fmtPct(settings.savingsMonthlyRateBps)} ao mês.`}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-label="Abrir empréstimos"
            onClick={() => onTab("emprestimos")}
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left transition active:scale-[0.99]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--orange)] text-[var(--on-orange)]">
              <HandCoins size={20} />
            </span>
            <span className="mt-3 block font-display text-lg uppercase tracking-wide">
              Empréstimos
            </span>
            <span className="mt-1 block text-sm leading-snug text-[var(--dim)]">
              {activeLoans.length > 0
                ? `${activeLoans.length} ativo${activeLoans.length > 1 ? "s" : ""} · próxima parcela ${hideBalance ? "••••" : brl(Math.min(...activeLoans.map((l) => Math.min(l.installmentCents, l.totalCents - l.paidCents))))}`
                : `Até ${brl(settings.loanMaxCents)} pré-aprovado, cai na conta na hora.`}
            </span>
          </button>
          <button
            type="button"
            aria-label="Abrir Shopping"
            onClick={() => onTab("shopping")}
            className="rounded-3xl border border-[#1e6656] bg-[#17453d] p-4 text-left transition active:scale-[0.99]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1e6656] text-[#f2c14e]">
              <ShoppingBag size={20} />
            </span>
            <span className="mt-3 block font-display text-lg uppercase tracking-wide text-[#faf6ea]">
              Shopping
            </span>
            <span className="mt-1 block text-sm leading-snug text-[#bfe0d4]">
              Streetwear da casa com até {fmtPct(maxCashbackBps)} de cashback
              na conta.
            </span>
          </button>
        </div>
      </section>

      <section className="rise" style={{ animationDelay: "60ms" }}>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-xl uppercase tracking-wide">Seu cartão</h2>
          <button
            type="button"
            onClick={() => onTab("cartoes")}
            className="text-sm font-bold text-[var(--accent-text)]"
          >
            Ver cartões
          </button>
        </div>
        <button
          type="button"
          aria-label="Abrir meus cartões"
          onClick={() => onTab("cartoes")}
          className="block w-full text-left transition active:scale-[0.99]"
        >
          <BankCard
            kind="debito"
            theme={account.debitTheme}
            holder={account.holderName}
            blocked={account.debitBlocked}
          />
        </button>
        <button
          type="button"
          aria-label={
            digitalCount > 0
              ? "Abrir meus cartões digitais"
              : "Criar cartão digital"
          }
          onClick={onOpenDigital}
          className="mt-4 flex w-full items-center gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left transition active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[#1e6656] text-[#f2c14e]">
            <Smartphone size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">
              {digitalCount > 0
                ? `Cartões digitais · ${digitalCount}`
                : "Cartão digital"}
            </span>
            <span className="block text-sm text-[var(--dim)]">
              {digitalCount > 0
                ? "Pra compras online, sem expor o cartão físico."
                : "Cria um pra compras online, sem expor o físico."}
            </span>
          </span>
          <span className="flex-none rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-extrabold uppercase tracking-wide text-[var(--on-accent)]">
            {digitalCount > 0 ? "Abrir" : "Criar"}
          </span>
        </button>
      </section>

      <section
        className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5"
        style={{ animationDelay: "120ms" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono2 text-[11px] uppercase tracking-[0.22em] text-[var(--dim)]">
              Fatura do crédito
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-[var(--orange)]">
              {hideBalance ? "R$ ••••••" : brl(account.creditUsedCents)}
            </p>
          </div>
          <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 font-mono2 text-[11px] uppercase tracking-[0.14em] text-[var(--dim)]">
            Blackout
          </span>
        </div>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"
          role="progressbar"
          aria-label="Limite utilizado"
          aria-valuenow={Math.round(usedPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-[var(--orange)] transition-all"
            style={{ width: `${usedPct}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          Limite disponível:{" "}
          <span className="font-bold text-[var(--text)]">
            {hideBalance ? "••••" : brl(available)}
          </span>{" "}
          de {hideBalance ? "••••" : brl(account.creditLimitCents)}
        </p>
        <button
          type="button"
          onClick={() => onSheet("invoice")}
          disabled={account.creditUsedCents <= 0}
          className="mt-4 w-full rounded-full bg-[var(--orange)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-orange)] transition active:scale-[0.98] disabled:opacity-35"
        >
          {account.creditUsedCents <= 0 ? "Fatura zerada" : "Pagar fatura"}
        </button>
      </section>

      <section className="rise" style={{ animationDelay: "180ms" }}>
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="font-display text-xl uppercase tracking-wide">
            Movimentações
          </h2>
          {transactions.length > 0 && (
            <button
              type="button"
              onClick={() => onTab("extrato")}
              className="text-sm font-bold text-[var(--accent-text)]"
            >
              Ver extrato
            </button>
          )}
        </div>
        {transactions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center">
            <Wallet size={28} className="mx-auto text-[var(--dim)]" />
            <p className="mt-3 font-bold">Nenhuma movimentação ainda</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Faz um depósito pra começar a usar a conta.
            </p>
            <button
              type="button"
              onClick={() => onSheet("deposit")}
              className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-extrabold uppercase tracking-wide text-[var(--on-accent)]"
            >
              Depositar
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {transactions.slice(0, 5).map((tx) => (
              <TxRow key={tx.id} tx={tx} hideAmounts={hideBalance} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------------- cards ---------------- */

function CardsScreen({
  account,
  isOwner,
  digitalCards,
  view,
  onView,
  onSheet,
  onCreateDigital,
  onEditDigital,
  onUseDigital,
  onToggleDigitalBlocked,
  onRegenerateDigital,
  onDeleteDigital,
  onCopyDigital,
  onTheme,
  onBlocked,
  onLimit,
  limitPending,
  formError,
}: {
  account: Account;
  isOwner: boolean;
  digitalCards: DigitalCard[];
  view: CardsView;
  onView: (v: CardsView) => void;
  onSheet: (s: Sheet) => void;
  onCreateDigital: () => void;
  onEditDigital: (card: DigitalCard) => void;
  onUseDigital: (card: DigitalCard) => void;
  onToggleDigitalBlocked: (card: DigitalCard) => void;
  onRegenerateDigital: (card: DigitalCard) => void;
  onDeleteDigital: (card: DigitalCard) => void;
  onCopyDigital: (card: DigitalCard) => void;
  onTheme: (kind: CardKind, theme: CardTheme) => void;
  onBlocked: (kind: CardKind, blocked: boolean) => void;
  onLimit: (limitCents: number) => void;
  limitPending: boolean;
  formError: string;
}) {
  const [kind, setKind] = useState<CardKind>("debito");
  const [flipped, setFlipped] = useState(false);
  const [showNumber, setShowNumber] = useState(false);
  const [limitInput, setLimitInput] = useState(account.creditLimitCents);

  const isDebit = kind === "debito";
  const theme = isDebit ? account.debitTheme : account.creditTheme;
  const blocked = isDebit ? account.debitBlocked : account.creditBlocked;
  const themes = isDebit ? DEBIT_THEMES : CREDIT_THEMES;
  const available = Math.max(0, account.creditLimitCents - account.creditUsedCents);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="rise font-display text-[34px] uppercase leading-none">
        Meus <span className="text-[var(--accent-text)]">cartões</span>
      </h2>

      <div
        className="rise grid grid-cols-2 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
        role="tablist"
        aria-label="Cartões físicos ou digitais"
        style={{ animationDelay: "20ms" }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === "fisicos"}
          onClick={() => onView("fisicos")}
          className={`flex items-center justify-center gap-2 rounded-full py-2.5 font-extrabold uppercase tracking-wide transition ${
            view === "fisicos"
              ? "bg-[var(--text)] text-[var(--bg)]"
              : "text-[var(--dim)]"
          }`}
        >
          <CreditCard size={17} /> Físicos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "digitais"}
          onClick={() => onView("digitais")}
          className={`flex items-center justify-center gap-2 rounded-full py-2.5 font-extrabold uppercase tracking-wide transition ${
            view === "digitais"
              ? "bg-[#1e6656] text-[#f2c14e]"
              : "text-[var(--dim)]"
          }`}
        >
          <Smartphone size={17} /> Digitais
          {digitalCards.length > 0 && (
            <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--on-accent)]">
              {digitalCards.length}
            </span>
          )}
        </button>
      </div>

      {view === "digitais" ? (
        <DigitalCardsSection
          account={account}
          digitalCards={digitalCards}
          onCreate={onCreateDigital}
          onEdit={onEditDigital}
          onUse={onUseDigital}
          onToggleBlocked={onToggleDigitalBlocked}
          onRegenerate={onRegenerateDigital}
          onDelete={onDeleteDigital}
          onCopy={onCopyDigital}
        />
      ) : (
        <>
      <div
        className="rise inline-flex self-start rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
        role="tablist"
        aria-label="Tipo de cartão"
        style={{ animationDelay: "40ms" }}
      >
        {(["debito", "credito"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => {
              setKind(k);
              setFlipped(false);
            }}
            className={`rounded-full px-6 py-2.5 font-extrabold uppercase tracking-wide transition ${
              kind === k
                ? k === "debito"
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--orange)] text-[var(--on-orange)]"
                : "text-[var(--dim)]"
            }`}
          >
            {k === "debito" ? "Débito" : "Crédito"}
          </button>
        ))}
      </div>

      <div className="rise" style={{ animationDelay: "80ms" }}>
        <BankCard
          kind={kind}
          theme={theme}
          holder={account.holderName}
          blocked={blocked}
          showNumber={showNumber}
          flipped={flipped}
        />
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--surface)] py-3 font-bold"
          >
            <RefreshCw size={17} /> Virar cartão
          </button>
          <button
            type="button"
            aria-pressed={showNumber}
            onClick={() => setShowNumber((v) => !v)}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--surface)] py-3 font-bold"
          >
            {showNumber ? <EyeOff size={17} /> : <Eye size={17} />}
            {showNumber ? "Ocultar número" : "Mostrar número"}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-[var(--dim)]">
          Número e CVV ilustrativos do conceito CaboomBank.
        </p>
      </div>

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "120ms" }}>
        <p className="font-mono2 text-[11px] uppercase tracking-[0.2em] text-[var(--dim)]">
          Cor do {isDebit ? "débito" : "crédito"}
        </p>
        <div className="mt-3 flex items-center gap-4">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-label={`Cor ${t.name}`}
              aria-pressed={theme === t.id}
              onClick={() => onTheme(kind, t.id)}
              className={`h-11 w-11 rounded-full outline outline-1 outline-offset-4 outline-[var(--border)] transition active:scale-95 ${
                theme === t.id ? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : ""
              }`}
              style={{ background: t.swatch }}
            />
          ))}
          <span className="font-bold">
            {themes.find((t) => t.id === theme)?.name ?? ""}
          </span>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-2)]">
              {blocked ? <Lock size={19} /> : <Unlock size={19} />}
            </span>
            <div>
              <p className="font-bold">{blocked ? "Cartão bloqueado" : "Bloquear cartão"}</p>
              <p className="text-sm text-[var(--dim)]">
                {blocked
                  ? "Desbloqueia quando quiser usar."
                  : "Perdeu o cartão? Bloqueia na hora."}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={blocked}
            aria-label={`Bloquear cartão de ${isDebit ? "débito" : "crédito"}`}
            onClick={() => onBlocked(kind, !blocked)}
            className={`relative h-8 w-14 flex-none rounded-full transition ${
              blocked ? "bg-[var(--danger)]" : "bg-[var(--surface-2)]"
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${
                blocked ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>
      </section>

      {isDebit ? (
        <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "160ms" }}>
          <p className="font-mono2 text-[11px] uppercase tracking-[0.2em] text-[var(--dim)]">
            Saldo + cheque especial no débito
          </p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            {brl(spendableCents(account))}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Saldo {brl(account.balanceCents)} · cheque especial de{" "}
            {brl(account.overdraftLimitCents)}
            {overdraftUsedCents(account) > 0
              ? ` (${brl(overdraftUsedCents(account))} em uso)`
              : ""}
          </p>
          <button
            type="button"
            onClick={() => onSheet("pix")}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98]"
          >
            <Zap size={18} /> Fazer Pix
          </button>
        </section>
      ) : (
        <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "160ms" }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono2 text-[11px] uppercase tracking-[0.2em] text-[var(--dim)]">
                Fatura atual
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight text-[var(--orange)]">
                {brl(account.creditUsedCents)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono2 text-[11px] uppercase tracking-[0.2em] text-[var(--dim)]">
                Disponível
              </p>
              <p className="mt-1 text-xl font-extrabold">{brl(available)}</p>
            </div>
          </div>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              onClick={() => onSheet("credit")}
              className="flex-1 rounded-full bg-[var(--orange)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-orange)] active:scale-[0.98]"
            >
              Registrar compra
            </button>
            <button
              type="button"
              onClick={() => onSheet("invoice")}
              disabled={account.creditUsedCents <= 0}
              className="flex-1 rounded-full bg-[var(--surface-2)] py-3 font-extrabold uppercase tracking-wide active:scale-[0.98] disabled:opacity-35"
            >
              Pagar fatura
            </button>
          </div>
          {isOwner && (
          <div className="mt-6 border-t border-[var(--border)] pt-5">
            <MoneyField label="Limite do cartão" cents={limitInput} onChange={setLimitInput} />
            <FormError message={formError} />
            <button
              type="button"
              disabled={limitPending || limitInput === account.creditLimitCents}
              onClick={() => onLimit(limitInput)}
              className="mt-3 w-full rounded-full border border-[var(--border)] py-3 font-extrabold uppercase tracking-wide active:scale-[0.98] disabled:opacity-35"
            >
              {limitPending ? "Ajustando…" : "Ajustar limite"}
            </button>
          </div>
          )}
        </section>
      )}
        </>
      )}
    </div>
  );
}

/* ---------------- digital cards ---------------- */

function DigitalCardsSection({
  account,
  digitalCards,
  onCreate,
  onEdit,
  onUse,
  onToggleBlocked,
  onRegenerate,
  onDelete,
  onCopy,
}: {
  account: Account;
  digitalCards: DigitalCard[];
  onCreate: () => void;
  onEdit: (card: DigitalCard) => void;
  onUse: (card: DigitalCard) => void;
  onToggleBlocked: (card: DigitalCard) => void;
  onRegenerate: (card: DigitalCard) => void;
  onDelete: (card: DigitalCard) => void;
  onCopy: (card: DigitalCard) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <section className="rise rounded-3xl border border-[#1e6656] bg-[#17453d] p-5" style={{ animationDelay: "40ms" }}>
        <p className="flex items-center gap-2 font-display text-xl uppercase tracking-wide text-[#faf6ea]">
          <Smartphone size={20} className="text-[var(--accent-text)]" />
          Cartão digital
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[#bfe0d4]">
          Um número só pra compras online, sem expor o cartão físico. Cria um
          pra cada uso — streaming, loja, anúncio — com limite próprio. Vazou?
          Bloqueia, gera número novo ou exclui na hora.
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3.5 font-extrabold uppercase tracking-wide text-[var(--on-accent)] transition active:scale-[0.98]"
        >
          <Plus size={19} /> Criar cartão digital
        </button>
      </section>

      {digitalCards.length === 0 ? (
        <div className="rise rounded-3xl border border-dashed border-[var(--border)] p-8 text-center" style={{ animationDelay: "80ms" }}>
          <Smartphone size={30} className="mx-auto text-[var(--dim)]" />
          <p className="mt-3 font-bold">Nenhum cartão digital ainda</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Cria o primeiro e já sai comprando online com segurança.
          </p>
        </div>
      ) : (
        digitalCards.map((card, i) => (
          <DigitalCardItem
            key={card.id}
            card={card}
            holder={account.holderName}
            delay={80 + i * 50}
            onEdit={() => onEdit(card)}
            onUse={() => onUse(card)}
            onToggleBlocked={() => onToggleBlocked(card)}
            onRegenerate={() => onRegenerate(card)}
            onDelete={() => onDelete(card)}
            onCopy={() => onCopy(card)}
          />
        ))
      )}
    </div>
  );
}

function DigitalCardItem({
  card,
  holder,
  delay,
  onEdit,
  onUse,
  onToggleBlocked,
  onRegenerate,
  onDelete,
  onCopy,
}: {
  card: DigitalCard;
  holder: string;
  delay: number;
  onEdit: () => void;
  onUse: () => void;
  onToggleBlocked: () => void;
  onRegenerate: () => void;
  onDelete: () => void;
  onCopy: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const [showNumber, setShowNumber] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const usedPct =
    card.limitCents > 0
      ? Math.min(100, (card.spentCents / card.limitCents) * 100)
      : 0;
  return (
    <section
      className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4"
      style={{ animationDelay: `${delay}ms` }}
      aria-label={`Cartão digital ${card.nickname}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <p className="min-w-0 truncate text-lg font-extrabold">{card.nickname}</p>
        <span
          className={`flex-none rounded-full px-3 py-1 font-mono2 text-[11px] uppercase tracking-[0.14em] ${
            card.blocked
              ? "bg-[#ff4d4d1a] text-[var(--error-text)]"
              : "bg-[var(--surface-2)] text-[var(--dim)]"
          }`}
        >
          {card.blocked
            ? "Bloqueado"
            : card.kind === "credito"
              ? "Crédito online"
              : "Débito online"}
        </span>
      </div>

      <BankCard
        kind={card.kind}
        theme={card.theme}
        holder={holder}
        blocked={card.blocked}
        showNumber={showNumber}
        flipped={flipped}
        digital={card}
      />

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          aria-label={`Virar cartão digital ${card.nickname}`}
          onClick={() => setFlipped((v) => !v)}
          className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-2)] py-2.5 text-sm font-bold"
        >
          <RefreshCw size={15} /> Virar
        </button>
        <button
          type="button"
          aria-pressed={showNumber}
          aria-label={`${showNumber ? "Ocultar" : "Mostrar"} número do cartão digital ${card.nickname}`}
          onClick={() => setShowNumber((v) => !v)}
          className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-2)] py-2.5 text-sm font-bold"
        >
          {showNumber ? <EyeOff size={15} /> : <Eye size={15} />}
          {showNumber ? "Ocultar" : "Número"}
        </button>
        <button
          type="button"
          aria-label={`Copiar número do cartão digital ${card.nickname}`}
          onClick={onCopy}
          className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-2)] py-2.5 text-sm font-bold"
        >
          <Copy size={15} /> Copiar
        </button>
      </div>

      <div className="mt-4 px-1">
        {card.limitCents > 0 ? (
          <>
            <div
              className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"
              role="progressbar"
              aria-label={`Limite usado do cartão ${card.nickname}`}
              aria-valuenow={Math.round(usedPct)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[var(--accent-text)] transition-all"
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-[var(--dim)]">
              Gastou{" "}
              <span className="font-bold text-[var(--text)]">{brl(card.spentCents)}</span>{" "}
              de {brl(card.limitCents)} · restam{" "}
              <span className="font-bold text-[var(--text)]">
                {brl(Math.max(0, card.limitCents - card.spentCents))}
              </span>
            </p>
          </>
        ) : (
          <p className="text-sm text-[var(--dim)]">
            Sem limite próprio · já gastou{" "}
            <span className="font-bold text-[var(--text)]">{brl(card.spentCents)}</span>
            {card.kind === "credito"
              ? " na fatura do crédito."
              : " direto do saldo."}
          </p>
        )}
      </div>

      <button
        type="button"
        aria-label={`Comprar online com o cartão digital ${card.nickname}`}
        onClick={onUse}
        disabled={card.blocked}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] transition active:scale-[0.98] disabled:opacity-35"
      >
        <ShoppingCart size={17} />
        {card.blocked ? "Cartão bloqueado" : "Comprar online"}
      </button>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border)] px-1 pt-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-2)]">
            {card.blocked ? <Lock size={17} /> : <Unlock size={17} />}
          </span>
          <span className="font-bold">{card.blocked ? "Bloqueado" : "Bloquear"}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={card.blocked}
          aria-label={`Bloquear cartão digital ${card.nickname}`}
          onClick={onToggleBlocked}
          className={`relative h-8 w-14 flex-none rounded-full transition ${
            card.blocked ? "bg-[var(--danger)]" : "bg-[var(--surface-2)]"
          }`}
        >
          <span
            className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${
              card.blocked ? "left-7" : "left-1"
            }`}
          />
        </button>
      </div>

      {confirmRegen ? (
        <div className="mt-3 rounded-2xl bg-[var(--surface-2)] p-3">
          <p className="text-sm font-semibold">
            Gerar número novo? O número e o CVV atuais param de valer.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              aria-label={`Confirmar novo número do cartão ${card.nickname}`}
              onClick={() => {
                setConfirmRegen(false);
                setShowNumber(true);
                onRegenerate();
              }}
              className="flex-1 rounded-full bg-[var(--accent)] py-2.5 font-extrabold uppercase tracking-wide text-[var(--on-accent)]"
            >
              Gerar novo
            </button>
            <button
              type="button"
              onClick={() => setConfirmRegen(false)}
              className="flex-1 rounded-full bg-[var(--surface)] py-2.5 font-extrabold uppercase tracking-wide"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : confirmDelete ? (
        <div className="mt-3 rounded-2xl bg-[#ff4d4d14] p-3">
          <p className="text-sm font-semibold">
            Excluir o cartão "{card.nickname}" pra sempre? As compras dele
            continuam no extrato.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              aria-label={`Confirmar exclusão do cartão ${card.nickname}`}
              onClick={onDelete}
              className="flex-1 rounded-full bg-[var(--danger)] py-2.5 font-extrabold uppercase tracking-wide text-white"
            >
              Sim, excluir
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="flex-1 rounded-full bg-[var(--surface-2)] py-2.5 font-extrabold uppercase tracking-wide"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            aria-label={`Editar cartão digital ${card.nickname}`}
            onClick={onEdit}
            className="flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] py-2.5 text-sm font-bold"
          >
            <Pencil size={15} /> Editar
          </button>
          <button
            type="button"
            aria-label={`Gerar novo número do cartão digital ${card.nickname}`}
            onClick={() => setConfirmRegen(true)}
            className="flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] py-2.5 text-sm font-bold"
          >
            <RefreshCw size={15} /> Novo nº
          </button>
          <button
            type="button"
            aria-label={`Excluir cartão digital ${card.nickname}`}
            onClick={() => setConfirmDelete(true)}
            className="flex items-center justify-center gap-1.5 rounded-full border border-[#ff4d4d55] py-2.5 text-sm font-bold text-[var(--error-text)]"
          >
            <Trash2 size={15} /> Excluir
          </button>
        </div>
      )}
    </section>
  );
}

/* ---------------- poupança · empréstimos · shopping ---------------- */

function ScreenHeader({
  title,
  accent,
  onBack,
}: {
  title: ReactNode;
  accent?: string;
  onBack: () => void;
}) {
  return (
    <div className="rise flex items-center gap-3">
      <button
        type="button"
        aria-label="Voltar pro início"
        onClick={onBack}
        className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[var(--surface)] text-[var(--dim)] transition active:scale-95"
      >
        <ArrowLeft size={19} />
      </button>
      <h2 className="font-display text-[32px] uppercase leading-none">
        {title}
        {accent && <span className="text-[var(--accent-text)]"> {accent}</span>}
      </h2>
    </div>
  );
}

function PoupancaScreen({
  account,
  settings,
  transactions,
  hideBalance,
  onBack,
  onNotice,
}: {
  account: Account;
  settings: Settings;
  transactions: Tx[];
  hideBalance: boolean;
  onBack: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const rateLabel = fmtPct(settings.savingsMonthlyRateBps);
  const [mode, setMode] = useState<"guardar" | "resgatar">("guardar");
  const [amount, setAmount] = useState(0);
  const [simAmount, setSimAmount] = useState(100_000);
  const [simMonths, setSimMonths] = useState(12);
  const [error, setError] = useState("");
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["state"] });
  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : "Algo deu errado. Tenta de novo.");

  const deposit = useMutation({
    mutationFn: (amountCents: number) => api.savingsDeposit({ amountCents }),
    onSuccess: () => {
      setError("");
      setAmount(0);
      onNotice(`Guardado! Agora rende ${rateLabel} ao mês.`);
      void invalidate();
    },
    onError: fail,
  });
  const withdraw = useMutation({
    mutationFn: (amountCents: number) => api.savingsWithdraw({ amountCents }),
    onSuccess: () => {
      setError("");
      setAmount(0);
      onNotice("Resgate feito! Caiu na conta.");
      void invalidate();
    },
    onError: fail,
  });
  const collect = useMutation({
    mutationFn: () => api.collectSavingsYield({}),
    onSuccess: () => {
      setError("");
      onNotice("Rendimento creditado na poupança!");
      void invalidate();
    },
    onError: fail,
  });
  const pending = deposit.isPending || withdraw.isPending || collect.isPending;

  const totalNow =
    account.savingsBalanceCents + account.savingsPendingYieldCents;
  const totalYield =
    account.savingsYieldCents + account.savingsPendingYieldCents;
  const simTotal = Math.round(
    simAmount * Math.pow(1 + settings.savingsMonthlyRateBps / 10_000, simMonths),
  );
  const history = transactions.filter((t) =>
    ["savings_deposit", "savings_withdraw", "savings_yield"].includes(t.kind),
  );

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="Poupança" onBack={onBack} />

      <section className="rise relative overflow-hidden rounded-3xl bg-[var(--accent)] p-5 text-[var(--on-accent)]" style={{ animationDelay: "40ms" }}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full opacity-25"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, #e0442e 0deg 7deg, transparent 7deg 16deg)",
            maskImage: "radial-gradient(circle, #000 0 58%, transparent 72%)",
            WebkitMaskImage:
              "radial-gradient(circle, #000 0 58%, transparent 72%)",
          }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 font-mono2 text-[11px] font-semibold uppercase tracking-[0.2em]">
            <PiggyBank size={16} /> Guardado na poupança
          </p>
          <span className="rounded-full bg-[var(--on-accent)] px-3 py-1 font-mono2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
            {rateLabel} ao mês
          </span>
        </div>
        <p className="relative mt-2 text-[42px] font-extrabold leading-none tracking-tight">
          {hideBalance ? "R$ ••••••" : brl(totalNow)}
        </p>
        <div className="relative mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-black/10 p-3">
            <p className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
              Já rendeu no total
            </p>
            <p className="mt-0.5 text-lg font-extrabold">
              {hideBalance ? "••••" : `+ ${brl(totalYield)}`}
            </p>
          </div>
          <div className="rounded-2xl bg-black/10 p-3">
            <p className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
              Rendimento a creditar
            </p>
            <p className="mt-0.5 text-lg font-extrabold">
              {hideBalance
                ? "••••"
                : `+ ${brl(account.savingsPendingYieldCents)}`}
            </p>
          </div>
        </div>
        {account.savingsPendingYieldCents > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={() => collect.mutate()}
            className="relative mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--on-accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--accent-text)] transition active:scale-[0.98] disabled:opacity-40"
          >
            <TrendingUp size={17} />
            {collect.isPending
              ? "Creditando…"
              : `Creditar ${brl(account.savingsPendingYieldCents)} de rendimento`}
          </button>
        )}
        <p className="relative mt-3 text-sm font-semibold opacity-75">
          Rende {rateLabel} ao mês sobre o que estiver guardado, todo dia um
          pouquinho.
          Resgata quando quiser, sem taxa.
        </p>
      </section>

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "80ms" }}>
        <div
          className="grid grid-cols-2 rounded-full border border-[var(--border)] bg-[var(--bg)] p-1"
          role="tablist"
          aria-label="Guardar ou resgatar"
        >
          {(["guardar", "resgatar"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError("");
              }}
              className={`rounded-full py-2.5 font-extrabold uppercase tracking-wide transition ${
                mode === m
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "text-[var(--dim)]"
              }`}
            >
              {m === "guardar" ? "Guardar" : "Resgatar"}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm text-[var(--dim)]">
          {mode === "guardar"
            ? `Saldo em conta: ${hideBalance ? "••••" : brl(account.balanceCents)}`
            : `Na poupança: ${hideBalance ? "••••" : brl(totalNow)}`}
        </p>
        <div className="mt-3">
          <MoneyField
            label={mode === "guardar" ? "Quanto guardar" : "Quanto resgatar"}
            cents={amount}
            onChange={setAmount}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[10_000, 50_000, 100_000, 500_000].map((v) => (
            <button
              key={v}
              type="button"
              aria-label={`${mode === "guardar" ? "Guardar" : "Resgatar"} ${brl(v)}`}
              onClick={() => setAmount(v)}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                amount === v
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface-2)] text-[var(--dim)]"
              }`}
            >
              {brl(v)}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              setAmount(
                mode === "guardar"
                  ? Math.max(0, account.balanceCents)
                  : totalNow,
              )
            }
            className="rounded-full bg-[var(--surface-2)] px-3.5 py-2 text-sm font-extrabold text-[var(--dim)] transition active:scale-[0.97]"
          >
            Tudo
          </button>
        </div>
        <div className="mt-4">
          <FormError message={error} />
        </div>
        <PrimaryButton
          disabled={pending}
          onClick={() => {
            if (amount <= 0) {
              setError("Informe um valor maior que zero.");
              return;
            }
            setError("");
            if (mode === "guardar") deposit.mutate(amount);
            else withdraw.mutate(amount);
          }}
        >
          {pending
            ? mode === "guardar"
              ? "Guardando…"
              : "Resgatando…"
            : mode === "guardar"
              ? `Guardar ${amount > 0 ? brl(amount) : ""} na poupança`
              : `Resgatar ${amount > 0 ? brl(amount) : ""} pra conta`}
        </PrimaryButton>
      </section>

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "120ms" }}>
        <h3 className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
          <TrendingUp size={19} className="text-[var(--accent-text)]" /> Quanto
          rende?
        </h3>
        <div className="mt-4">
          <MoneyField label="Se guardar" cents={simAmount} onChange={setSimAmount} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[1, 3, 6, 12, 24].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={simMonths === m}
              onClick={() => setSimMonths(m)}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                simMonths === m
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface-2)] text-[var(--dim)]"
              }`}
            >
              {m} {m === 1 ? "mês" : "meses"}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-end justify-between gap-3 rounded-2xl bg-[var(--surface-2)] p-4">
          <div>
            <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-[var(--dim)]">
              Em {simMonths} {simMonths === 1 ? "mês" : "meses"} vira
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-[var(--accent-text)]">
              {brl(simTotal)}
            </p>
          </div>
          <p className="text-right text-sm font-semibold text-[var(--dim)]">
            + {brl(simTotal - simAmount)}
            <span className="block text-xs">de rendimento</span>
          </p>
        </div>
      </section>

      <section className="rise" style={{ animationDelay: "160ms" }}>
        <h3 className="mb-1 font-display text-xl uppercase tracking-wide">
          Movimentações da poupança
        </h3>
        {history.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center">
            <PiggyBank size={28} className="mx-auto text-[var(--dim)]" />
            <p className="mt-3 font-bold">Nada guardado ainda</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Guarda o primeiro valor e os {rateLabel} ao mês começam a
              trabalhar.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {history.slice(0, 10).map((tx) => (
              <TxRow key={tx.id} tx={tx} hideAmounts={hideBalance} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const LOAN_MONTH_OPTIONS = [3, 6, 12, 18, 24, 36] as const;
type LoanMonths = (typeof LOAN_MONTH_OPTIONS)[number];

function loanInstallment(
  principalCents: number,
  months: number,
  loanAnnualRateBps: number,
): number {
  // Juros definidos no Admin (ao ano), mesma conta do servidor.
  const i = Math.pow(1 + loanAnnualRateBps / 10_000, 1 / 12) - 1;
  if (i <= 0) return Math.round(principalCents / months);
  return Math.round((principalCents * i) / (1 - Math.pow(1 + i, -months)));
}

function EmprestimosScreen({
  account,
  settings,
  loans,
  onBack,
  onNotice,
}: {
  account: Account;
  settings: Settings;
  loans: Loan[];
  onBack: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState(500_000);
  const [months, setMonths] = useState<LoanMonths>(12);
  const [purpose, setPurpose] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmPayoffId, setConfirmPayoffId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["state"] });
  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : "Algo deu errado. Tenta de novo.");

  const take = useMutation({
    mutationFn: (args: {
      amountCents: number;
      months: LoanMonths;
      purpose: string;
    }) => api.takeLoan(args),
    onSuccess: () => {
      setError("");
      setConfirming(false);
      setPurpose("");
      onNotice("Empréstimo na conta! Boa, patrão.");
      void invalidate();
    },
    onError: fail,
  });
  const pay = useMutation({
    mutationFn: (args: { id: number; payoff: boolean }) =>
      api.payLoanInstallment(args),
    onSuccess: (_data, args) => {
      setError("");
      setConfirmPayoffId(null);
      onNotice(args.payoff ? "Empréstimo quitado!" : "Parcela paga!");
      void invalidate();
    },
    onError: fail,
  });

  const installment = loanInstallment(amount, months, settings.loanAnnualRateBps);
  const total = installment * months;
  const active = loans.filter((l) => l.status === "ativo");
  const settled = loans.filter((l) => l.status === "quitado");

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="Empréstimos" onBack={onBack} />

      <section className="rise relative overflow-hidden rounded-3xl bg-[var(--orange)] p-5 text-[var(--on-orange)]" style={{ animationDelay: "40ms" }}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full opacity-30"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, #eab543 0deg 7deg, transparent 7deg 16deg)",
            maskImage: "radial-gradient(circle, #000 0 58%, transparent 72%)",
            WebkitMaskImage:
              "radial-gradient(circle, #000 0 58%, transparent 72%)",
          }}
        />
        <p className="relative flex items-center gap-2 font-mono2 text-[11px] font-semibold uppercase tracking-[0.2em]">
          <HandCoins size={16} /> Pré-aprovado pra você
        </p>
        <p className="relative mt-2 text-[42px] font-extrabold leading-none tracking-tight">
          até {brl(settings.loanMaxCents)}
        </p>
        <p className="relative mt-2 max-w-sm text-sm font-semibold opacity-90">
          Cai na conta na hora da contratação. Juros de{" "}
          {fmtPct(settings.loanAnnualRateBps)} ao ano (
          {loanMonthlyPct(settings.loanAnnualRateBps)} ao mês), parcela fixa,
          sem pegadinha: você vê o total antes de fechar.
        </p>
      </section>

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "80ms" }}>
        <h3 className="font-display text-lg uppercase tracking-wide">
          Simular e contratar
        </h3>
        <div className="mt-4">
          <MoneyField
            label="Quanto você quer pegar"
            cents={amount}
            onChange={(v) => {
              setAmount(v);
              setConfirming(false);
            }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[100_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000]
            .filter((v) => v <= settings.loanMaxCents)
            .map(
            (v) => (
              <button
                key={v}
                type="button"
                aria-pressed={amount === v}
                onClick={() => {
                  setAmount(v);
                  setConfirming(false);
                }}
                className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                  amount === v
                    ? "bg-[var(--orange)] text-[var(--on-orange)]"
                    : "bg-[var(--surface-2)] text-[var(--dim)]"
                }`}
              >
                {brl(v)}
              </button>
            ),
          )}
        </div>
        <p className="mt-5 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
          Em quantas parcelas
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {LOAN_MONTH_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={months === m}
              onClick={() => {
                setMonths(m);
                setConfirming(false);
              }}
              className={`rounded-full px-4 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                months === m
                  ? "bg-[var(--orange)] text-[var(--on-orange)]"
                  : "bg-[var(--surface-2)] text-[var(--dim)]"
              }`}
            >
              {m}x
            </button>
          ))}
        </div>
        <div className="mt-4">
          <TextField
            label="Pra quê é? (opcional)"
            value={purpose}
            onChange={setPurpose}
            placeholder="Ex.: estoque da loja, moto, reforma…"
            fieldProps={{ ...FIELDS.takeLoan.purpose }}
          />
        </div>

        <dl className="mt-5 divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface-2)] px-4 py-1">
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-sm text-[var(--dim)]">Você recebe na conta</dt>
            <dd className="font-extrabold text-[var(--accent-text)]">{brl(amount)}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-sm text-[var(--dim)]">Parcela fixa</dt>
            <dd className="font-extrabold">
              {months}x de {brl(installment)}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-sm text-[var(--dim)]">Total que você paga</dt>
            <dd className="font-extrabold">{brl(total)}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-sm text-[var(--dim)]">Juros no total</dt>
            <dd className="font-extrabold text-[var(--orange)]">
              {brl(Math.max(0, total - amount))}
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <FormError message={error} />
        </div>

        {confirming ? (
          <div className="mt-2 rounded-2xl border border-[var(--orange)]/50 bg-[var(--orange-tint)] p-4">
            <p className="font-semibold">
              Fechar {brl(amount)} em {months}x de {brl(installment)}? O valor
              cai na sua conta agora (saldo atual {brl(account.balanceCents)}).
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={take.isPending}
                onClick={() =>
                  take.mutate({
                    amountCents: amount,
                    months,
                    purpose: purpose.trim(),
                  })
                }
                className="flex-1 rounded-full bg-[var(--orange)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-orange)] transition active:scale-[0.98] disabled:opacity-40"
              >
                {take.isPending ? "Contratando…" : "Sim, contratar"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-full bg-[var(--surface-2)] py-3 font-extrabold uppercase tracking-wide transition active:scale-[0.98]"
              >
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <PrimaryButton
            orange
            disabled={take.isPending}
            onClick={() => {
              if (amount < 10_000) {
                setError("Empréstimo mínimo de R$ 100,00.");
                return;
              }
              if (amount > settings.loanMaxCents) {
                setError(
                  `Seu pré-aprovado é de até ${brl(settings.loanMaxCents)}.`,
                );
                return;
              }
              setError("");
              setConfirming(true);
            }}
          >
            Contratar {brl(amount)}
          </PrimaryButton>
        )}
      </section>

      {active.length > 0 && (
        <section className="rise flex flex-col gap-3" style={{ animationDelay: "120ms" }}>
          <h3 className="font-display text-xl uppercase tracking-wide">
            Meus empréstimos
          </h3>
          {active.map((loan) => {
            const remaining = loan.totalCents - loan.paidCents;
            const next = Math.min(loan.installmentCents, remaining);
            const pct = Math.min(
              100,
              (loan.paidCents / loan.totalCents) * 100,
            );
            return (
              <article
                key={loan.id}
                className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5"
                aria-label={`Empréstimo ${loan.purpose || brl(loan.principalCents)}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-extrabold">
                      {loan.purpose || "Empréstimo CaboomBank"}
                    </p>
                    <p className="text-sm text-[var(--dim)]">
                      Pegou {brl(loan.principalCents)} · {txDate(loan.createdAt)}{" "}
                      · juros {fmtPct(loan.monthlyRateBps)} ao mês
                    </p>
                  </div>
                  <span className="flex-none rounded-full bg-[var(--orange-tint)] px-3 py-1 font-mono2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--orange)]">
                    Ativo
                  </span>
                </div>
                <div
                  className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"
                  role="progressbar"
                  aria-label="Empréstimo pago"
                  aria-valuenow={Math.round(pct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-[var(--orange)] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  {loan.paidInstallments}/{loan.months} parcelas pagas · já
                  pagou{" "}
                  <span className="font-bold text-[var(--text)]">
                    {brl(loan.paidCents)}
                  </span>{" "}
                  · faltam{" "}
                  <span className="font-bold text-[var(--text)]">
                    {brl(remaining)}
                  </span>
                </p>
                {confirmPayoffId === loan.id ? (
                  <div className="mt-4 rounded-2xl bg-[var(--surface-2)] p-3">
                    <p className="text-sm font-semibold">
                      Quitar tudo agora por {brl(remaining)}? Sai do saldo
                      (saldo + cheque especial: {brl(spendableCents(account))}).
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={pay.isPending}
                        onClick={() => pay.mutate({ id: loan.id, payoff: true })}
                        className="flex-1 rounded-full bg-[var(--orange)] py-2.5 font-extrabold uppercase tracking-wide text-[var(--on-orange)] transition active:scale-[0.98] disabled:opacity-40"
                      >
                        {pay.isPending ? "Quitando…" : "Sim, quitar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPayoffId(null)}
                        className="flex-1 rounded-full bg-[var(--surface)] py-2.5 font-extrabold uppercase tracking-wide transition active:scale-[0.98]"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      aria-label={`Pagar parcela de ${brl(next)} do empréstimo ${loan.purpose || loan.id}`}
                      disabled={pay.isPending}
                      onClick={() => pay.mutate({ id: loan.id, payoff: false })}
                      className="flex-1 rounded-full bg-[var(--orange)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-orange)] transition active:scale-[0.98] disabled:opacity-40"
                    >
                      {pay.isPending
                        ? "Pagando…"
                        : `Pagar parcela · ${brl(next)}`}
                    </button>
                    <button
                      type="button"
                      aria-label={`Quitar empréstimo ${loan.purpose || loan.id}`}
                      onClick={() => setConfirmPayoffId(loan.id)}
                      className="rounded-full border border-[var(--border)] px-5 py-3 font-extrabold uppercase tracking-wide transition active:scale-[0.98]"
                    >
                      Quitar
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {settled.length > 0 && (
        <section className="rise" style={{ animationDelay: "160ms" }}>
          <h3 className="mb-3 font-display text-xl uppercase tracking-wide">
            Quitados
          </h3>
          <ul className="flex flex-col gap-2">
            {settled.map((loan) => (
              <li
                key={loan.id}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                  <Check size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    {loan.purpose || "Empréstimo CaboomBank"}
                  </span>
                  <span className="block text-sm text-[var(--dim)]">
                    {brl(loan.principalCents)} em {loan.months}x · quitado
                  </span>
                </span>
                <span className="font-mono2 text-sm font-semibold text-[var(--accent-text)]">
                  {brl(loan.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ShoppingScreen({
  account,
  products,
  orders,
  onBack,
  onNotice,
}: {
  account: Account;
  products: Product[];
  orders: Order[];
  onBack: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState("Todos");
  const [selected, setSelected] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [payment, setPayment] = useState<"saldo" | "credito">("saldo");
  const [error, setError] = useState("");

  const buy = useMutation({
    mutationFn: (args: {
      productId: string;
      quantity: number;
      paymentMethod: "saldo" | "credito";
    }) => api.buyProduct(args),
    onSuccess: (_data, args) => {
      const product = products.find((p) => p.id === args.productId);
      const cashback = product
        ? Math.round(
            (product.priceCents * args.quantity * product.cashbackBps) /
              10_000,
          )
        : 0;
      setSelected(null);
      setError("");
      onNotice(
        cashback > 0
          ? `Pedido confirmado! ${brl(cashback)} de cashback caiu na conta.`
          : "Pedido confirmado!",
      );
      void queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Algo deu errado. Tenta de novo."),
  });

  const activeProducts = products.filter((p) => p.active);
  const categories = [
    "Todos",
    ...Array.from(new Set(activeProducts.map((p) => p.category))),
  ];
  const visible =
    category === "Todos"
      ? activeProducts
      : activeProducts.filter((p) => p.category === category);
  const maxCashbackBps = activeProducts.reduce(
    (max, p) => Math.max(max, p.cashbackBps),
    0,
  );
  const creditAvailable = Math.max(
    0,
    account.creditLimitCents - account.creditUsedCents,
  );
  const totalCashback = orders.reduce((s, o) => s + o.cashbackCents, 0);

  const openProduct = (product: Product) => {
    setSelected(product);
    setQuantity(1);
    setPayment("saldo");
    setError("");
  };

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="Caboom" accent="Shopping" onBack={onBack} />

      <section className="rise relative overflow-hidden rounded-3xl border border-[#1e6656] bg-[#17453d] p-5" style={{ animationDelay: "40ms" }}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full opacity-30"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, #eab543 0deg 7deg, transparent 7deg 16deg)",
            maskImage: "radial-gradient(circle, #000 0 58%, transparent 72%)",
            WebkitMaskImage:
              "radial-gradient(circle, #000 0 58%, transparent 72%)",
          }}
        />
        <p className="relative flex items-center gap-2 font-mono2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#bfe0d4]">
          <BadgePercent size={16} className="text-[var(--accent-text)]" /> até{" "}
          {fmtPct(maxCashbackBps)} de cashback
        </p>
        <p className="relative mt-2 font-display text-[34px] uppercase leading-[0.95] text-[#faf6ea]">
          Comprou,
          <br />
          <span className="text-[var(--accent-text)]">voltou pra conta.</span>
        </p>
        <p className="relative mt-2 max-w-sm text-sm font-semibold text-[#bfe0d4]">
          Streetwear da casa pagando com saldo ou crédito. O cashback cai na
          conta na hora da compra.
          {totalCashback > 0 &&
            ` Você já ganhou ${brl(totalCashback)} de volta.`}
        </p>
      </section>

      <div className="rise flex flex-wrap gap-2" style={{ animationDelay: "80ms" }}>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-4 py-2 text-sm font-extrabold uppercase tracking-wide transition active:scale-[0.97] ${
              category === c
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <section
        className="rise grid grid-cols-2 gap-3"
        style={{ animationDelay: "120ms" }}
        aria-label="Produtos do Shopping"
      >
        {visible.map((product) => (
          <button
            key={product.id}
            type="button"
            aria-label={`Comprar ${product.name} por ${brl(product.priceCents)}`}
            onClick={() => openProduct(product)}
            className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] text-left transition active:scale-[0.99]"
          >
            <span className="relative block">
              {PRODUCT_IMAGES[product.imageKey] ? (
                <img
                  src={PRODUCT_IMAGES[product.imageKey]}
                  alt={product.name}
                  className="aspect-[4/5] w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="flex aspect-[4/5] w-full items-center justify-center bg-[var(--surface-2)] text-[var(--dim)]">
                  <ShoppingBag size={40} />
                </span>
              )}
              {product.tag && (
                <span className="absolute left-2.5 top-2.5 rounded-full bg-[var(--orange)] px-2.5 py-1 font-mono2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--on-orange)]">
                  {product.tag}
                </span>
              )}
              <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[var(--accent)] px-2.5 py-1 font-mono2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--on-accent)]">
                {fmtPct(product.cashbackBps)} de volta
              </span>
            </span>
            <span className="block p-3.5">
              <span className="block font-mono2 text-[10px] uppercase tracking-[0.16em] text-[var(--dim)]">
                {product.category}
              </span>
              <span className="mt-0.5 block font-bold leading-snug">
                {product.name}
              </span>
              <span className="mt-1.5 block text-lg font-extrabold tracking-tight">
                {brl(product.priceCents)}
              </span>
              <span className="block text-xs text-[var(--dim)]">
                ou 10x de {brl(Math.round(product.priceCents / 10))} no
                crédito
              </span>
            </span>
          </button>
        ))}
      </section>

      <section className="rise" style={{ animationDelay: "160ms" }}>
        <h3 className="mb-3 font-display text-xl uppercase tracking-wide">
          Meus pedidos
        </h3>
        {orders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] p-6 text-center">
            <ShoppingBag size={28} className="mx-auto text-[var(--dim)]" />
            <p className="mt-3 font-bold">Nenhum pedido ainda</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Escolhe um produto aí em cima e garante o cashback.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                {PRODUCT_IMAGES[
                  products.find((p) => p.id === order.productId)?.imageKey ??
                    ""
                ] ? (
                  <img
                    src={
                      PRODUCT_IMAGES[
                        products.find((p) => p.id === order.productId)
                          ?.imageKey ?? ""
                      ]
                    }
                    alt=""
                    className="h-14 w-14 flex-none rounded-xl object-cover"
                  />
                ) : (
                  <span className="flex h-14 w-14 flex-none items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--dim)]">
                    <ShoppingBag size={22} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    {order.productName}
                    {order.quantity > 1 ? ` ×${order.quantity}` : ""}
                  </span>
                  <span className="block text-sm text-[var(--dim)]">
                    {txDate(order.createdAt)} ·{" "}
                    {order.paymentMethod === "credito"
                      ? "crédito"
                      : "saldo"}{" "}
                    · cashback +{brl(order.cashbackCents)}
                  </span>
                </span>
                <span className="flex-none text-right">
                  <span className="block font-extrabold">
                    {brl(order.totalCents)}
                  </span>
                  <span className="mt-0.5 flex items-center justify-end gap-1 font-mono2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
                    <PackageCheck size={12} /> Confirmado
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selected &&
        createPortal(
          <SheetShell
            title={selected.name}
            subtitle={`${selected.category} · Caboom Shopping · ${fmtPct(selected.cashbackBps)} de cashback na conta`}
            onClose={() => setSelected(null)}
          >
          <div className="flex flex-col gap-4">
            {PRODUCT_IMAGES[selected.imageKey] ? (
              <img
                src={PRODUCT_IMAGES[selected.imageKey]}
                alt={selected.name}
                className="h-28 w-full rounded-3xl object-cover"
              />
            ) : (
              <div className="flex h-28 w-full items-center justify-center rounded-3xl bg-[var(--surface-2)] text-[var(--dim)]">
                <ShoppingBag size={36} />
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-3xl font-extrabold tracking-tight">
                  {brl(selected.priceCents)}
                </p>
                <p className="text-sm text-[var(--dim)]">
                  ou 10x de {brl(Math.round(selected.priceCents / 10))} no
                  crédito
                </p>
              </div>
              <div
                className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] p-1"
                aria-label="Quantidade"
              >
                <button
                  type="button"
                  aria-label="Diminuir quantidade"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] transition active:scale-95 disabled:opacity-35"
                >
                  <Minus size={16} />
                </button>
                <span className="w-8 text-center font-extrabold" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar quantidade"
                  disabled={quantity >= 10}
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] transition active:scale-95 disabled:opacity-35"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div>
              <p className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
                Pagar com
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2" role="tablist" aria-label="Forma de pagamento">
                <button
                  type="button"
                  role="tab"
                  aria-selected={payment === "saldo"}
                  onClick={() => setPayment("saldo")}
                  className={`rounded-2xl border p-3 text-left transition ${
                    payment === "saldo"
                      ? "border-[var(--accent-text)] bg-[var(--accent-tint)]"
                      : "border-[var(--border)] bg-[var(--bg)]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide">
                    <Wallet size={16} /> Saldo
                  </span>
                  <span className="mt-1 block text-xs text-[var(--dim)]">
                    Saldo + cheque: {brl(spendableCents(account))}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={payment === "credito"}
                  onClick={() => setPayment("credito")}
                  className={`rounded-2xl border p-3 text-left transition ${
                    payment === "credito"
                      ? "border-[var(--orange)] bg-[var(--orange-tint)]"
                      : "border-[var(--border)] bg-[var(--bg)]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide">
                    <CreditCard size={16} /> Crédito
                  </span>
                  <span className="mt-1 block text-xs text-[var(--dim)]">
                    {account.creditBlocked
                      ? "Cartão bloqueado"
                      : `Limite livre: ${brl(creditAvailable)}`}
                  </span>
                </button>
              </div>
            </div>

            <dl className="divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface-2)] px-4 py-1">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-sm text-[var(--dim)]">
                  Total ({quantity}x)
                </dt>
                <dd className="font-extrabold">
                  {brl(selected.priceCents * quantity)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-sm text-[var(--dim)]">
                  Cashback que volta pra conta
                </dt>
                <dd className="font-extrabold text-[var(--accent-text)]">
                  +{" "}
                  {brl(
                    Math.round(
                      (selected.priceCents * quantity * selected.cashbackBps) /
                        10_000,
                    ),
                  )}
                </dd>
              </div>
            </dl>

            <FormError message={error} />
            <div className="sticky bottom-0 -mx-5 border-t border-[var(--border)] bg-[var(--surface)] px-5 pb-1 pt-3">
              <PrimaryButton
                orange={payment === "credito"}
                disabled={buy.isPending}
                onClick={() =>
                  buy.mutate({
                    productId: selected.id,
                    quantity,
                    paymentMethod: payment,
                  })
                }
              >
                {buy.isPending
                  ? "Confirmando pedido…"
                  : `Comprar por ${brl(selected.priceCents * quantity)}`}
              </PrimaryButton>
            </div>
            </div>
          </SheetShell>,
          document.body,
        )}
    </div>
  );
}

/* ---------------- admin (só o dono) ---------------- */

function RateEditor({
  title,
  icon,
  currentBps,
  presetsBps,
  period,
  hint,
  saveLabel,
  pending,
  onSave,
}: {
  title: string;
  icon: ReactNode;
  currentBps: number;
  presetsBps: number[];
  period: string;
  hint: ReactNode;
  saveLabel: string;
  pending: boolean;
  onSave: (bps: number) => void;
}) {
  const [bps, setBps] = useState(currentBps);
  const [text, setText] = useState(String(currentBps / 100).replace(".", ","));
  const id = useId();
  const setFromBps = (next: number) => {
    const clamped = Math.max(0, Math.min(5000, Math.round(next)));
    setBps(clamped);
    setText(String(clamped / 100).replace(".", ","));
  };
  return (
    <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h3 className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
        {icon} {title}
      </h3>
      <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>
      <p className="mt-4 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
        Hoje está em
      </p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">
        {fmtPct(currentBps)}{" "}
        <span className="text-base font-bold text-[var(--dim)]">{period}</span>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {presetsBps.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={bps === v}
            aria-label={`${title}: ${fmtPct(v)} ${period}`}
            onClick={() => setFromBps(v)}
            className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
              bps === v
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-2)] text-[var(--dim)]"
            }`}
          >
            {fmtPct(v)}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={50}
          step={0.5}
          value={bps / 100}
          aria-label={`${title} em % ${period} (até 50%)`}
          onChange={(e) => setFromBps(Number(e.target.value) * 100)}
          className="min-w-0 flex-1 accent-[var(--accent-text)]"
        />
        <div className="flex items-baseline gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 focus-within:border-[var(--accent-text)]">
          <input
            id={id}
            aria-label={`${title}: valor em % ${period}`}
            inputMode="decimal"
            className="w-16 bg-transparent text-right text-xl font-extrabold outline-none"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const parsed = Number(e.target.value.replace(",", "."));
              if (Number.isFinite(parsed)) {
                setBps(Math.max(0, Math.min(5000, Math.round(parsed * 100))));
              }
            }}
            onBlur={() => setFromBps(bps)}
          />
          <span className="font-mono2 text-sm text-[var(--dim)]">%</span>
        </div>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        Novo valor:{" "}
        <span className="font-extrabold text-[var(--text)]">
          {fmtPct(bps)} {period}
        </span>{" "}
        · teto de 50%
      </p>
      <button
        type="button"
        disabled={pending || bps === currentBps}
        onClick={() => onSave(bps)}
        className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-35"
      >
        {pending ? "Salvando…" : saveLabel}
      </button>
    </section>
  );
}

function AdminScreen({
  settings,
  products,
  onBack,
  onNotice,
}: {
  settings: Settings;
  products: Product[];
  onBack: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [loanMaxInput, setLoanMaxInput] = useState(settings.loanMaxCents);
  const [editor, setEditor] = useState<
    { mode: "create" } | { mode: "edit"; product: Product } | null
  >(null);
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["state"] });
  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : "Algo deu errado. Tenta de novo.");

  const saveSettings = useMutation({
    mutationFn: (args: {
      loanAnnualRateBps?: number;
      savingsMonthlyRateBps?: number;
      loanMaxCents?: number;
    }) => api.updateSettings(args),
    onSuccess: (_data, args) => {
      setError("");
      onNotice(
        args.loanAnnualRateBps !== undefined
          ? `Juros do empréstimo agora são ${fmtPct(args.loanAnnualRateBps)} ao ano.`
          : args.savingsMonthlyRateBps !== undefined
            ? `Poupança agora rende ${fmtPct(args.savingsMonthlyRateBps)} ao mês.`
            : `Pré-aprovado agora é de até ${brl(args.loanMaxCents ?? 0)}.`,
      );
      void invalidate();
    },
    onError: fail,
  });
  const createProduct = useMutation({
    mutationFn: (args: Parameters<typeof api.createProduct>[0]) =>
      api.createProduct(args),
    onSuccess: () => {
      setError("");
      setEditor(null);
      onNotice("Produto no Shopping!");
      void invalidate();
    },
    onError: fail,
  });
  const updateProduct = useMutation({
    mutationFn: (args: Parameters<typeof api.updateProduct>[0]) =>
      api.updateProduct(args),
    onSuccess: () => {
      setError("");
      setEditor(null);
      onNotice("Produto atualizado!");
      void invalidate();
    },
    onError: fail,
  });
  const deleteProduct = useMutation({
    mutationFn: (id: string) => api.deleteProduct({ id }),
    onSuccess: () => {
      setError("");
      setEditor(null);
      onNotice("Produto excluído do Shopping.");
      void invalidate();
    },
    onError: fail,
  });

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="Admin" accent="CaboomBank" onBack={onBack} />
      <p className="-mt-3 flex items-center gap-2 text-sm text-[var(--dim)]">
        <ShieldCheck size={16} className="flex-none text-[var(--accent-text)]" />
        Só você, dono do CaboomBank, vê e muda isso aqui. Vale na hora pra
        todo mundo que usa o app.
      </p>
      <FormError message={error} />

      <RateEditor
        key={`loan-${settings.loanAnnualRateBps}`}
        title="Juros do empréstimo"
        icon={<HandCoins size={19} className="text-[var(--orange)]" />}
        currentBps={settings.loanAnnualRateBps}
        presetsBps={[0, 1200, 2400, 3600, 4200, 5000]}
        period="ao ano"
        hint={
          <>
            Opções de juros de até 50% ao ano. Empréstimo novo já sai na taxa
            nova (
            {loanMonthlyPct(settings.loanAnnualRateBps)} ao mês hoje); quem já
            contratou mantém a taxa dele.
          </>
        }
        saveLabel="Salvar juros"
        pending={saveSettings.isPending}
        onSave={(bps) => saveSettings.mutate({ loanAnnualRateBps: bps })}
      />

      <RateEditor
        key={`savings-${settings.savingsMonthlyRateBps}`}
        title="Rendimento da poupança"
        icon={<PiggyBank size={19} className="text-[var(--accent-text)]" />}
        currentBps={settings.savingsMonthlyRateBps}
        presetsBps={[100, 200, 500, 1000, 2000, 5000]}
        period="ao mês"
        hint="Quanto a poupança rende por mês, até 50%. O que já rendeu é creditado antes da taxa nova valer."
        saveLabel="Salvar rendimento"
        pending={saveSettings.isPending}
        onSave={(bps) => saveSettings.mutate({ savingsMonthlyRateBps: bps })}
      />

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h3 className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
          <HandCoins size={19} className="text-[var(--orange)]" />{" "}
          Pré-aprovado do empréstimo
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Teto que aparece na tela de Empréstimos e que dá pra contratar.
        </p>
        <p className="mt-4 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
          Hoje está em
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">
          {brl(settings.loanMaxCents)}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000].map(
            (v) => (
              <button
                key={v}
                type="button"
                aria-pressed={loanMaxInput === v}
                onClick={() => setLoanMaxInput(v)}
                className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                  loanMaxInput === v
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface-2)] text-[var(--dim)]"
                }`}
              >
                {brl(v)}
              </button>
            ),
          )}
        </div>
        <div className="mt-4">
          <MoneyField
            label="Novo pré-aprovado"
            cents={loanMaxInput}
            onChange={setLoanMaxInput}
          />
        </div>
        <button
          type="button"
          disabled={
            saveSettings.isPending || loanMaxInput === settings.loanMaxCents
          }
          onClick={() => saveSettings.mutate({ loanMaxCents: loanMaxInput })}
          className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-35"
        >
          {saveSettings.isPending ? "Salvando…" : "Salvar pré-aprovado"}
        </button>
      </section>

      <section className="rise rounded-3xl border border-[#1e6656] bg-[var(--surface)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
              <ShoppingBag size={19} className="text-[var(--accent-text)]" />{" "}
              Produtos do Shopping
            </h3>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {products.filter((p) => p.active).length} à venda
              {products.some((p) => !p.active)
                ? ` · ${products.filter((p) => !p.active).length} escondido${products.filter((p) => !p.active).length > 1 ? "s" : ""}`
                : ""}
              . Põe produto novo, muda preço e cashback (até 50%), esconde ou
              exclui.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setEditor({ mode: "create" });
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98]"
        >
          <Plus size={18} /> Pôr produto novo
        </button>
        <ul className="mt-4 flex flex-col gap-2">
          {products.map((product) => (
            <li
              key={product.id}
              className={`flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3 ${
                product.active ? "" : "opacity-55"
              }`}
            >
              {PRODUCT_IMAGES[product.imageKey] ? (
                <img
                  src={PRODUCT_IMAGES[product.imageKey]}
                  alt=""
                  className="h-14 w-14 flex-none rounded-xl object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 flex-none items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--dim)]">
                  <ShoppingBag size={22} />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{product.name}</span>
                <span className="block text-sm text-[var(--dim)]">
                  {product.category} · {brl(product.priceCents)} · cashback{" "}
                  {fmtPct(product.cashbackBps)}
                  {product.tag ? ` · ${product.tag}` : ""}
                  {product.active ? "" : " · escondido"}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Editar produto ${product.name}`}
                onClick={() => {
                  setError("");
                  setEditor({ mode: "edit", product });
                }}
                className="flex flex-none items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide active:scale-[0.97]"
              >
                <Pencil size={14} /> Editar
              </button>
            </li>
          ))}
        </ul>
        {products.length === 0 && (
          <p className="mt-4 text-center text-sm text-[var(--dim)]">
            Nenhum produto no Shopping. Põe o primeiro aí em cima.
          </p>
        )}
      </section>

      {editor &&
        createPortal(
          <ProductEditorSheet
            key={editor.mode === "edit" ? editor.product.id : "create"}
            product={editor.mode === "edit" ? editor.product : null}
            categories={Array.from(new Set(products.map((p) => p.category)))}
            error={error}
            pending={
              createProduct.isPending ||
              updateProduct.isPending ||
              deleteProduct.isPending
            }
            onClose={() => setEditor(null)}
            onCreate={(args) => createProduct.mutate(args)}
            onUpdate={(args) => updateProduct.mutate(args)}
            onDelete={(id) => deleteProduct.mutate(id)}
          />,
          document.body,
        )}
    </div>
  );
}

function ProductEditorSheet({
  product,
  categories,
  error,
  pending,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: {
  product: Product | null;
  categories: string[];
  error: string;
  pending: boolean;
  onClose: () => void;
  onCreate: (args: Parameters<typeof api.createProduct>[0]) => void;
  onUpdate: (args: Parameters<typeof api.updateProduct>[0]) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "Streetwear");
  const [priceCents, setPriceCents] = useState(product?.priceCents ?? 0);
  const [cashbackText, setCashbackText] = useState(
    String((product?.cashbackBps ?? 500) / 100).replace(".", ","),
  );
  const [tag, setTag] = useState(product?.tag ?? "");
  const [imageKey, setImageKey] = useState(product?.imageKey ?? "moletom");
  const [active, setActive] = useState(product?.active ?? true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [localError, setLocalError] = useState("");
  const cashbackId = useId();

  const save = () => {
    if (name.trim().length < 2) {
      setLocalError("Dê um nome pro produto.");
      return;
    }
    if (category.trim().length < 2) {
      setLocalError("Informe a categoria.");
      return;
    }
    if (priceCents <= 0) {
      setLocalError("Informe o preço do produto.");
      return;
    }
    const cashback = Number(cashbackText.replace(",", "."));
    if (!Number.isFinite(cashback) || cashback < 0 || cashback > 50) {
      setLocalError("Cashback de 0% até 50%.");
      return;
    }
    setLocalError("");
    const args = {
      name: name.trim(),
      category: category.trim(),
      priceCents,
      cashbackBps: Math.round(cashback * 100),
      tag: tag.trim(),
      imageKey: imageKey as Parameters<typeof api.createProduct>[0]["imageKey"],
      active,
    };
    if (product) onUpdate({ id: product.id, ...args });
    else onCreate(args);
  };

  return (
    <SheetShell
      title={product ? "Editar produto" : "Produto novo"}
      subtitle="Caboom Shopping · Admin"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Nome do produto"
          value={name}
          onChange={setName}
          placeholder="Ex.: Moletom Blackout Caboom"
          fieldProps={{ ...FIELDS.createProduct.name }}
        />
        <div>
          <TextField
            label="Categoria"
            value={category}
            onChange={setCategory}
            placeholder="Ex.: Streetwear"
            fieldProps={{ ...FIELDS.createProduct.category }}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide transition active:scale-[0.97] ${
                  category === c
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface-2)] text-[var(--dim)]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <MoneyField label="Preço" cents={priceCents} onChange={setPriceCents} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={cashbackId}
              className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]"
            >
              Cashback % (até 50)
            </label>
            <div className="mt-2 flex items-baseline gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 focus-within:border-[var(--accent-text)]">
              <input
                id={cashbackId}
                aria-label="Cashback em % (até 50%)"
                inputMode="decimal"
                className="w-full bg-transparent text-2xl font-extrabold outline-none"
                value={cashbackText}
                onChange={(e) => setCashbackText(e.target.value)}
              />
              <span className="font-mono2 text-sm text-[var(--dim)]">%</span>
            </div>
          </div>
          <TextField
            label="Selo (opcional)"
            value={tag}
            onChange={setTag}
            placeholder="Ex.: Novo"
            fieldProps={{ ...FIELDS.createProduct.tag }}
          />
        </div>
        <div>
          <p className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
            Foto do produto
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {PRODUCT_IMAGE_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-label={`Foto: ${option.label}`}
                aria-pressed={imageKey === option.key}
                onClick={() => setImageKey(option.key)}
                className={`overflow-hidden rounded-2xl border-2 transition active:scale-[0.97] ${
                  imageKey === option.key
                    ? "border-[var(--accent-text)]"
                    : "border-transparent opacity-70"
                }`}
              >
                <img
                  src={option.src}
                  alt=""
                  className="aspect-square w-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
            <button
              type="button"
              aria-label="Foto: sem foto"
              aria-pressed={imageKey === ""}
              onClick={() => setImageKey("")}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 bg-[var(--surface-2)] text-[var(--dim)] transition active:scale-[0.97] ${
                imageKey === "" ? "border-[var(--accent-text)]" : "border-transparent"
              }`}
            >
              <ShoppingBag size={24} />
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-pressed={active}
          onClick={() => setActive((v) => !v)}
          className={`flex items-center justify-center gap-2 rounded-full border py-3 font-extrabold uppercase tracking-wide transition active:scale-[0.98] ${
            active
              ? "border-[var(--accent-text)]/60 text-[var(--accent-text)]"
              : "border-[var(--border)] text-[var(--dim)]"
          }`}
        >
          {active ? <Eye size={17} /> : <EyeOff size={17} />}
          {active ? "À venda no Shopping" : "Escondido do Shopping"}
        </button>
        <FormError message={localError || error} />
        <div className="sticky bottom-0 -mx-5 border-t border-[var(--border)] bg-[var(--surface)] px-5 pb-1 pt-3">
          <PrimaryButton disabled={pending} onClick={save}>
            {pending
              ? "Salvando…"
              : product
                ? "Salvar produto"
                : "Pôr no Shopping"}
          </PrimaryButton>
          {product &&
            (confirmDelete ? (
              <div className="mt-3 flex gap-2 pb-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onDelete(product.id)}
                  className="flex-1 rounded-full bg-[var(--danger)] py-3 font-extrabold uppercase tracking-wide text-white active:scale-[0.98] disabled:opacity-40"
                >
                  {pending ? "Excluindo…" : "Sim, excluir"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 rounded-full bg-[var(--surface-2)] py-3 font-extrabold uppercase tracking-wide active:scale-[0.98]"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#ff4d4d55] py-3 font-extrabold uppercase tracking-wide text-[var(--error-text)] active:scale-[0.98]"
              >
                <Trash2 size={16} /> Excluir produto
              </button>
            ))}
        </div>
      </div>
    </SheetShell>
  );
}

/* ---------------- statement ---------------- */

function StatementScreen({
  transactions,
  hideAmounts,
}: {
  transactions: Tx[];
  hideAmounts: boolean;
}) {
  const [filter, setFilter] = useState<"todas" | "entradas" | "saidas" | "credito">(
    "todas",
  );
  const entradas = transactions
    .filter((t) => TX_ENTRADAS.includes(t.kind))
    .reduce((s, t) => s + t.amountCents, 0);
  const saidas = transactions
    .filter((t) => TX_SAIDAS.includes(t.kind))
    .reduce((s, t) => s + t.amountCents, 0);
  const total = entradas - saidas;
  const filtered = transactions.filter((t) => {
    if (filter === "entradas") return TX_ENTRADAS.includes(t.kind);
    if (filter === "saidas") return TX_SAIDAS.includes(t.kind);
    if (filter === "credito")
      return t.kind === "credit_purchase" || t.kind === "invoice_payment";
    return true;
  });
  const chips: { id: typeof filter; label: string }[] = [
    { id: "todas", label: "Todas" },
    { id: "entradas", label: "Entradas" },
    { id: "saidas", label: "Saídas" },
    { id: "credito", label: "Crédito" },
  ];
  return (
    <div className="flex flex-col gap-5">
      <h2 className="rise font-display text-[34px] uppercase leading-none">
        Extrato
      </h2>
      <div className="rise grid grid-cols-2 gap-3" style={{ animationDelay: "40ms" }}>
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="flex items-center gap-1.5 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
            <ArrowDownLeft size={14} className="text-[var(--accent-text)]" /> Entradas
          </p>
          <p className="mt-1 text-xl font-extrabold text-[var(--accent-text)]">
            {hideAmounts ? "••••" : brl(entradas)}
          </p>
        </div>
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="flex items-center gap-1.5 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
            <ArrowUpRight size={14} className="text-[var(--orange)]" /> Saídas
          </p>
          <p className="mt-1 text-xl font-extrabold">
            {hideAmounts ? "••••" : brl(saidas)}
          </p>
        </div>
      </div>
      <div
        className={`rise flex items-center justify-between gap-3 rounded-3xl p-4 text-[var(--on-accent)] ${
          total < 0 ? "bg-[var(--orange)]" : "bg-[var(--accent)]"
        }`}
        style={{ animationDelay: "60ms" }}
      >
        <div>
          <p className="font-mono2 text-[11px] font-semibold uppercase tracking-[0.18em]">
            Total
          </p>
          <p className="mt-0.5 text-xs font-semibold opacity-70">
            Entradas − Saídas
          </p>
        </div>
        <p className="font-display text-[28px] leading-none tracking-wide">
          {hideAmounts ? "••••" : brl(total)}
        </p>
      </div>
      <div className="rise flex flex-wrap gap-2" style={{ animationDelay: "80ms" }}>
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
            className={`rounded-full px-4 py-2 text-sm font-extrabold uppercase tracking-wide transition ${
              filter === c.id
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border)] p-8 text-center">
          <Receipt size={28} className="mx-auto text-[var(--dim)]" />
          <p className="mt-3 font-bold">Nada por aqui ainda</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {transactions.length === 0
              ? "Suas movimentações aparecem aqui assim que você usar a conta."
              : "Nenhuma movimentação nesse filtro."}
          </p>
        </div>
      ) : (
        <ul className="rise divide-y divide-[var(--border)]" style={{ animationDelay: "120ms" }}>
          {filtered.map((tx) => (
            <TxRow key={tx.id} tx={tx} hideAmounts={hideAmounts} />
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- profile ---------------- */

/* cheque especial the admin makes available to one approved invite */
function InviteOverdraftEditor({
  invite,
  pending,
  onSave,
}: {
  invite: Invite;
  pending: boolean;
  onSave: (limitCents: number) => void;
}) {
  const [input, setInput] = useState(invite.overdraftLimitCents);
  return (
    <div className="mt-4 border-t border-[var(--border)] pt-4">
      <p className="flex items-center gap-1.5 font-bold">
        <Landmark size={16} className="text-[var(--accent-text)]" />
        {invite.overdraftLimitCents > 0
          ? `Cheque especial liberado: ${brl(invite.overdraftLimitCents)}`
          : "Sem cheque especial liberado ainda"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[0, 50_000, 100_000, 250_000, 500_000, 1_000_000].map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={input === v}
            aria-label={`Cheque especial de ${v === 0 ? "zero" : brl(v)} pro convite ${invite.code}`}
            onClick={() => setInput(v)}
            className={`rounded-full px-3 py-1.5 text-[13px] font-extrabold transition active:scale-[0.97] ${
              input === v
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {v === 0 ? "Sem cheque" : brl(v)}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <MoneyField
          label={`Cheque especial do convite ${invite.code}`}
          cents={input}
          onChange={setInput}
        />
      </div>
      <button
        type="button"
        disabled={pending || input === invite.overdraftLimitCents}
        onClick={() => onSave(input)}
        className="mt-3 w-full rounded-full bg-[var(--accent)] py-2.5 text-sm font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-35"
      >
        {pending
          ? "Salvando…"
          : input === 0
            ? "Remover cheque especial"
            : "Liberar cheque especial"}
      </button>
      <p className="mt-2 text-xs text-[var(--dim)]">
        Vale pra conta dessa pessoa. Se o convite voltar pra aguardando, o
        cheque especial sai.
      </p>
    </div>
  );
}

function ProfileScreen({
  account,
  settings,
  isOwner,
  appearance,
  onAppearance,
  onOpenAdmin,
  onPhotoFile,
  onRemovePhoto,
  photoPending,
  photoError,
  invites,
  onCreateInvite,
  invitePending,
  inviteError,
  onToggleInviteUsed,
  onDeleteInvite,
  onSetInviteOverdraft,
  inviteOverdraftPending,
  onCopyInvite,
  onLimit,
  limitPending,
  limitError,
  onOverdraft,
  overdraftPending,
  overdraftError,
  onRename,
  renamePending,
  onReset,
  resetPending,
  formError,
}: {
  account: Account;
  settings: Settings;
  isOwner: boolean;
  appearance: Appearance;
  onAppearance: (appearance: Appearance) => void;
  onOpenAdmin: () => void;
  onPhotoFile: (file: File) => void;
  onRemovePhoto: () => void;
  photoPending: boolean;
  photoError: string;
  invites: Invite[];
  onCreateInvite: (recipient: string) => void;
  invitePending: boolean;
  inviteError: string;
  onToggleInviteUsed: (invite: Invite) => void;
  onDeleteInvite: (invite: Invite) => void;
  onSetInviteOverdraft: (invite: Invite, limitCents: number) => void;
  inviteOverdraftPending: boolean;
  onCopyInvite: (invite: Invite) => void;
  onLimit: (limitCents: number) => void;
  limitPending: boolean;
  limitError: string;
  onOverdraft: (limitCents: number) => void;
  overdraftPending: boolean;
  overdraftError: string;
  onRename: (name: string) => void;
  renamePending: boolean;
  onReset: () => void;
  resetPending: boolean;
  formError: string;
}) {
  const [name, setName] = useState(account.holderName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [limitInput, setLimitInput] = useState(account.creditLimitCents);
  const [overdraftInput, setOverdraftInput] = useState(
    account.overdraftLimitCents,
  );
  const [inviteRecipient, setInviteRecipient] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);
  const since = new Date(account.createdAt).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const rows: [string, string][] = [
    ["Titular", account.holderName],
    ["Agência", "0001"],
    ["Conta", "0001-9"],
    ["Cliente desde", since],
    ["Cartão de débito", account.debitBlocked ? "Bloqueado" : "Ativo"],
    ["Cartão de crédito", account.creditBlocked ? "Bloqueado" : "Ativo"],
    ["Cheque especial", brl(account.overdraftLimitCents)],
    [
      `Poupança · ${fmtPct(settings.savingsMonthlyRateBps)} ao mês`,
      brl(account.savingsBalanceCents + account.savingsPendingYieldCents),
    ],
  ];
  return (
    <div className="flex flex-col gap-6">
      <div className="rise flex items-center gap-4">
        <button
          type="button"
          aria-label="Mudar foto de perfil"
          disabled={photoPending}
          onClick={() => photoInputRef.current?.click()}
          className="relative shrink-0 rounded-full disabled:opacity-50"
        >
          <Avatar account={account} className="h-20 w-20" textClassName="text-4xl" />
          <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--bg)] bg-[var(--accent)] text-[var(--on-accent)]">
            <Camera size={14} />
          </span>
        </button>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          aria-label="Escolher foto de perfil"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onPhotoFile(file);
          }}
        />
        <div className="min-w-0">
          <h2 className="font-display text-[28px] uppercase leading-none">
            {account.holderName}
          </h2>
          <p className="mt-1 font-mono2 text-xs uppercase tracking-[0.16em] text-[var(--dim)]">
            Ag 0001 · Conta 0001-9
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={photoPending}
              onClick={() => photoInputRef.current?.click()}
              className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.97] disabled:opacity-40"
            >
              {photoPending
                ? "Salvando…"
                : account.profilePhotoUrl
                  ? "Mudar foto"
                  : "Adicionar foto"}
            </button>
            {account.profilePhotoUrl && (
              <button
                type="button"
                disabled={photoPending}
                onClick={onRemovePhoto}
                className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--dim)] active:scale-[0.97] disabled:opacity-40"
              >
                Remover
              </button>
            )}
          </div>
        </div>
      </div>
      <FormError message={photoError} />

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "60ms" }}>
        <h3 className="mb-4 flex items-center gap-2 font-display text-lg uppercase tracking-wide">
          <Landmark size={19} className="text-[var(--accent-text)]" /> Dados da conta
        </h3>
        <dl className="divide-y divide-[var(--border)]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between py-2.5">
              <dt className="text-sm text-[var(--dim)]">{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "70ms" }}>
        <h3 className="mb-1 flex items-center gap-2 font-display text-lg uppercase tracking-wide">
          {appearance === "branco" ? (
            <Sun size={19} className="text-[var(--accent-text)]" />
          ) : (
            <Moon size={19} className="text-[var(--accent-text)]" />
          )}{" "}
          Aparência
        </h3>
        <p className="mb-4 text-sm text-[var(--dim)]">
          Fundo preto como estava, ou branco com botões azul clarinho e
          preto. Fica salvo neste aparelho.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-label="Aparência preta"
            aria-pressed={appearance === "preto"}
            onClick={() => onAppearance("preto")}
            className={`rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${
              appearance === "preto"
                ? "border-[var(--accent-text)]"
                : "border-[var(--border)]"
            }`}
          >
            <span className="block rounded-xl bg-[#0c0c0d] p-3">
              <span className="block h-2.5 w-3/4 rounded-full bg-[#f5f4ef]" />
              <span className="mt-2 block h-6 w-1/2 rounded-full bg-[#d9f527]" />
            </span>
            <span className="mt-2.5 flex items-center justify-between font-extrabold uppercase tracking-wide">
              Preto
              {appearance === "preto" && (
                <Check size={17} className="text-[var(--accent-text)]" />
              )}
            </span>
          </button>
          <button
            type="button"
            aria-label="Aparência branca"
            aria-pressed={appearance === "branco"}
            onClick={() => onAppearance("branco")}
            className={`rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${
              appearance === "branco"
                ? "border-[var(--accent-text)]"
                : "border-[var(--border)]"
            }`}
          >
            <span className="block rounded-xl border border-[#dde3ea] bg-white p-3">
              <span className="block h-2.5 w-3/4 rounded-full bg-[#0c0c0d]" />
              <span className="mt-2 flex gap-1.5">
                <span className="block h-6 w-1/2 rounded-full bg-[#93d4ff]" />
                <span className="block h-6 w-1/3 rounded-full bg-[#111114]" />
              </span>
            </span>
            <span className="mt-2.5 flex items-center justify-between font-extrabold uppercase tracking-wide">
              Branco
              {appearance === "branco" && (
                <Check size={17} className="text-[var(--accent-text)]" />
              )}
            </span>
          </button>
        </div>
      </section>

      {isOwner && (
        <button
          type="button"
          aria-label="Abrir o Admin do CaboomBank"
          onClick={onOpenAdmin}
          className="rise relative overflow-hidden rounded-3xl border border-[var(--accent-text)]/50 bg-[var(--surface)] p-5 text-left transition active:scale-[0.99]"
          style={{ animationDelay: "75ms" }}
        >
          <span className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
            <ShieldCheck size={19} className="text-[var(--accent-text)]" /> Admin
            CaboomBank
            <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 font-mono2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--on-accent)]">
              Só você
            </span>
          </span>
          <span className="mt-1 block text-sm text-[var(--dim)]">
            Muda os juros do empréstimo (até 50% ao ano), o rendimento da
            poupança, o pré-aprovado e os produtos do Shopping. Ninguém mais
            vê nem mexe nisso.
          </span>
          <span className="mt-3 block font-extrabold uppercase tracking-wide text-[var(--accent-text)]">
            Abrir Admin →
          </span>
        </button>
      )}

      {isOwner && (
      <section className="rise rounded-3xl border border-[var(--accent-text)]/40 bg-[var(--surface)] p-5" style={{ animationDelay: "90ms" }}>
        <h3 className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
          <Crown size={19} className="text-[var(--accent-text)]" /> Área do dono
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Você manda: muda o limite do cartão de crédito e o cheque especial
          quando quiser.
        </p>
        <p className="mt-4 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
          Limite atual · fatura {brl(account.creditUsedCents)}
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">
          {brl(account.creditLimitCents)}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={limitInput === v}
              onClick={() => setLimitInput(v)}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                limitInput === v
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface-2)] text-[var(--dim)]"
              }`}
            >
              {brl(v)}
            </button>
          ))}
        </div>
        <div className="mt-4">
          <MoneyField label="Novo limite do crédito" cents={limitInput} onChange={setLimitInput} />
        </div>
        <FormError message={limitError} />
        <button
          type="button"
          disabled={limitPending || limitInput === account.creditLimitCents}
          onClick={() => onLimit(limitInput)}
          className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-35"
        >
          {limitPending ? "Salvando…" : "Salvar novo limite"}
        </button>

        <div className="mt-6 border-t border-[var(--border)] pt-5">
          <h4 className="flex items-center gap-2 font-display text-base uppercase tracking-wide">
            <Landmark size={17} className="text-[var(--accent-text)]" /> Cheque
            especial
          </h4>
          <p className="mt-1 text-sm text-[var(--dim)]">
            O admin disponibiliza: é o tanto que a conta pode ficar negativa
            no Pix, boleto, débito e fatura. Depositando, o saldo volta.
          </p>
          <p className="mt-4 font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
            Seu cheque especial atual
            {overdraftUsedCents(account) > 0
              ? ` · ${brl(overdraftUsedCents(account))} em uso`
              : " · nada em uso"}
          </p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            {brl(account.overdraftLimitCents)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {[0, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 20_000_000].map(
              (v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={overdraftInput === v}
                  onClick={() => setOverdraftInput(v)}
                  className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-[0.97] ${
                    overdraftInput === v
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "bg-[var(--surface-2)] text-[var(--dim)]"
                  }`}
                >
                  {v === 0 ? "Sem cheque" : brl(v)}
                </button>
              ),
            )}
          </div>
          <div className="mt-4">
            <MoneyField
              label="Novo cheque especial"
              cents={overdraftInput}
              onChange={setOverdraftInput}
            />
          </div>
          <FormError message={overdraftError} />
          <button
            type="button"
            disabled={
              overdraftPending ||
              overdraftInput === account.overdraftLimitCents
            }
            onClick={() => onOverdraft(overdraftInput)}
            className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-35"
          >
            {overdraftPending ? "Salvando…" : "Salvar cheque especial"}
          </button>
        </div>
      </section>
      )}

      {isOwner && (
      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "120ms" }}>
        <h3 className="flex items-center gap-2 font-display text-lg uppercase tracking-wide">
          <Ticket size={19} className="text-[var(--accent-text)]" /> Convites
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Gera um código de convite, copia a mensagem pronta e manda pra quem
          você quiser chamar pro CaboomBank. Quando a pessoa entrar, aprova o
          convite aqui e libera o cheque especial dela.
        </p>
        <div className="mt-4">
          <TextField
            label="Pra quem é o convite? (opcional)"
            value={inviteRecipient}
            onChange={setInviteRecipient}
            fieldProps={{ ...FIELDS.createInvite.recipient }}
          />
        </div>
        <FormError message={inviteError} />
        <button
          type="button"
          disabled={invitePending}
          onClick={() => {
            onCreateInvite(inviteRecipient.trim());
            setInviteRecipient("");
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-40"
        >
          <Plus size={18} /> {invitePending ? "Gerando…" : "Gerar convite"}
        </button>
        {invites.length === 0 ? (
          <p className="mt-4 text-center text-sm text-[var(--dim)]">
            Nenhum convite gerado ainda.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {invites.map((invite) => (
              <li
                key={invite.id}
                className={`rounded-2xl border bg-[var(--surface-2)] p-4 ${
                  invite.used
                    ? "border-[var(--accent-text)]/50"
                    : "border-[var(--border)]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono2 text-lg font-semibold tracking-wider">
                      {invite.code}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-[var(--dim)]">
                      {invite.recipient ? `Pra ${invite.recipient} · ` : ""}
                      {txDate(invite.createdAt)}
                      {invite.used
                        ? " · aprovado"
                        : " · aguardando aprovação"}
                    </p>
                  </div>
                  <span
                    className={`flex-none rounded-full px-2.5 py-1 font-mono2 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                      invite.used
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--surface)] text-[var(--dim)]"
                    }`}
                  >
                    {invite.used ? "Aprovado" : "Aguardando"}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-label={`Copiar mensagem do convite ${invite.code}`}
                    onClick={() => onCopyInvite(invite)}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.97]"
                  >
                    <Copy size={14} /> Copiar mensagem
                  </button>
                  <button
                    type="button"
                    aria-label={
                      invite.used
                        ? `Voltar convite ${invite.code} pra aguardando aprovação`
                        : `Aprovar convite ${invite.code}`
                    }
                    onClick={() => onToggleInviteUsed(invite)}
                    className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide active:scale-[0.97]"
                  >
                    <Check size={14} />{" "}
                    {invite.used ? "Voltar pra aguardando" : "Aprovar convite"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Excluir convite ${invite.code}`}
                    onClick={() => onDeleteInvite(invite)}
                    className="flex items-center gap-1.5 rounded-full border border-[#ff4d4d55] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide text-[var(--error-text)] active:scale-[0.97]"
                  >
                    <Trash2 size={14} /> Excluir
                  </button>
                </div>
                {invite.used ? (
                  <InviteOverdraftEditor
                    key={`${invite.id}-${invite.overdraftLimitCents}`}
                    invite={invite}
                    pending={inviteOverdraftPending}
                    onSave={(limitCents) =>
                      onSetInviteOverdraft(invite, limitCents)
                    }
                  />
                ) : (
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-[var(--dim)]">
                    <Landmark size={15} className="flex-none" />
                    Aprova o convite pra liberar o cheque especial dessa
                    pessoa.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      <section className="rise rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" style={{ animationDelay: "150ms" }}>
        <h3 className="mb-4 font-display text-lg uppercase tracking-wide">
          Nome no cartão
        </h3>
        <TextField
          label="Nome do titular"
          value={name}
          onChange={setName}
          fieldProps={{ ...FIELDS.updateHolder.holderName }}
        />
        <FormError message={formError} />
        <button
          type="button"
          disabled={renamePending || name.trim() === account.holderName}
          onClick={() => onRename(name.trim())}
          className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold uppercase tracking-wide text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-35"
        >
          {renamePending ? "Salvando…" : "Salvar nome"}
        </button>
      </section>

      <section className="rise rounded-3xl border border-[#ff4d4d33] bg-[var(--surface)] p-5" style={{ animationDelay: "180ms" }}>
        <h3 className="font-display text-lg uppercase tracking-wide text-[var(--error-text)]">
          Encerrar conta
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Apaga a conta e todo o extrato. Dá pra abrir outra do zero depois.
        </p>
        {confirmReset ? (
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              disabled={resetPending}
              onClick={onReset}
              className="flex-1 rounded-full bg-[var(--danger)] py-3 font-extrabold uppercase tracking-wide text-white active:scale-[0.98] disabled:opacity-40"
            >
              {resetPending ? "Encerrando…" : "Sim, encerrar"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="flex-1 rounded-full bg-[var(--surface-2)] py-3 font-extrabold uppercase tracking-wide active:scale-[0.98]"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-4 w-full rounded-full border border-[#ff4d4d55] py-3 font-extrabold uppercase tracking-wide text-[var(--error-text)] active:scale-[0.98]"
          >
            Encerrar minha conta
          </button>
        )}
      </section>

      <p className="text-center font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
        CaboomBank · ESTD 2021
      </p>
    </div>
  );
}

/* ---------------- digital card sheet (create / edit / use) ---------------- */

function DigitalCardSheet({
  sheet,
  account,
  error,
  pending,
  onClose,
  onCreate,
  onEdit,
  onUse,
}: {
  sheet: Exclude<DigitalSheet, null>;
  account: Account;
  error: string;
  pending: boolean;
  onClose: () => void;
  onCreate: (args: {
    nickname: string;
    kind: CardKind;
    theme: CardTheme;
    limitCents: number;
  }) => void;
  onEdit: (args: {
    id: number;
    nickname: string;
    theme: CardTheme;
    limitCents: number;
  }) => void;
  onUse: (args: { id: number; amountCents: number; description: string }) => void;
}) {
  const existing = sheet.mode === "create" ? null : sheet.card;
  const [nickname, setNickname] = useState(existing?.nickname ?? "");
  const [kind, setKind] = useState<CardKind>(existing?.kind ?? "credito");
  const [theme, setTheme] = useState<CardTheme>(existing?.theme ?? "ultravioleta");
  const [limit, setLimit] = useState(existing?.limitCents ?? 0);
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState("");
  const [localError, setLocalError] = useState("");

  if (sheet.mode === "use") {
    const card = sheet.card;
    const remaining =
      card.limitCents > 0
        ? Math.max(0, card.limitCents - card.spentCents)
        : null;
    return (
      <SheetShell
        title="Compra online"
        subtitle={`Cartão digital "${card.nickname}" · •••• ${card.number.slice(-4)} · ${
          card.kind === "credito" ? "vai pra fatura do crédito" : "sai direto do saldo"
        }`}
        onClose={onClose}
      >
        <div className="flex flex-col gap-4">
          <BankCard
            kind={card.kind}
            theme={card.theme}
            holder={account.holderName}
            digital={card}
          />
          <p className="text-sm text-[var(--dim)]">
            {remaining !== null
              ? `Restam ${brl(remaining)} do limite desse cartão.`
              : card.kind === "credito"
                ? `Limite do crédito disponível: ${brl(Math.max(0, account.creditLimitCents - account.creditUsedCents))}.`
                : `Saldo + cheque especial: ${brl(spendableCents(account))} (saldo ${brl(account.balanceCents)}).`}
          </p>
          <MoneyField label="Valor da compra" cents={amount} onChange={setAmount} autoFocus />
          <TextField
            label="Onde comprou"
            value={description}
            onChange={setDescription}
            placeholder="Ex.: Netflix, Shopee, anúncio…"
            fieldProps={{ ...FIELDS.useDigitalCard.description }}
          />
          <FormError message={localError || error} />
          <PrimaryButton
            orange={card.kind === "credito"}
            disabled={pending}
            onClick={() => {
              if (amount <= 0) {
                setLocalError("Informe um valor maior que zero.");
                return;
              }
              if (description.trim().length < 2) {
                setLocalError("Descreva a compra pra identificar no extrato.");
                return;
              }
              setLocalError("");
              onUse({ id: card.id, amountCents: amount, description: description.trim() });
            }}
          >
            {pending ? "Registrando…" : `Pagar ${amount > 0 ? brl(amount) : "compra"}`}
          </PrimaryButton>
        </div>
      </SheetShell>
    );
  }

  const isCreate = sheet.mode === "create";
  return (
    <SheetShell
      title={isCreate ? "Criar cartão digital" : "Editar cartão digital"}
      subtitle={
        isCreate
          ? "Número, CVV e validade são gerados na hora. Só pra compras online."
          : `Cartão "${existing?.nickname}" · •••• ${existing?.number.slice(-4)}`
      }
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <BankCard
          kind={kind}
          theme={theme}
          holder={account.holderName}
          digital={
            existing
              ? { ...existing, nickname: nickname.trim() || existing.nickname }
              : {
                  number: "5312••••••••••••",
                  cvv: "•••",
                  expiry: "••/••",
                  nickname: nickname.trim() || "Seu apelido",
                }
          }
        />
        <TextField
          label="Apelido do cartão"
          value={nickname}
          onChange={setNickname}
          placeholder="Ex.: Netflix, Compras online, Anúncios…"
          fieldProps={{ ...FIELDS.createDigitalCard.nickname }}
        />
        {isCreate ? (
          <div>
            <p className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
              Função
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2" role="tablist" aria-label="Função do cartão digital">
              <button
                type="button"
                role="tab"
                aria-selected={kind === "credito"}
                onClick={() => setKind("credito")}
                className={`rounded-2xl border py-3 font-extrabold uppercase tracking-wide transition ${
                  kind === "credito"
                    ? "border-[var(--orange)] bg-[var(--orange)] text-[var(--on-orange)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--dim)]"
                }`}
              >
                Crédito
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kind === "debito"}
                onClick={() => setKind("debito")}
                className={`rounded-2xl border py-3 font-extrabold uppercase tracking-wide transition ${
                  kind === "debito"
                    ? "border-[var(--accent-text)] bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--dim)]"
                }`}
              >
                Débito
              </button>
            </div>
            <p className="mt-2 text-sm text-[var(--dim)]">
              {kind === "credito"
                ? "As compras entram na fatura do seu crédito blackout."
                : "As compras saem direto do saldo da conta."}
            </p>
          </div>
        ) : (
          <p className="text-sm text-[var(--dim)]">
            Função:{" "}
            <span className="font-bold text-[var(--text)]">
              {kind === "credito" ? "Crédito" : "Débito"}
            </span>{" "}
            (pra trocar, exclui e cria outro)
          </p>
        )}
        <div>
          <p className="font-mono2 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
            Cor do cartão
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {ALL_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-label={`Cor ${t.name}`}
                aria-pressed={theme === t.id}
                onClick={() => setTheme(t.id)}
                className={`h-11 w-11 rounded-full outline outline-1 outline-offset-4 outline-[var(--border)] transition active:scale-95 ${
                  theme === t.id
                    ? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]"
                    : ""
                }`}
                style={{ background: t.swatch }}
              />
            ))}
            <span className="font-bold">
              {ALL_THEMES.find((t) => t.id === theme)?.name ?? ""}
            </span>
          </div>
        </div>
        <div>
          <MoneyField
            label="Limite desse cartão (opcional)"
            cents={limit}
            onChange={setLimit}
          />
          <p className="mt-2 text-sm text-[var(--dim)]">
            {limit > 0
              ? `Esse cartão gasta no máximo ${brl(limit)} no total.`
              : "Zero = sem limite próprio, vale o saldo/limite da conta."}
          </p>
        </div>
        <FormError message={localError || error} />
        <PrimaryButton
          disabled={pending}
          onClick={() => {
            if (nickname.trim().length < 2) {
              setLocalError("Dê um apelido pro cartão (ex.: Netflix, Compras online).");
              return;
            }
            setLocalError("");
            if (isCreate) {
              onCreate({ nickname: nickname.trim(), kind, theme, limitCents: limit });
            } else if (existing) {
              onEdit({
                id: existing.id,
                nickname: nickname.trim(),
                theme,
                limitCents: limit,
              });
            }
          }}
        >
          {pending
            ? isCreate
              ? "Criando seu cartão…"
              : "Salvando…"
            : isCreate
              ? "Criar cartão digital"
              : "Salvar alterações"}
        </PrimaryButton>
      </div>
    </SheetShell>
  );
}

/* ---------------- action sheets ---------------- */

function ActionSheet({
  sheet,
  account,
  error,
  pending,
  onClose,
  onDeposit,
  onPix,
  onBill,
  onCredit,
  onInvoice,
}: {
  sheet: Exclude<Sheet, null>;
  account: Account;
  error: string;
  pending: boolean;
  onClose: () => void;
  onDeposit: (amountCents: number, from: string) => void;
  onPix: (amountCents: number, recipient: string, pixKey: string) => void;
  onBill: (amountCents: number, description: string) => void;
  onCredit: (amountCents: number, description: string) => void;
  onInvoice: (amountCents: number) => void;
}) {
  const [amount, setAmount] = useState(
    sheet === "invoice" ? account.creditUsedCents : 0,
  );
  const [text1, setText1] = useState("");
  const [text2, setText2] = useState("");
  const [localError, setLocalError] = useState("");
  const available = Math.max(0, account.creditLimitCents - account.creditUsedCents);

  const needAmount = () => {
    if (amount <= 0) {
      setLocalError("Informe um valor maior que zero.");
      return false;
    }
    setLocalError("");
    return true;
  };

  if (sheet === "pix") {
    return (
      <SheetShell
        title="Enviar Pix"
        subtitle={`Saldo + cheque especial: ${brl(spendableCents(account))} (saldo ${brl(account.balanceCents)})`}
        onClose={onClose}
      >
        <div className="flex flex-col gap-4">
          <MoneyField label="Valor do Pix" cents={amount} onChange={setAmount} autoFocus />
          <TextField
            label="Quem vai receber"
            value={text1}
            onChange={setText1}
            placeholder="Nome de quem recebe"
            fieldProps={{ ...FIELDS.transferPix.recipient }}
          />
          <TextField
            label="Chave Pix (opcional)"
            value={text2}
            onChange={setText2}
            placeholder="CPF, e-mail, telefone…"
            fieldProps={{ ...FIELDS.transferPix.pixKey }}
          />
          <FormError message={localError || error} />
          <PrimaryButton
            disabled={pending}
            onClick={() => {
              if (!needAmount()) return;
              if (text1.trim().length < 2) {
                setLocalError("Informe quem vai receber o Pix.");
                return;
              }
              onPix(amount, text1.trim(), text2.trim());
            }}
          >
            {pending ? "Enviando…" : `Enviar ${amount > 0 ? brl(amount) : "Pix"}`}
          </PrimaryButton>
        </div>
      </SheetShell>
    );
  }

  if (sheet === "deposit") {
    return (
      <SheetShell
        title="Depositar"
        subtitle="Registra dinheiro entrando na sua conta."
        onClose={onClose}
      >
        <div className="flex flex-col gap-4">
          <MoneyField label="Valor do depósito" cents={amount} onChange={setAmount} autoFocus />
          <div className="flex gap-2">
            {[5000, 10000, 50000, 100000].map((v) => (
              <button
                key={v}
                type="button"
                aria-label={`Depositar ${brl(v)}`}
                onClick={() => setAmount(v)}
                className={`flex-1 rounded-full py-2 text-sm font-extrabold ${
                  amount === v
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface-2)] text-[var(--dim)]"
                }`}
              >
                {brl(v)}
              </button>
            ))}
          </div>
          <TextField
            label="Quem enviou (opcional)"
            value={text1}
            onChange={setText1}
            placeholder="Ex.: venda da loja"
            fieldProps={{ ...FIELDS.deposit.from }}
          />
          <FormError message={localError || error} />
          <PrimaryButton
            disabled={pending}
            onClick={() => {
              if (!needAmount()) return;
              onDeposit(amount, text1.trim());
            }}
          >
            {pending ? "Depositando…" : `Depositar ${amount > 0 ? brl(amount) : ""}`}
          </PrimaryButton>
        </div>
      </SheetShell>
    );
  }

  if (sheet === "bill") {
    return (
      <SheetShell
        title="Pagar boleto"
        subtitle={`Saldo + cheque especial: ${brl(spendableCents(account))} (saldo ${brl(account.balanceCents)})`}
        onClose={onClose}
      >
        <div className="flex flex-col gap-4">
          <MoneyField label="Valor do boleto" cents={amount} onChange={setAmount} autoFocus />
          <TextField
            label="Descrição do boleto"
            value={text1}
            onChange={setText1}
            placeholder="Ex.: aluguel, fornecedor, luz…"
            fieldProps={{ ...FIELDS.payBill.description }}
          />
          <FormError message={localError || error} />
          <PrimaryButton
            disabled={pending}
            onClick={() => {
              if (!needAmount()) return;
              if (text1.trim().length < 2) {
                setLocalError("Descreva o boleto pra identificar no extrato.");
                return;
              }
              onBill(amount, text1.trim());
            }}
          >
            {pending ? "Pagando…" : `Pagar ${amount > 0 ? brl(amount) : "boleto"}`}
          </PrimaryButton>
        </div>
      </SheetShell>
    );
  }

  if (sheet === "credit") {
    return (
      <SheetShell
        title="Compra no crédito"
        subtitle={`Limite disponível: ${brl(available)} de ${brl(account.creditLimitCents)}`}
        onClose={onClose}
      >
        <div className="flex flex-col gap-4">
          {account.creditBlocked && (
            <p role="alert" className="rounded-xl bg-[#ff4d4d1a] px-4 py-3 text-sm font-semibold text-[var(--error-text)]">
              Seu cartão de crédito está bloqueado. Desbloqueie na aba Cartões pra
              registrar compras.
            </p>
          )}
          <MoneyField label="Valor da compra" cents={amount} onChange={setAmount} autoFocus />
          <TextField
            label="Descrição da compra"
            value={text1}
            onChange={setText1}
            placeholder="Ex.: tênis, mercado, anúncio…"
            fieldProps={{ ...FIELDS.creditPurchase.description }}
          />
          <FormError message={localError || error} />
          <PrimaryButton
            orange
            disabled={pending || account.creditBlocked}
            onClick={() => {
              if (!needAmount()) return;
              if (text1.trim().length < 2) {
                setLocalError("Descreva a compra pra identificar na fatura.");
                return;
              }
              onCredit(amount, text1.trim());
            }}
          >
            {pending ? "Registrando…" : `Registrar ${amount > 0 ? brl(amount) : "compra"}`}
          </PrimaryButton>
        </div>
      </SheetShell>
    );
  }

  return (
    <SheetShell
      title="Pagar fatura"
      subtitle={`Fatura atual: ${brl(account.creditUsedCents)} · Saldo + cheque especial: ${brl(spendableCents(account))}`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <MoneyField label="Valor do pagamento" cents={amount} onChange={setAmount} autoFocus />
        <button
          type="button"
          onClick={() => setAmount(account.creditUsedCents)}
          className={`rounded-full py-2 text-sm font-extrabold ${
            amount === account.creditUsedCents
              ? "bg-[var(--orange)] text-[var(--on-orange)]"
              : "bg-[var(--surface-2)] text-[var(--dim)]"
          }`}
        >
          Pagar tudo · {brl(account.creditUsedCents)}
        </button>
        <FormError message={localError || error} />
        <PrimaryButton
          orange
          disabled={pending}
          onClick={() => {
            if (!needAmount()) return;
            onInvoice(amount);
          }}
        >
          {pending ? "Pagando…" : `Pagar ${amount > 0 ? brl(amount) : "fatura"}`}
        </PrimaryButton>
      </div>
    </SheetShell>
  );
}
