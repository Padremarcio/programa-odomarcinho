// The widget is the CaboomBank shield itself: the user's CaboomStore logo
// with STORE swapped for BANK (client/src/assets/logo-caboombank.webp) —
// gray shield, no black background (user, 2026-12-22) — centered on the
// Space's surface, following the app appearance picked in Perfil (preto,
// or branco with light-blue/black). Small and watch sizes show the logo
// alone; medium and large add the account balance and current invoice
// beside/under it, read through the same getState action the app uses.

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { widgetId } from "./spaceTarget";
import { WidgetFrame, useWidgetSize } from "./widget-kit";
import logoBank from "./assets/logo-caboombank.webp";

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function Logo({ height }: { height: string }) {
  return (
    <img
      src={logoBank}
      alt="Logo CaboomBank"
      style={{ height, width: "auto", maxWidth: "100%", objectFit: "contain" }}
    />
  );
}

function WidgetBody() {
  const size = useWidgetSize();
  useEffect(() => {
    try {
      document.documentElement.dataset.appearance =
        window.localStorage.getItem("caboombank-appearance") === "branco"
          ? "branco"
          : "preto";
    } catch {
      document.documentElement.dataset.appearance = "preto";
    }
  }, []);
  const state = useQuery({
    queryKey: ["state"],
    queryFn: () => api.getState({}),
  });
  const account = state.data?.account ?? null;

  const balance = (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: 11,
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: "var(--accent-text)",
        }}
      >
        Saldo
      </div>
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: size === "large" ? 40 : 32,
          lineHeight: 1.1,
          color: "var(--text)",
          whiteSpace: "nowrap",
        }}
      >
        {account ? brl(account.balanceCents) : "—"}
      </div>
      <div style={{ fontSize: 13, color: "var(--dim)", whiteSpace: "nowrap" }}>
        {account
          ? `Fatura atual ${brl(account.creditUsedCents)}`
          : "Abra sua conta no app"}
      </div>
      {account && account.overdraftLimitCents > 0 && (
        <div style={{ fontSize: 12, color: "var(--dim)", whiteSpace: "nowrap" }}>
          Cheque especial {brl(account.overdraftLimitCents)}
        </div>
      )}
    </div>
  );

  if (size === "medium") {
    return (
      <div
        style={{
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          padding: "12px 24px",
          boxSizing: "border-box",
        }}
      >
        <Logo height="88%" />
        {balance}
      </div>
    );
  }

  if (size === "large") {
    return (
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
          padding: "16px 24px",
          boxSizing: "border-box",
          textAlign: "center",
        }}
      >
        <Logo height="62%" />
        {balance}
      </div>
    );
  }

  // small, watch, watch_round: the logo alone (tighter on the round watch
  // so the shield stays inside the circle).
  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: size === "watch_round" ? "14%" : 12,
        boxSizing: "border-box",
      }}
    >
      <Logo height="100%" />
    </div>
  );
}

export function Widget() {
  return (
    <WidgetFrame surface>
      <div data-widget={widgetId ?? "default"} style={{ display: "contents" }}>
        <WidgetBody />
      </div>
    </WidgetFrame>
  );
}
