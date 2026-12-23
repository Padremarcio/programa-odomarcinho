# CaboomBank

Aplicativo bancário da Caboom — conta digital, cartões, Pix, empréstimos,
poupança e shopping, com a identidade visual derivada da CaboomStore
(escudo próprio **CABOOM BANK**, diferenciado do e-commerce).

> **Aviso importante:** o CaboomBank é um **protótipo funcional / simulação**.
> Não é uma instituição financeira, não movimenta dinheiro real e não emite
> cartões reais. Operar crédito, contas e cartões de verdade no Brasil exige
> autorização do Banco Central ou um parceiro licenciado
> (ex.: BaaS / correspondente bancário).

## Funcionalidades

### Conta
- Abertura de conta em um toque, com depósito inicial opcional
- Saldo com opção de ocultar/mostrar
- Pix, depósito e pagamento de boleto
- Extrato completo com filtros (todas / entradas / saídas / crédito)
  e card de **total** (entradas − saídas)
- Cheque especial com limite configurável pelo admin; Pix, boleto, débito
  e fatura podem usar o cheque especial, com aviso quando está em uso
- Foto de perfil (adicionar / trocar / remover)
- Aparência: **preto** ou **branco** com botões azul clarinho e preto
- Tela de abertura com a logo e widget com a logo CABOOM BANK,
  saldo, fatura atual e cheque especial

### Cartões
- Cartão de **débito** e cartão de **crédito** (frente e verso, chip,
  aproximação, número, titular, tarja, assinatura e CVV)
- Virar o cartão, trocar a cor (6 edições), mostrar/copiar o número
  e bloquear/desbloquear
- Fatura do crédito com limite ajustável pelo dono
- **Cartões digitais:** criar vários, com apelido, função crédito ou débito,
  cor e limite próprio opcional; número, CVV e validade gerados na hora;
  bloquear, editar, regenerar número, excluir e usar em compra online
  (crédito vai para a fatura, débito sai do saldo)

### Empréstimos
- Pré-aprovado configurável (padrão: até R$ 100 mil)
- Juros padrão de **36% ao ano** (≈ 2,60% ao mês), configurável pelo admin
  de 0% até **50% ao ano**
- Simulador com parcela, total e juros antes de contratar
- Dinheiro cai na conta; pagar parcela ou quitar tudo

### Poupança
- Rendimento padrão de **5% ao mês**, configurável pelo admin
- Guardar e resgatar quando quiser, rendimento acumulado creditável
- Simulador de quanto rende

### Caboom Shopping
- Catálogo com 16 produtos streetwear/tech, filtro por categoria
- Compra com saldo ou crédito, com **cashback** caindo na conta
- Meus pedidos, tudo registrado no extrato

### Admin (somente o dono)
- Mudar juros do empréstimo (até 50% ao ano), rendimento da poupança,
  valor pré-aprovado, limite do cartão de crédito e cheque especial
- Adicionar, editar, esconder ou excluir produtos do Shopping
  (preço e cashback configuráveis)
- **Convites:** gerar código de convite, aprovar convites e liberar
  cheque especial para cada convite aprovado

## Stack

- **Cliente:** React 19 + TypeScript + Tailwind CSS 4
  (`client/src/App.tsx`, `client/src/Widget.tsx`)
- **Servidor:** ações TypeScript (`server/src/actions.ts`)
- **Banco de dados:** SQLite via Drizzle ORM
  (`server/src/schema.ts` + migrações em `drizzle/`)
- **Runtime:** Bun

### Tabelas do banco

| Tabela | Uso |
| --- | --- |
| `account` | Conta, saldo, limite de crédito, cheque especial, poupança, foto de perfil |
| `transactions` | Extrato (Pix, boleto, compras, fatura, empréstimo, poupança, cashback…) |
| `digital_cards` | Cartões digitais criados pelo usuário |
| `invites` | Convites gerados/aprovados pelo admin, com cheque especial liberado |
| `loans` | Empréstimos contratados e parcelas |
| `orders` | Pedidos do Caboom Shopping |
| `products` | Catálogo do Shopping (editável pelo admin) |
| `settings` | Configurações do admin (juros, rendimento, pré-aprovado) |

## Estrutura

```text
caboombank/
├── client/
│   ├── index.html
│   ├── build.mjs
│   └── src/
│       ├── App.tsx          # aplicativo completo
│       ├── Widget.tsx       # widget (logo + saldo/fatura/cheque)
│       ├── api.ts           # cliente das ações do servidor
│       ├── theme.css
│       └── assets/          # logo e fotos do Shopping (ver abaixo)
├── server/
│   └── src/
│       ├── actions.ts       # regras de negócio e ações
│       └── schema.ts        # esquema do banco de dados
├── drizzle/                 # migrações do banco (0001–0008)
├── scripts/
│   └── restore-assets.mjs   # restaura as imagens a partir dos .b64
├── package.json
└── space.json
```

## Imagens

As imagens (logo e fotos do Shopping) estão versionadas em base64
(`client/src/assets/**/*.b64`). Para restaurá-las nos arquivos originais:

```bash
node scripts/restore-assets.mjs
# ou
bun run restore-assets
```

## Como rodar

```bash
bun install
bun run restore-assets
bun run build
bun run typecheck
```

O app foi construído sobre o runtime `@hatch/space-sdk`
(cliente, ações do servidor e widget). Fora desse runtime, é preciso
adaptar `client/src/api.ts`, `client/src/main.tsx` e
`server/src/actions.ts` para o servidor/banco da sua escolha —
a lógica de negócio e o esquema do banco estão completos neste repositório.

## Segurança e dados

- Nenhum dado pessoal, saldo, extrato, foto de perfil ou convite real
  está neste repositório — o banco de dados (`app.db`) **não** é versionado.
- Nenhuma chave, token ou segredo é necessário para o código;
  arquivos `.env` estão no `.gitignore`.
- As ações de admin são restritas ao dono também no servidor,
  não apenas escondidas na interface.

---

CaboomBank — projeto de Marcinho Barbosa.
