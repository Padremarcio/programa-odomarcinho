import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Single CaboomBank account (id = 1), created by the user on first open.
export const account = sqliteTable("account", {
  id: integer("id").primaryKey(),
  holderName: text("holder_name").notNull(),
  balanceCents: integer("balance_cents").notNull().default(0),
  creditLimitCents: integer("credit_limit_cents").notNull().default(500000),
  // Cheque especial (overdraft) the admin makes available on the account.
  // The owner's own limit is R$ 100.000,00; spending may take the balance
  // down to -overdraftLimitCents. The admin can change it in Perfil.
  overdraftLimitCents: integer("overdraft_limit_cents")
    .notNull()
    .default(10000000),
  debitTheme: text("debit_theme", {
    enum: ["acido", "laranja", "gelo"],
  })
    .notNull()
    .default("acido"),
  creditTheme: text("credit_theme", {
    enum: ["blackout", "ultravioleta", "alerta"],
  })
    .notNull()
    .default("blackout"),
  debitBlocked: integer("debit_blocked", { mode: "boolean" })
    .notNull()
    .default(false),
  creditBlocked: integer("credit_blocked", { mode: "boolean" })
    .notNull()
    .default(false),
  // Poupança CaboomBank: rende 5% ao mês. `savingsYieldCents` is the total
  // yield already credited; pending yield accrues from `savingsLastYieldAt`
  // and is credited on collect/deposit/withdraw.
  savingsBalanceCents: integer("savings_balance_cents").notNull().default(0),
  savingsYieldCents: integer("savings_yield_cents").notNull().default(0),
  savingsLastYieldAt: integer("savings_last_yield_at", {
    mode: "timestamp_ms",
  }),
  // Blob key of the profile photo the user uploaded (null = initial letter).
  profilePhotoKey: text("profile_photo_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Virtual cards the user creates for online purchases. Each has its own
// generated number/CVV/expiry, nickname, color, optional spending limit
// (0 = no extra limit beyond balance/credit limit) and blocked state.
export const digitalCards = sqliteTable("digital_cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nickname: text("nickname").notNull(),
  kind: text("kind", { enum: ["debito", "credito"] })
    .notNull()
    .default("credito"),
  theme: text("theme", {
    enum: ["acido", "laranja", "gelo", "blackout", "ultravioleta", "alerta"],
  })
    .notNull()
    .default("ultravioleta"),
  number: text("number").notNull(),
  cvv: text("cvv").notNull(),
  expiry: text("expiry").notNull(),
  limitCents: integer("limit_cents").notNull().default(0),
  blocked: integer("blocked", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Invite codes the owner generates to send to people he wants in CaboomBank.
// `used` is the admin approval: once an invite is approved, the admin can
// make a cheque especial (overdraft) limit available to that invitee.
export const invites = sqliteTable("invites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull(),
  recipient: text("recipient").notNull().default(""),
  used: integer("used", { mode: "boolean" }).notNull().default(false),
  overdraftLimitCents: integer("overdraft_limit_cents").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Empréstimos contratados no app: principal cai na conta na contratação e
// volta em parcelas fixas (tabela Price). `paidCents`/`paidInstallments`
// track repayment; status flips to 'quitado' when the total is covered.
export const loans = sqliteTable("loans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  purpose: text("purpose").notNull().default(""),
  principalCents: integer("principal_cents").notNull(),
  months: integer("months").notNull(),
  monthlyRateBps: integer("monthly_rate_bps").notNull(),
  installmentCents: integer("installment_cents").notNull(),
  totalCents: integer("total_cents").notNull(),
  paidCents: integer("paid_cents").notNull().default(0),
  paidInstallments: integer("paid_installments").notNull().default(0),
  status: text("status", { enum: ["ativo", "quitado"] })
    .notNull()
    .default("ativo"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Pedidos do Caboom Shopping. Price/cashback are snapshotted from the
// server-side catalog at purchase time; payment is saldo (debits balance)
// or credito (goes to the invoice). Cashback returns to the balance.
export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  quantity: integer("quantity").notNull(),
  totalCents: integer("total_cents").notNull(),
  cashbackCents: integer("cashback_cents").notNull().default(0),
  paymentMethod: text("payment_method", { enum: ["saldo", "credito"] })
    .notNull()
    .default("saldo"),
  status: text("status", { enum: ["confirmado"] })
    .notNull()
    .default("confirmado"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Admin settings (id = 1), only the owner changes them: loan interest
// (annual, up to 50%), poupança yield (monthly, up to 50%) and the
// pre-approved loan ceiling. Created lazily on first read, which is also
// when the default Shopping catalog is seeded into `products` once.
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  loanAnnualRateBps: integer("loan_annual_rate_bps").notNull().default(3600),
  savingsMonthlyRateBps: integer("savings_monthly_rate_bps")
    .notNull()
    .default(500),
  loanMaxCents: integer("loan_max_cents").notNull().default(10_000_000),
});

// Caboom Shopping catalog, managed by the admin (owner): name, category,
// price, cashback (up to 50%), tag, bundled photo key and visibility.
// Orders snapshot name/price, so editing/deleting never rewrites history.
export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  priceCents: integer("price_cents").notNull(),
  cashbackBps: integer("cashback_bps").notNull().default(500),
  tag: text("tag").notNull().default(""),
  imageKey: text("image_key").notNull().default(""),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Append-only ledger. amountCents is always positive; `kind` gives direction:
// deposit (+balance), pix_out (-balance), bill (-balance),
// debit_purchase (-balance, digital card), credit_purchase (+invoice),
// invoice_payment (-balance, -invoice), loan_in (+balance),
// loan_payment (-balance), savings_deposit (-balance, +poupança),
// savings_withdraw (+balance, -poupança), savings_yield (+poupança only),
// shopping_purchase (-balance), cashback (+balance). digitalCardId links a
// purchase to the virtual card that made it (null for everything else).
export const transactions = sqliteTable("transactions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", {
    enum: [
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
    ],
  }).notNull(),
  description: text("description").notNull(),
  counterparty: text("counterparty").notNull().default(""),
  amountCents: integer("amount_cents").notNull(),
  digitalCardId: integer("digital_card_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
