import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

const amountCents = z
  .number({ message: "Informe um valor." })
  .int("Valor inválido.")
  .min(1, "O valor precisa ser maior que zero.")
  .max(100_000_000, "Valor acima do limite por operação.");

const accountShape = z.object({
  holderName: z.string(),
  balanceCents: z.number(),
  creditLimitCents: z.number(),
  overdraftLimitCents: z.number(),
  creditUsedCents: z.number(),
  debitTheme: z.enum(["acido", "laranja", "gelo"]),
  creditTheme: z.enum(["blackout", "ultravioleta", "alerta"]),
  debitBlocked: z.boolean(),
  creditBlocked: z.boolean(),
  savingsBalanceCents: z.number(),
  savingsYieldCents: z.number(),
  savingsPendingYieldCents: z.number(),
  profilePhotoUrl: z.string().nullable(),
  createdAt: z.string(),
});

const loanShape = z.object({
  id: z.number(),
  purpose: z.string(),
  principalCents: z.number(),
  months: z.number(),
  monthlyRateBps: z.number(),
  installmentCents: z.number(),
  totalCents: z.number(),
  paidCents: z.number(),
  paidInstallments: z.number(),
  status: z.enum(["ativo", "quitado"]),
  createdAt: z.string(),
});

const productShape = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  priceCents: z.number(),
  cashbackBps: z.number(),
  tag: z.string(),
  imageKey: z.string(),
  active: z.boolean(),
});

const settingsShape = z.object({
  loanAnnualRateBps: z.number(),
  savingsMonthlyRateBps: z.number(),
  loanMaxCents: z.number(),
});

const orderShape = z.object({
  id: z.number(),
  productId: z.string(),
  productName: z.string(),
  unitPriceCents: z.number(),
  quantity: z.number(),
  totalCents: z.number(),
  cashbackCents: z.number(),
  paymentMethod: z.enum(["saldo", "credito"]),
  status: z.enum(["confirmado"]),
  createdAt: z.string(),
});

const transactionShape = z.object({
  id: z.number(),
  kind: z.enum([
    "deposit",
    "pix_out",
    "bill",
    "debit_purchase",
    "credit_purchase",
    "invoice_payment",
    "loan_in",
    "loan_payment",
    "savings_deposit",
    "savings_withdraw",
    "savings_yield",
    "shopping_purchase",
    "cashback",
  ]),
  description: z.string(),
  counterparty: z.string(),
  amountCents: z.number(),
  digitalCardId: z.number().nullable(),
  createdAt: z.string(),
});

const cardTheme = z.enum([
  "acido",
  "laranja",
  "gelo",
  "blackout",
  "ultravioleta",
  "alerta",
]);

const digitalCardShape = z.object({
  id: z.number(),
  nickname: z.string(),
  kind: z.enum(["debito", "credito"]),
  theme: cardTheme,
  number: z.string(),
  cvv: z.string(),
  expiry: z.string(),
  limitCents: z.number(),
  spentCents: z.number(),
  blocked: z.boolean(),
  createdAt: z.string(),
});

const nicknameField = z
  .string()
  .trim()
  .min(2, "Dê um apelido pro cartão (ex.: Netflix, Compras online).")
  .max(30, "Apelido muito longo.");

const cardLimitField = z
  .number()
  .int("Limite inválido.")
  .min(0, "Limite inválido.")
  .max(100_000_000, "Limite muito alto.");

const inviteShape = z.object({
  id: z.number(),
  code: z.string(),
  recipient: z.string(),
  used: z.boolean(),
  overdraftLimitCents: z.number(),
  createdAt: z.string(),
});

const overdraftLimitField = z
  .number()
  .int("Limite inválido.")
  .min(0, "Limite inválido.")
  .max(100_000_000, "Limite muito alto.");

const okResponse = z.object({ ok: z.literal(true) });

type Db = ReturnType<Ctx["db"]>;

async function loadAccount(db: Db) {
  const rows = await db.select().from(schema.account).limit(1);
  return rows[0] ?? null;
}

async function requireAccount(db: Db) {
  const acc = await loadAccount(db);
  if (!acc) throw new Error("Abra sua conta primeiro.");
  return acc;
}

/** Admin is owner-only: limits, invites, rates and the Shopping catalog. */
function requireOwner(ctx: Ctx) {
  if (!ctx.viewer?.isOwner) {
    throw new Error("Só o dono do CaboomBank pode mudar isso no Admin.");
  }
}

async function creditUsedCents(db: Db): Promise<number> {
  const rows = await db.select().from(schema.transactions);
  let used = 0;
  for (const t of rows) {
    if (t.kind === "credit_purchase") used += t.amountCents;
    if (t.kind === "invoice_payment") used -= t.amountCents;
  }
  return Math.max(0, used);
}

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * Money that can leave the account: balance plus the cheque especial the
 * admin made available. Spending may take the balance negative down to
 * -overdraftLimitCents; deposits bring it back up.
 */
function spendableCents(acc: { balanceCents: number; overdraftLimitCents: number }): number {
  return acc.balanceCents + acc.overdraftLimitCents;
}

function requireSpendable(
  acc: { balanceCents: number; overdraftLimitCents: number },
  amountCents: number,
) {
  const available = spendableCents(acc);
  if (amountCents > available) {
    throw new Error(
      acc.overdraftLimitCents > 0
        ? `Saldo + cheque especial insuficiente. Você tem ${brl(Math.max(0, available))} pra usar (saldo ${brl(acc.balanceCents)} + cheque especial de ${brl(acc.overdraftLimitCents)}).`
        : `Saldo insuficiente. Você tem ${brl(acc.balanceCents)} na conta.`,
    );
  }
}

function randomDigits(count: number): string {
  const bytes = new Uint8Array(count);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => String(b % 10)).join("");
}

/** 16-digit number on the CaboomBank 5312 range, Luhn-valid. */
function generateCardNumber(): string {
  const body = `5312${randomDigits(11)}`;
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    let d = Number(body[body.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${body}${check}`;
}

function generateCardSecrets(): { number: string; cvv: string; expiry: string } {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = String((now.getFullYear() + 5) % 100).padStart(2, "0");
  return {
    number: generateCardNumber(),
    cvv: randomDigits(3),
    expiry: `${month}/${year}`,
  };
}

async function loadDigitalCard(db: Db, id: number) {
  const rows = await db
    .select()
    .from(schema.digitalCards)
    .where(eq(schema.digitalCards.id, id))
    .limit(1);
  const card = rows[0];
  if (!card) throw new Error("Esse cartão digital não existe mais.");
  return card;
}

/** Total already spent with one digital card (its purchases in the ledger). */
async function digitalSpentCents(db: Db, cardId: number): Promise<number> {
  const rows = await db
    .select()
    .from(schema.transactions)
    .where(eq(schema.transactions.digitalCardId, cardId));
  return rows.reduce((sum, t) => sum + t.amountCents, 0);
}

function checkCardLimit(
  kind: "debito" | "credito",
  limitCents: number,
  creditLimitCents: number,
) {
  if (kind === "credito" && limitCents > creditLimitCents) {
    throw new Error(
      `O limite do cartão digital não pode passar do limite do crédito (${brl(creditLimitCents)}).`,
    );
  }
}

/* ---------------- empréstimos, poupança e shopping ---------------- */

/**
 * Rates live in `settings` and only the owner (Admin) changes them:
 * empréstimo juros ao ano (padrão 36%, teto 50%) e poupança rendimento ao
 * mês (padrão 5%, teto 50%). Parcelas fixas (Price).
 */
export const LOAN_MONTHS = [3, 6, 12, 18, 24, 36] as const;
export const MAX_RATE_BPS = 5000; // 50%

/** "5%", "2,5%", "36%" — bps to a pt-BR percent label. */
function fmtPct(bps: number): string {
  const pct = bps / 100;
  const text = Number.isInteger(pct)
    ? String(pct)
    : pct.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return `${text}%`;
}

/** Monthly equivalent of an annual rate: (1 + ano)^(1/12) − 1. */
function loanMonthlyRate(loanAnnualRateBps: number): number {
  return Math.pow(1 + loanAnnualRateBps / 10_000, 1 / 12) - 1;
}

function loanInstallmentCents(
  principalCents: number,
  months: number,
  loanAnnualRateBps: number,
): number {
  const i = loanMonthlyRate(loanAnnualRateBps);
  if (i <= 0) return Math.round(principalCents / months);
  return Math.round((principalCents * i) / (1 - Math.pow(1 + i, -months)));
}

/**
 * Yield accrued since the last credit, pro-rata over 30-day months at
 * the Admin monthly rate compounded: balance × ((1+taxa)^(dias/30) − 1).
 */
function pendingSavingsYieldCents(
  acc: {
    savingsBalanceCents: number;
    savingsLastYieldAt: Date | null;
  },
  savingsMonthlyRateBps: number,
): number {
  if (acc.savingsBalanceCents <= 0 || !acc.savingsLastYieldAt) return 0;
  const elapsedMs = Date.now() - acc.savingsLastYieldAt.getTime();
  if (elapsedMs <= 0) return 0;
  const months = elapsedMs / (30 * 24 * 60 * 60 * 1000);
  const rate = savingsMonthlyRateBps / 10_000;
  return Math.floor(acc.savingsBalanceCents * (Math.pow(1 + rate, months) - 1));
}

/**
 * Credits any pending poupança yield into the savings balance and returns
 * the updated savings figures, so deposit/withdraw/collect never lose it.
 * The caller persists the returned values with its own account update and
 * appends `yieldTx` to its batch when present.
 */
function settleSavingsYield(
  acc: {
    savingsBalanceCents: number;
    savingsYieldCents: number;
    savingsLastYieldAt: Date | null;
  },
  savingsMonthlyRateBps: number,
): {
  savingsBalanceCents: number;
  savingsYieldCents: number;
  creditedCents: number;
} {
  const creditedCents = pendingSavingsYieldCents(acc, savingsMonthlyRateBps);
  return {
    savingsBalanceCents: acc.savingsBalanceCents + creditedCents,
    savingsYieldCents: acc.savingsYieldCents + creditedCents,
    creditedCents,
  };
}

/** Bundled product photos the admin can pick from (client/src/assets/shop). */
const PRODUCT_IMAGE_KEYS = [
  "moletom",
  "sneaker",
  "puffer",
  "camiseta",
  "cargo",
  "fone",
  "mochila",
  "bone",
  "smartwatch",
  "oculos",
  "slide",
  "corta-vento",
  "bermuda",
  "caixa-som",
  "bag",
  "runner",
] as const;

/**
 * Default Caboom Shopping catalog, seeded once into `products` when the
 * settings row is first created; after that the admin owns the catalog
 * (add/edit/remove/hide) and it is never re-seeded over his changes.
 */
const DEFAULT_PRODUCTS = [
  { id: "moletom-blackout", name: "Moletom Blackout Caboom", category: "Streetwear", priceCents: 24_990, cashbackBps: 500, tag: "Mais vendido", imageKey: "moletom" },
  { id: "sneaker-chunky", name: "Sneaker Chunky Boom", category: "Sneakers", priceCents: 49_990, cashbackBps: 500, tag: "Novo", imageKey: "sneaker" },
  { id: "jaqueta-puffer", name: "Jaqueta Puffer Blackout", category: "Streetwear", priceCents: 39_990, cashbackBps: 500, tag: "", imageKey: "puffer" },
  { id: "camiseta-oversized", name: "Camiseta Oversized Caboom", category: "Streetwear", priceCents: 11_990, cashbackBps: 500, tag: "", imageKey: "camiseta" },
  { id: "calca-cargo", name: "Calça Cargo Utility", category: "Streetwear", priceCents: 21_990, cashbackBps: 500, tag: "", imageKey: "cargo" },
  { id: "fone-boom", name: "Fone Boom ANC", category: "Tech", priceCents: 34_990, cashbackBps: 500, tag: "Tech", imageKey: "fone" },
  { id: "mochila-street", name: "Mochila Street Caboom", category: "Acessórios", priceCents: 19_990, cashbackBps: 500, tag: "", imageKey: "mochila" },
  { id: "bone-snapback", name: "Boné Snapback Caboom", category: "Acessórios", priceCents: 8_990, cashbackBps: 500, tag: "", imageKey: "bone" },
  { id: "smartwatch-boom", name: "Smartwatch Boom Watch", category: "Tech", priceCents: 44_990, cashbackBps: 500, tag: "Novo", imageKey: "smartwatch" },
  { id: "oculos-blackout", name: "Óculos Blackout Caboom", category: "Acessórios", priceCents: 14_990, cashbackBps: 500, tag: "", imageKey: "oculos" },
  { id: "slide-boom", name: "Chinelo Slide Boom", category: "Sneakers", priceCents: 9_990, cashbackBps: 500, tag: "", imageKey: "slide" },
  { id: "corta-vento", name: "Jaqueta Corta-Vento Caboom", category: "Streetwear", priceCents: 27_990, cashbackBps: 500, tag: "Novo", imageKey: "corta-vento" },
  { id: "bermuda-cargo", name: "Bermuda Cargo Caboom", category: "Streetwear", priceCents: 16_990, cashbackBps: 500, tag: "", imageKey: "bermuda" },
  { id: "caixa-som-boom", name: "Caixa de Som Boom Portátil", category: "Tech", priceCents: 29_990, cashbackBps: 500, tag: "Tech", imageKey: "caixa-som" },
  { id: "bag-crossbody", name: "Bag Crossbody Caboom", category: "Acessórios", priceCents: 17_990, cashbackBps: 500, tag: "", imageKey: "bag" },
  { id: "tenis-runner", name: "Tênis Runner Blackout", category: "Sneakers", priceCents: 39_990, cashbackBps: 500, tag: "Novo", imageKey: "runner" },
] as const;

type SettingsRow = typeof schema.settings.$inferSelect;

/** Loads admin settings, creating them (and the default catalog) once. */
async function ensureSettings(db: Db): Promise<SettingsRow> {
  const rows = await db.select().from(schema.settings).limit(1);
  const existing = rows[0];
  if (existing) return existing;
  const created: SettingsRow = {
    id: 1,
    loanAnnualRateBps: 3600,
    savingsMonthlyRateBps: 500,
    loanMaxCents: 10_000_000,
  };
  await db.insert(schema.settings).values(created);
  await db.insert(schema.products).values(
    DEFAULT_PRODUCTS.map((prod, i) => ({
      ...prod,
      active: true,
      sortOrder: i,
    })),
  );
  return created;
}

async function loadProducts(db: Db) {
  const rows = await db.select().from(schema.products);
  return rows.sort(
    (a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime(),
  );
}

function productOut(prod: typeof schema.products.$inferSelect) {
  return {
    id: prod.id,
    name: prod.name,
    category: prod.category,
    priceCents: prod.priceCents,
    cashbackBps: prod.cashbackBps,
    tag: prod.tag,
    imageKey: prod.imageKey,
    active: prod.active,
  };
}

async function runBatch(db: Db, statements: BatchItem<"sqlite">[]) {
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
}

export const Actions = {
  getState: defineAction({
    description:
      "Returns the CaboomBank account (or null before opening), whether the viewer is the owner (Admin), the admin settings (loan interest, poupança yield, pre-approved ceiling), credit usage, poupança with pending yield, loans, the Caboom Shopping catalog and orders, digital cards, invites, and the transaction ledger, newest first.",
    request: z.object({}),
    response: z.object({
      isOwner: z.boolean(),
      settings: settingsShape,
      account: accountShape.nullable(),
      digitalCards: z.array(digitalCardShape),
      invites: z.array(inviteShape),
      loans: z.array(loanShape),
      products: z.array(productShape),
      orders: z.array(orderShape),
      transactions: z.array(transactionShape),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const cfg = await ensureSettings(db);
      const settings = {
        loanAnnualRateBps: cfg.loanAnnualRateBps,
        savingsMonthlyRateBps: cfg.savingsMonthlyRateBps,
        loanMaxCents: cfg.loanMaxCents,
      };
      const productRows = await loadProducts(db);
      const acc = await loadAccount(db);
      if (!acc)
        return {
          isOwner: ctx.viewer?.isOwner ?? false,
          settings,
          account: null,
          digitalCards: [],
          invites: [],
          loans: [],
          products: productRows.map(productOut),
          orders: [],
          transactions: [],
        };
      const loanRows = await db
        .select()
        .from(schema.loans)
        .orderBy(desc(schema.loans.id));
      const orderRows = await db
        .select()
        .from(schema.orders)
        .orderBy(desc(schema.orders.id))
        .limit(50);
      const inviteRows = await db
        .select()
        .from(schema.invites)
        .orderBy(desc(schema.invites.id));
      const txs = await db
        .select()
        .from(schema.transactions)
        .orderBy(desc(schema.transactions.id))
        .limit(200);
      const cards = await db
        .select()
        .from(schema.digitalCards)
        .orderBy(desc(schema.digitalCards.id));
      const allTxs = await db.select().from(schema.transactions);
      const spentByCard = new Map<number, number>();
      for (const t of allTxs) {
        if (t.digitalCardId != null) {
          spentByCard.set(
            t.digitalCardId,
            (spentByCard.get(t.digitalCardId) ?? 0) + t.amountCents,
          );
        }
      }
      return {
        isOwner: ctx.viewer?.isOwner ?? false,
        settings,
        account: {
          holderName: acc.holderName,
          balanceCents: acc.balanceCents,
          creditLimitCents: acc.creditLimitCents,
          overdraftLimitCents: acc.overdraftLimitCents,
          creditUsedCents: await creditUsedCents(db),
          debitTheme: acc.debitTheme,
          creditTheme: acc.creditTheme,
          debitBlocked: acc.debitBlocked,
          creditBlocked: acc.creditBlocked,
          savingsBalanceCents: acc.savingsBalanceCents,
          savingsYieldCents: acc.savingsYieldCents,
          savingsPendingYieldCents: pendingSavingsYieldCents(acc, cfg.savingsMonthlyRateBps),
          profilePhotoUrl: acc.profilePhotoKey
            ? await ctx.blobs.getUrl(acc.profilePhotoKey)
            : null,
          createdAt: acc.createdAt.toISOString(),
        },
        digitalCards: cards.map((c) => ({
          id: c.id,
          nickname: c.nickname,
          kind: c.kind,
          theme: c.theme,
          number: c.number,
          cvv: c.cvv,
          expiry: c.expiry,
          limitCents: c.limitCents,
          spentCents: spentByCard.get(c.id) ?? 0,
          blocked: c.blocked,
          createdAt: c.createdAt.toISOString(),
        })),
        invites: inviteRows.map((i) => ({
          id: i.id,
          code: i.code,
          recipient: i.recipient,
          used: i.used,
          overdraftLimitCents: i.overdraftLimitCents,
          createdAt: i.createdAt.toISOString(),
        })),
        loans: loanRows.map((l) => ({
          id: l.id,
          purpose: l.purpose,
          principalCents: l.principalCents,
          months: l.months,
          monthlyRateBps: l.monthlyRateBps,
          installmentCents: l.installmentCents,
          totalCents: l.totalCents,
          paidCents: l.paidCents,
          paidInstallments: l.paidInstallments,
          status: l.status,
          createdAt: l.createdAt.toISOString(),
        })),
        products: productRows.map(productOut),
        orders: orderRows.map((o) => ({
          id: o.id,
          productId: o.productId,
          productName: o.productName,
          unitPriceCents: o.unitPriceCents,
          quantity: o.quantity,
          totalCents: o.totalCents,
          cashbackCents: o.cashbackCents,
          paymentMethod: o.paymentMethod,
          status: o.status,
          createdAt: o.createdAt.toISOString(),
        })),
        transactions: txs.map((t) => ({
          id: t.id,
          kind: t.kind,
          description: t.description,
          counterparty: t.counterparty,
          amountCents: t.amountCents,
          digitalCardId: t.digitalCardId,
          createdAt: t.createdAt.toISOString(),
        })),
      };
    },
  }),

  openAccount: defineAction({
    description:
      "Opens the CaboomBank account with the holder name and an optional initial deposit entered by the user.",
    request: z.object({
      holderName: z
        .string()
        .trim()
        .min(2, "Informe o nome do titular.")
        .max(40, "Nome muito longo."),
      initialDepositCents: z.number().int().min(0).max(100_000_000).default(0),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const existing = await loadAccount(db);
      if (existing) throw new Error("Sua conta já está aberta.");
      await db.insert(schema.account).values({
        id: 1,
        holderName: args.holderName,
        balanceCents: args.initialDepositCents,
      });
      if (args.initialDepositCents > 0) {
        await db.insert(schema.transactions).values({
          kind: "deposit",
          description: "Depósito inicial",
          counterparty: "Abertura de conta",
          amountCents: args.initialDepositCents,
        });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deposit: defineAction({
    description: "Registers money coming into the account (Pix recebido / depósito) and adds it to the balance.",
    request: z.object({
      amountCents,
      from: z.string().trim().max(60).default(""),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      await db.batch([
        db
          .update(schema.account)
          .set({ balanceCents: acc.balanceCents + args.amountCents })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "deposit",
          description: "Pix recebido",
          counterparty: args.from || "Depósito",
          amountCents: args.amountCents,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  transferPix: defineAction({
    description: "Sends a Pix transfer to a named recipient, debiting the balance and, if needed, the cheque especial.",
    request: z.object({
      amountCents,
      recipient: z
        .string()
        .trim()
        .min(2, "Informe quem vai receber.")
        .max(60, "Nome muito longo."),
      pixKey: z.string().trim().max(80).default(""),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      requireSpendable(acc, args.amountCents);
      await db.batch([
        db
          .update(schema.account)
          .set({ balanceCents: acc.balanceCents - args.amountCents })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "pix_out",
          description: "Pix enviado",
          counterparty: args.pixKey
            ? `${args.recipient} · ${args.pixKey}`
            : args.recipient,
          amountCents: args.amountCents,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  payBill: defineAction({
    description: "Pays a bill (boleto) from the balance and, if needed, the cheque especial.",
    request: z.object({
      amountCents,
      description: z
        .string()
        .trim()
        .min(2, "Descreva o boleto.")
        .max(60, "Descrição muito longa."),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      requireSpendable(acc, args.amountCents);
      await db.batch([
        db
          .update(schema.account)
          .set({ balanceCents: acc.balanceCents - args.amountCents })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "bill",
          description: "Boleto pago",
          counterparty: args.description,
          amountCents: args.amountCents,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  creditPurchase: defineAction({
    description:
      "Registers a purchase on the credit card, adding to the current invoice up to the available limit.",
    request: z.object({
      amountCents,
      description: z
        .string()
        .trim()
        .min(2, "Descreva a compra.")
        .max(60, "Descrição muito longa."),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      if (acc.creditBlocked) {
        throw new Error("Seu cartão de crédito está bloqueado. Desbloqueie na aba Cartões.");
      }
      const used = await creditUsedCents(db);
      const available = acc.creditLimitCents - used;
      if (args.amountCents > available) {
        throw new Error(
          `Limite insuficiente. Você tem ${brl(Math.max(0, available))} de limite disponível.`,
        );
      }
      await db.insert(schema.transactions).values({
        kind: "credit_purchase",
        description: args.description,
        counterparty: "Cartão de crédito",
        amountCents: args.amountCents,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  payInvoice: defineAction({
    description: "Pays part or all of the credit card invoice from the balance and, if needed, the cheque especial.",
    request: z.object({ amountCents }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const used = await creditUsedCents(db);
      if (used <= 0) throw new Error("Sua fatura está zerada. Nada pra pagar.");
      if (args.amountCents > used) {
        throw new Error(`Sua fatura é de ${brl(used)}. Pague até esse valor.`);
      }
      requireSpendable(acc, args.amountCents);
      await db.batch([
        db
          .update(schema.account)
          .set({ balanceCents: acc.balanceCents - args.amountCents })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "invoice_payment",
          description: "Pagamento de fatura",
          counterparty: "Cartão de crédito",
          amountCents: args.amountCents,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateCard: defineAction({
    description:
      "Changes a card's color theme and/or blocked state (debito themes: acido/laranja/gelo; credito: blackout/ultravioleta/alerta).",
    request: z.object({
      kind: z.enum(["debito", "credito"]),
      theme: z
        .enum(["acido", "laranja", "gelo", "blackout", "ultravioleta", "alerta"])
        .optional(),
      blocked: z.boolean().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      const debitThemes = ["acido", "laranja", "gelo"];
      if (args.theme) {
        const valid =
          args.kind === "debito"
            ? debitThemes.includes(args.theme)
            : !debitThemes.includes(args.theme);
        if (!valid) throw new Error("Essa cor não existe pra esse cartão.");
      }
      const patch: Partial<typeof schema.account.$inferInsert> = {};
      if (args.kind === "debito") {
        if (args.theme) patch.debitTheme = args.theme as "acido" | "laranja" | "gelo";
        if (args.blocked !== undefined) patch.debitBlocked = args.blocked;
      } else {
        if (args.theme)
          patch.creditTheme = args.theme as "blackout" | "ultravioleta" | "alerta";
        if (args.blocked !== undefined) patch.creditBlocked = args.blocked;
      }
      if (Object.keys(patch).length === 0) return { ok: true };
      await db.update(schema.account).set(patch).where(eq(schema.account.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateLimit: defineAction({
    description: "Sets the credit card limit; it cannot be lower than the current invoice.",
    request: z.object({
      limitCents: z
        .number()
        .int()
        .min(0, "Limite inválido.")
        .max(100_000_000, "Limite muito alto."),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      const used = await creditUsedCents(db);
      if (args.limitCents < used) {
        throw new Error(
          `O limite não pode ficar abaixo da fatura atual de ${brl(used)}.`,
        );
      }
      await db
        .update(schema.account)
        .set({ creditLimitCents: args.limitCents })
        .where(eq(schema.account.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateOverdraftLimit: defineAction({
    description:
      "Admin: sets the cheque especial (overdraft) limit made available on the account; it cannot be lower than the amount already in use (negative balance).",
    request: z.object({ limitCents: overdraftLimitField }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const inUse = Math.max(0, -acc.balanceCents);
      if (args.limitCents < inUse) {
        throw new Error(
          `Você já está usando ${brl(inUse)} do cheque especial. O limite não pode ficar abaixo disso.`,
        );
      }
      await db
        .update(schema.account)
        .set({ overdraftLimitCents: args.limitCents })
        .where(eq(schema.account.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateHolder: defineAction({
    description: "Renames the account holder shown on the cards.",
    request: z.object({
      holderName: z
        .string()
        .trim()
        .min(2, "Informe o nome do titular.")
        .max(40, "Nome muito longo."),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      await db
        .update(schema.account)
        .set({ holderName: args.holderName })
        .where(eq(schema.account.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  createDigitalCard: defineAction({
    description:
      "Creates a digital (virtual) card for online purchases with a nickname, debit/credit function, color, and optional spending limit (0 = no extra limit); number, CVV and expiry are generated.",
    request: z.object({
      nickname: nicknameField,
      kind: z.enum(["debito", "credito"]),
      theme: cardTheme,
      limitCents: cardLimitField.default(0),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      checkCardLimit(args.kind, args.limitCents, acc.creditLimitCents);
      const existing = await db.select().from(schema.digitalCards);
      if (existing.length >= 10) {
        throw new Error(
          "Você já tem 10 cartões digitais. Exclui um pra criar outro.",
        );
      }
      await db.insert(schema.digitalCards).values({
        nickname: args.nickname,
        kind: args.kind,
        theme: args.theme,
        limitCents: args.limitCents,
        ...generateCardSecrets(),
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateDigitalCard: defineAction({
    description:
      "Edits a digital card's nickname, color, spending limit and/or blocked state.",
    request: z.object({
      id: z.number().int().positive(),
      nickname: nicknameField.optional(),
      theme: cardTheme.optional(),
      limitCents: cardLimitField.optional(),
      blocked: z.boolean().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const card = await loadDigitalCard(db, args.id);
      if (args.limitCents !== undefined) {
        checkCardLimit(card.kind, args.limitCents, acc.creditLimitCents);
        const spent = await digitalSpentCents(db, card.id);
        if (args.limitCents > 0 && args.limitCents < spent) {
          throw new Error(
            `Esse cartão já gastou ${brl(spent)}. O limite não pode ficar abaixo disso.`,
          );
        }
      }
      const patch: Partial<typeof schema.digitalCards.$inferInsert> = {};
      if (args.nickname !== undefined) patch.nickname = args.nickname;
      if (args.theme !== undefined) patch.theme = args.theme;
      if (args.limitCents !== undefined) patch.limitCents = args.limitCents;
      if (args.blocked !== undefined) patch.blocked = args.blocked;
      if (Object.keys(patch).length === 0) return { ok: true };
      await db
        .update(schema.digitalCards)
        .set(patch)
        .where(eq(schema.digitalCards.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  regenerateDigitalCard: defineAction({
    description:
      "Generates a brand-new number, CVV and expiry for a digital card, invalidating the old ones.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      await loadDigitalCard(db, args.id);
      await db
        .update(schema.digitalCards)
        .set(generateCardSecrets())
        .where(eq(schema.digitalCards.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteDigitalCard: defineAction({
    description: "Permanently deletes a digital card; its past purchases stay in the statement.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      await loadDigitalCard(db, args.id);
      await db
        .delete(schema.digitalCards)
        .where(eq(schema.digitalCards.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  useDigitalCard: defineAction({
    description:
      "Registers an online purchase paid with a digital card, respecting the card's own limit and blocked state; credit goes to the invoice, debit leaves the balance.",
    request: z.object({
      id: z.number().int().positive(),
      amountCents,
      description: z
        .string()
        .trim()
        .min(2, "Descreva a compra.")
        .max(60, "Descrição muito longa."),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const card = await loadDigitalCard(db, args.id);
      if (card.blocked) {
        throw new Error(
          `O cartão digital "${card.nickname}" está bloqueado. Desbloqueie pra usar.`,
        );
      }
      if (card.limitCents > 0) {
        const spent = await digitalSpentCents(db, card.id);
        const remaining = card.limitCents - spent;
        if (args.amountCents > remaining) {
          throw new Error(
            `Limite do cartão "${card.nickname}" estourado. Restam ${brl(Math.max(0, remaining))} de ${brl(card.limitCents)}.`,
          );
        }
      }
      const counterparty = `Cartão digital ${card.nickname} · •••• ${card.number.slice(-4)}`;
      if (card.kind === "credito") {
        if (acc.creditBlocked) {
          throw new Error(
            "Seu cartão de crédito está bloqueado. Desbloqueie na aba Cartões.",
          );
        }
        const used = await creditUsedCents(db);
        const available = acc.creditLimitCents - used;
        if (args.amountCents > available) {
          throw new Error(
            `Limite de crédito insuficiente. Você tem ${brl(Math.max(0, available))} disponível.`,
          );
        }
        await db.insert(schema.transactions).values({
          kind: "credit_purchase",
          description: args.description,
          counterparty,
          amountCents: args.amountCents,
          digitalCardId: card.id,
        });
      } else {
        if (acc.debitBlocked) {
          throw new Error(
            "Seu cartão de débito está bloqueado. Desbloqueie na aba Cartões.",
          );
        }
        requireSpendable(acc, args.amountCents);
        await db.batch([
          db
            .update(schema.account)
            .set({ balanceCents: acc.balanceCents - args.amountCents })
            .where(eq(schema.account.id, 1)),
          db.insert(schema.transactions).values({
            kind: "debit_purchase",
            description: args.description,
            counterparty,
            amountCents: args.amountCents,
            digitalCardId: card.id,
          }),
        ]);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateProfilePhoto: defineAction({
    description:
      "Sets the account holder's profile photo from an uploaded image (JPEG, PNG or WebP, up to ~4 MB), replacing any previous photo.",
    request: z.object({
      dataBase64: z
        .string()
        .min(1, "Escolha uma foto.")
        .max(6_000_000, "Foto muito grande. Escolha uma menor."),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"], {
        message: "Formato não aceito. Use JPG, PNG ou WebP.",
      }),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      let bytes: Uint8Array;
      try {
        const binary = atob(args.dataBase64);
        bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      } catch {
        throw new Error("Não consegui ler essa foto. Tenta outra.");
      }
      if (bytes.length === 0 || bytes.length > 4_500_000) {
        throw new Error("Foto muito grande. Escolha uma menor.");
      }
      const ext =
        args.mimeType === "image/png"
          ? "png"
          : args.mimeType === "image/webp"
            ? "webp"
            : "jpg";
      const key = `profile/photo-${Date.now()}-${randomDigits(6)}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      await db
        .update(schema.account)
        .set({ profilePhotoKey: key })
        .where(eq(schema.account.id, 1));
      if (acc.profilePhotoKey) {
        await ctx.blobs.delete(acc.profilePhotoKey).catch(() => undefined);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  removeProfilePhoto: defineAction({
    description: "Removes the profile photo, going back to the holder's initial.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      await db
        .update(schema.account)
        .set({ profilePhotoKey: null })
        .where(eq(schema.account.id, 1));
      if (acc.profilePhotoKey) {
        await ctx.blobs.delete(acc.profilePhotoKey).catch(() => undefined);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  createInvite: defineAction({
    description:
      "Generates a CaboomBank invite code the owner can send to someone, optionally noting who it is for.",
    request: z.object({
      recipient: z.string().trim().max(60, "Nome muito longo.").default(""),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      const existing = await db.select().from(schema.invites);
      if (existing.length >= 50) {
        throw new Error("Você já tem 50 convites. Exclui os antigos pra gerar mais.");
      }
      const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      const taken = new Set(existing.map((i) => i.code));
      let code = "";
      do {
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        code = `CABOOM-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")}`;
      } while (taken.has(code));
      await db.insert(schema.invites).values({ code, recipient: args.recipient });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setInviteUsed: defineAction({
    description:
      "Admin: approves an invite (used), or sends it back to waiting — which also removes any cheque especial made available to it.",
    request: z.object({
      id: z.number().int().positive(),
      used: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      await db
        .update(schema.invites)
        .set(
          args.used
            ? { used: true }
            : { used: false, overdraftLimitCents: 0 },
        )
        .where(eq(schema.invites.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setInviteOverdraft: defineAction({
    description:
      "Admin: makes a cheque especial (overdraft) limit available to an approved invite, or changes/removes it (0 removes).",
    request: z.object({
      id: z.number().int().positive(),
      limitCents: overdraftLimitField,
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      const rows = await db
        .select()
        .from(schema.invites)
        .where(eq(schema.invites.id, args.id))
        .limit(1);
      const invite = rows[0];
      if (!invite) throw new Error("Esse convite não existe mais.");
      if (!invite.used) {
        throw new Error(
          "Aprove o convite primeiro pra liberar o cheque especial pra essa pessoa.",
        );
      }
      await db
        .update(schema.invites)
        .set({ overdraftLimitCents: args.limitCents })
        .where(eq(schema.invites.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteInvite: defineAction({
    description: "Deletes an invite code permanently.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await requireAccount(db);
      await db.delete(schema.invites).where(eq(schema.invites.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------------- poupança (rendimento definido no Admin) ---------------- */

  savingsDeposit: defineAction({
    description:
      "Moves money from the account balance into the poupança, which yields the monthly rate set in the Admin; any pending yield is credited first.",
    request: z.object({ amountCents }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      if (args.amountCents > acc.balanceCents) {
        throw new Error(
          `Saldo insuficiente pra guardar. Você tem ${brl(Math.max(0, acc.balanceCents))} em conta (cheque especial não entra na poupança).`,
        );
      }
      const cfg = await ensureSettings(db);
      const settled = settleSavingsYield(acc, cfg.savingsMonthlyRateBps);
      const statements: BatchItem<"sqlite">[] = [
        db
          .update(schema.account)
          .set({
            balanceCents: acc.balanceCents - args.amountCents,
            savingsBalanceCents: settled.savingsBalanceCents + args.amountCents,
            savingsYieldCents: settled.savingsYieldCents,
            savingsLastYieldAt: new Date(),
          })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "savings_deposit",
          description: "Guardado na poupança",
          counterparty: `Poupança · ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês`,
          amountCents: args.amountCents,
        }),
      ];
      if (settled.creditedCents > 0) {
        statements.push(
          db.insert(schema.transactions).values({
            kind: "savings_yield",
            description: "Rendimento da poupança",
            counterparty: `Poupança · ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês`,
            amountCents: settled.creditedCents,
          }),
        );
      }
      await runBatch(db, statements);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  savingsWithdraw: defineAction({
    description:
      "Moves money from the poupança back to the account balance; any pending yield is credited first.",
    request: z.object({ amountCents }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const cfg = await ensureSettings(db);
      const settled = settleSavingsYield(acc, cfg.savingsMonthlyRateBps);
      if (args.amountCents > settled.savingsBalanceCents) {
        throw new Error(
          `Você tem ${brl(settled.savingsBalanceCents)} na poupança. Resgata até esse valor.`,
        );
      }
      const statements: BatchItem<"sqlite">[] = [
        db
          .update(schema.account)
          .set({
            balanceCents: acc.balanceCents + args.amountCents,
            savingsBalanceCents: settled.savingsBalanceCents - args.amountCents,
            savingsYieldCents: settled.savingsYieldCents,
            savingsLastYieldAt: new Date(),
          })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "savings_withdraw",
          description: "Resgate da poupança",
          counterparty: `Poupança · ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês`,
          amountCents: args.amountCents,
        }),
      ];
      if (settled.creditedCents > 0) {
        statements.push(
          db.insert(schema.transactions).values({
            kind: "savings_yield",
            description: "Rendimento da poupança",
            counterparty: `Poupança · ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês`,
            amountCents: settled.creditedCents,
          }),
        );
      }
      await runBatch(db, statements);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  collectSavingsYield: defineAction({
    description:
      "Credits the poupança yield accrued so far (Admin monthly rate, pro-rata) into the savings balance.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const cfg = await ensureSettings(db);
      const settled = settleSavingsYield(acc, cfg.savingsMonthlyRateBps);
      if (settled.creditedCents <= 0) {
        throw new Error(
          `Ainda não rendeu nada pra creditar. Deixa o dinheiro guardado que os ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês trabalham por você.`,
        );
      }
      await db.batch([
        db
          .update(schema.account)
          .set({
            savingsBalanceCents: settled.savingsBalanceCents,
            savingsYieldCents: settled.savingsYieldCents,
            savingsLastYieldAt: new Date(),
          })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.transactions).values({
          kind: "savings_yield",
          description: "Rendimento da poupança",
          counterparty: `Poupança · ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês`,
          amountCents: settled.creditedCents,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------------- empréstimos ---------------- */

  takeLoan: defineAction({
    description:
      "Contracts a personal loan at the annual interest rate set in the Admin (up to 50% per year, fixed installments, up to the pre-approved ceiling set in the Admin) and credits the amount to the balance.",
    request: z.object({
      amountCents: z
        .number({ message: "Informe quanto você quer pegar." })
        .int("Valor inválido.")
        .min(10_000, "Empréstimo mínimo de R$ 100,00.")
        .max(100_000_000, "Valor acima do limite por operação."),
      months: z.union([
        z.literal(3),
        z.literal(6),
        z.literal(12),
        z.literal(18),
        z.literal(24),
        z.literal(36),
      ]),
      purpose: z.string().trim().max(40, "Descrição muito longa.").default(""),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const cfg = await ensureSettings(db);
      if (args.amountCents > cfg.loanMaxCents) {
        throw new Error(
          `Seu pré-aprovado é de até ${brl(cfg.loanMaxCents)}.`,
        );
      }
      const existing = await db.select().from(schema.loans);
      const active = existing.filter((l) => l.status === "ativo");
      if (active.length >= 5) {
        throw new Error(
          "Você já tem 5 empréstimos ativos. Quita um pra contratar outro.",
        );
      }
      const installmentCents = loanInstallmentCents(
        args.amountCents,
        args.months,
        cfg.loanAnnualRateBps,
      );
      const totalCents = installmentCents * args.months;
      await db.batch([
        db
          .update(schema.account)
          .set({ balanceCents: acc.balanceCents + args.amountCents })
          .where(eq(schema.account.id, 1)),
        db.insert(schema.loans).values({
          purpose: args.purpose,
          principalCents: args.amountCents,
          months: args.months,
          monthlyRateBps: Math.round(loanMonthlyRate(cfg.loanAnnualRateBps) * 10_000),
          installmentCents,
          totalCents,
        }),
        db.insert(schema.transactions).values({
          kind: "loan_in",
          description: "Empréstimo na conta",
          counterparty: args.purpose
            ? `Empréstimo · ${args.purpose}`
            : `Empréstimo · ${args.months}x de ${brl(installmentCents)}`,
          amountCents: args.amountCents,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  payLoanInstallment: defineAction({
    description:
      "Pays the next installment of an active loan from the balance (and cheque especial if needed); with payoff=true settles the whole remaining amount.",
    request: z.object({
      id: z.number().int().positive(),
      payoff: z.boolean().default(false),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      const rows = await db
        .select()
        .from(schema.loans)
        .where(eq(schema.loans.id, args.id))
        .limit(1);
      const loan = rows[0];
      if (!loan) throw new Error("Esse empréstimo não existe mais.");
      if (loan.status === "quitado") {
        throw new Error("Esse empréstimo já está quitado.");
      }
      const remaining = loan.totalCents - loan.paidCents;
      const amount = args.payoff
        ? remaining
        : Math.min(loan.installmentCents, remaining);
      requireSpendable(acc, amount);
      const paidCents = loan.paidCents + amount;
      const done = paidCents >= loan.totalCents;
      await db.batch([
        db
          .update(schema.account)
          .set({ balanceCents: acc.balanceCents - amount })
          .where(eq(schema.account.id, 1)),
        db
          .update(schema.loans)
          .set({
            paidCents,
            paidInstallments: done
              ? loan.months
              : loan.paidInstallments + 1,
            status: done ? "quitado" : "ativo",
          })
          .where(eq(schema.loans.id, loan.id)),
        db.insert(schema.transactions).values({
          kind: "loan_payment",
          description: done
            ? "Empréstimo quitado"
            : `Parcela ${loan.paidInstallments + 1}/${loan.months} do empréstimo`,
          counterparty: loan.purpose
            ? `Empréstimo · ${loan.purpose}`
            : "Empréstimo CaboomBank",
          amountCents: amount,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------------- caboom shopping ---------------- */

  buyProduct: defineAction({
    description:
      "Buys a Caboom Shopping product paying from the balance or the credit invoice, credits the product's cashback back to the balance, and records the order.",
    request: z.object({
      productId: z.string().min(1, "Escolha um produto."),
      quantity: z
        .number()
        .int("Quantidade inválida.")
        .min(1, "Quantidade inválida.")
        .max(10, "Máximo de 10 por pedido."),
      paymentMethod: z.enum(["saldo", "credito"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await requireAccount(db);
      await ensureSettings(db);
      const rows = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, args.productId))
        .limit(1);
      const product = rows[0];
      if (!product || !product.active)
        throw new Error("Esse produto saiu do Shopping.");
      const totalCents = product.priceCents * args.quantity;
      const cashbackCents = Math.round((totalCents * product.cashbackBps) / 10_000);
      const label =
        args.quantity > 1
          ? `${product.name} ×${args.quantity}`
          : product.name;
      const statements: BatchItem<"sqlite">[] = [
        db.insert(schema.orders).values({
          productId: product.id,
          productName: product.name,
          unitPriceCents: product.priceCents,
          quantity: args.quantity,
          totalCents,
          cashbackCents,
          paymentMethod: args.paymentMethod,
        }),
      ];
      if (args.paymentMethod === "credito") {
        if (acc.creditBlocked) {
          throw new Error(
            "Seu cartão de crédito está bloqueado. Desbloqueie na aba Cartões ou paga com saldo.",
          );
        }
        const used = await creditUsedCents(db);
        const available = acc.creditLimitCents - used;
        if (totalCents > available) {
          throw new Error(
            `Limite de crédito insuficiente. Você tem ${brl(Math.max(0, available))} disponível.`,
          );
        }
        statements.push(
          db
            .update(schema.account)
            .set({ balanceCents: acc.balanceCents + cashbackCents })
            .where(eq(schema.account.id, 1)),
          db.insert(schema.transactions).values({
            kind: "credit_purchase",
            description: label,
            counterparty: "Caboom Shopping · crédito",
            amountCents: totalCents,
          }),
        );
      } else {
        requireSpendable(acc, totalCents);
        statements.push(
          db
            .update(schema.account)
            .set({
              balanceCents: acc.balanceCents - totalCents + cashbackCents,
            })
            .where(eq(schema.account.id, 1)),
          db.insert(schema.transactions).values({
            kind: "shopping_purchase",
            description: label,
            counterparty: "Caboom Shopping · saldo",
            amountCents: totalCents,
          }),
        );
      }
      if (cashbackCents > 0) {
        statements.push(
          db.insert(schema.transactions).values({
            kind: "cashback",
            description: "Cashback do Shopping",
            counterparty: `Caboom Shopping · ${label}`,
            amountCents: cashbackCents,
          }),
        );
      }
      await runBatch(db, statements);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------------- admin (só o dono) ---------------- */

  updateSettings: defineAction({
    description:
      "Admin (owner only): changes the loan interest rate (annual, up to 50%), the poupança yield (monthly, up to 50%) and/or the pre-approved loan ceiling. Pending poupança yield is credited at the old rate first.",
    request: z.object({
      loanAnnualRateBps: z
        .number()
        .int("Juros inválidos.")
        .min(0, "Juros inválidos.")
        .max(MAX_RATE_BPS, "Juros de até 50% ao ano.")
        .optional(),
      savingsMonthlyRateBps: z
        .number()
        .int("Rendimento inválido.")
        .min(0, "Rendimento inválido.")
        .max(MAX_RATE_BPS, "Rendimento de até 50% ao mês.")
        .optional(),
      loanMaxCents: z
        .number()
        .int("Valor inválido.")
        .min(10_000, "Pré-aprovado mínimo de R$ 100,00.")
        .max(100_000_000, "Pré-aprovado muito alto.")
        .optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const cfg = await ensureSettings(db);
      const patch: Partial<SettingsRow> = {};
      if (args.loanAnnualRateBps !== undefined)
        patch.loanAnnualRateBps = args.loanAnnualRateBps;
      if (args.savingsMonthlyRateBps !== undefined)
        patch.savingsMonthlyRateBps = args.savingsMonthlyRateBps;
      if (args.loanMaxCents !== undefined) patch.loanMaxCents = args.loanMaxCents;
      if (Object.keys(patch).length === 0) return { ok: true };
      const statements: BatchItem<"sqlite">[] = [
        db.update(schema.settings).set(patch).where(eq(schema.settings.id, 1)),
      ];
      // Credit pending yield at the old rate before the new one takes over.
      if (
        args.savingsMonthlyRateBps !== undefined &&
        args.savingsMonthlyRateBps !== cfg.savingsMonthlyRateBps
      ) {
        const acc = await loadAccount(db);
        if (acc) {
          const settled = settleSavingsYield(acc, cfg.savingsMonthlyRateBps);
          if (settled.creditedCents > 0) {
            statements.push(
              db
                .update(schema.account)
                .set({
                  savingsBalanceCents: settled.savingsBalanceCents,
                  savingsYieldCents: settled.savingsYieldCents,
                  savingsLastYieldAt: new Date(),
                })
                .where(eq(schema.account.id, 1)),
              db.insert(schema.transactions).values({
                kind: "savings_yield",
                description: "Rendimento da poupança",
                counterparty: `Poupança · ${fmtPct(cfg.savingsMonthlyRateBps)} ao mês`,
                amountCents: settled.creditedCents,
              }),
            );
          } else if (acc.savingsBalanceCents > 0) {
            statements.push(
              db
                .update(schema.account)
                .set({ savingsLastYieldAt: new Date() })
                .where(eq(schema.account.id, 1)),
            );
          }
        }
      }
      await runBatch(db, statements);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  createProduct: defineAction({
    description:
      "Admin (owner only): adds a product to the Caboom Shopping catalog with name, category, price, cashback (up to 50%), tag and a bundled photo.",
    request: z.object({
      name: z.string().trim().min(2, "Dê um nome pro produto.").max(60, "Nome muito longo."),
      category: z.string().trim().min(2, "Informe a categoria.").max(30, "Categoria muito longa."),
      priceCents: z
        .number()
        .int("Preço inválido.")
        .min(1, "Preço precisa ser maior que zero.")
        .max(100_000_000, "Preço muito alto."),
      cashbackBps: z
        .number()
        .int("Cashback inválido.")
        .min(0, "Cashback inválido.")
        .max(MAX_RATE_BPS, "Cashback de até 50%.")
        .default(500),
      tag: z.string().trim().max(20, "Selo muito longo.").default(""),
      imageKey: z.enum([...PRODUCT_IMAGE_KEYS, ""]).default(""),
      active: z.boolean().default(true),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await ensureSettings(db);
      const existing = await db.select().from(schema.products);
      if (existing.length >= 60) {
        throw new Error("O Shopping já tem 60 produtos. Exclui um pra pôr outro.");
      }
      const slug =
        args.name
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 40) || "produto";
      const taken = new Set(existing.map((prod) => prod.id));
      let id = slug;
      while (taken.has(id)) id = `${slug}-${randomDigits(4)}`;
      const sortOrder =
        existing.reduce((max, prod) => Math.max(max, prod.sortOrder), -1) + 1;
      await db.insert(schema.products).values({
        id,
        name: args.name,
        category: args.category,
        priceCents: args.priceCents,
        cashbackBps: args.cashbackBps,
        tag: args.tag,
        imageKey: args.imageKey,
        active: args.active,
        sortOrder,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateProduct: defineAction({
    description:
      "Admin (owner only): edits a Caboom Shopping product (name, category, price, cashback up to 50%, tag, photo, visible/hidden). Past orders keep their snapshot.",
    request: z.object({
      id: z.string().min(1, "Escolha um produto."),
      name: z.string().trim().min(2, "Dê um nome pro produto.").max(60, "Nome muito longo.").optional(),
      category: z.string().trim().min(2, "Informe a categoria.").max(30, "Categoria muito longa.").optional(),
      priceCents: z
        .number()
        .int("Preço inválido.")
        .min(1, "Preço precisa ser maior que zero.")
        .max(100_000_000, "Preço muito alto.")
        .optional(),
      cashbackBps: z
        .number()
        .int("Cashback inválido.")
        .min(0, "Cashback inválido.")
        .max(MAX_RATE_BPS, "Cashback de até 50%.")
        .optional(),
      tag: z.string().trim().max(20, "Selo muito longo.").optional(),
      imageKey: z.enum([...PRODUCT_IMAGE_KEYS, ""]).optional(),
      active: z.boolean().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await ensureSettings(db);
      const rows = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, args.id))
        .limit(1);
      if (!rows[0]) throw new Error("Esse produto não existe mais.");
      const patch: Partial<typeof schema.products.$inferInsert> = {};
      if (args.name !== undefined) patch.name = args.name;
      if (args.category !== undefined) patch.category = args.category;
      if (args.priceCents !== undefined) patch.priceCents = args.priceCents;
      if (args.cashbackBps !== undefined) patch.cashbackBps = args.cashbackBps;
      if (args.tag !== undefined) patch.tag = args.tag;
      if (args.imageKey !== undefined) patch.imageKey = args.imageKey;
      if (args.active !== undefined) patch.active = args.active;
      if (Object.keys(patch).length === 0) return { ok: true };
      await db
        .update(schema.products)
        .set(patch)
        .where(eq(schema.products.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteProduct: defineAction({
    description:
      "Admin (owner only): permanently removes a product from the Caboom Shopping catalog. Past orders stay in Meus pedidos.",
    request: z.object({ id: z.string().min(1, "Escolha um produto.") }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await ensureSettings(db);
      await db.delete(schema.products).where(eq(schema.products.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  resetAccount: defineAction({
    description:
      "Closes the account and erases all transactions, digital cards, loans and orders, returning the app to the account-opening screen. Admin settings and the Shopping catalog stay.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const acc = await loadAccount(db);
      await db.batch([
        db.delete(schema.transactions),
        db.delete(schema.digitalCards),
        db.delete(schema.invites),
        db.delete(schema.loans),
        db.delete(schema.orders),
        db.delete(schema.account),
      ]);
      if (acc?.profilePhotoKey) {
        await ctx.blobs.delete(acc.profilePhotoKey).catch(() => undefined);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
