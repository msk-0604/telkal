"use client";

import { ChevronRight, Phone, Search, User, UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api-client";
import { isValidNormalizedPhone, normalizePhone } from "@/lib/phone";
import type { Customer } from "@/lib/types";
import { useCreateCustomer } from "./create-customer";
import { CustomerView } from "./customer-view";
import { Alert, Button, Card, Spinner } from "./ui";

type Mode = "phone" | "name";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; mode: Mode; query: string; customers: Customer[]; ms: number };

/** 名前検索のための正規化（全角英数→半角、空白を除く）。サーバー側と同じ扱い */
function normalizeName(raw: string): string {
  return raw.normalize("NFKC").replace(/\s+/g, "");
}

/** 入力を検証し、API に送る値を返す（不正なら null とエラーメッセージ） */
function prepare(mode: Mode, raw: string): { value: string } | { error: string } {
  if (mode === "phone") {
    const normalized = normalizePhone(raw);
    if (!isValidNormalizedPhone(normalized)) return { error: "電話番号の形式が正しくありません（0から始まる10〜11桁）" };
    return { value: normalized };
  }
  const name = normalizeName(raw);
  if (!name) return { error: "検索する名前を入力してください" };
  if (name.length > 50) return { error: "名前は50文字以内で入力してください" };
  return { value: name };
}

const MODE_TEXT: Record<Mode, { label: string; placeholder: string; hint: string; apiLabel: string }> = {
  phone: {
    label: "電話番号で顧客を検索",
    placeholder: "090-1234-5678",
    hint: "ハイフンはあってもなくても検索できます",
    apiLabel: "電話番号検索",
  },
  name: {
    label: "名前で顧客を検索",
    placeholder: "山田",
    hint: "名前の一部だけでも検索できます（例：「山田」「太郎」）",
    apiLabel: "名前検索",
  },
};

export function PhoneSearch() {
  const { openCreate } = useCreateCustomer();
  const params = useSearchParams();
  const initialMode: Mode = params.has("name") ? "name" : "phone";
  const initialQuery = (initialMode === "name" ? params.get("name") : params.get("phone")) ?? "";
  const initialPrepared = initialQuery ? prepare(initialMode, initialQuery) : null;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [input, setInput] = useState(initialQuery);
  const [inputError, setInputError] = useState<string | null>(null);
  const [state, setState] = useState<State>(() =>
    initialPrepared && "value" in initialPrepared ? { kind: "loading" } : { kind: "idle" },
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /** API 検索（状態の更新は応答後のみ） */
  const fetchCustomers = useCallback((searchMode: Mode, raw: string, value: string) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    api<{ customers: Customer[] }>(`/customers?${searchMode}=${encodeURIComponent(value)}`, {
      signal: ac.signal,
      label: MODE_TEXT[searchMode].apiLabel,
    }).then(
      ({ data, ms }) => {
        setState({ kind: "done", mode: searchMode, query: raw.trim(), customers: data.customers, ms });
        setSelectedId(data.customers.length === 1 ? data.customers[0]!.id : null);
        const url = new URL(window.location.href);
        url.searchParams.delete("phone");
        url.searchParams.delete("name");
        url.searchParams.set(searchMode, searchMode === "phone" ? value : raw.trim());
        window.history.replaceState(null, "", url);
      },
      (e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setState({ kind: "error", message: e instanceof ApiError ? e.message : "検索に失敗しました" });
      },
    );
  }, []);

  function search(raw: string) {
    const prepared = prepare(mode, raw);
    if ("error" in prepared) {
      setInputError(prepared.error);
      inputRef.current?.focus();
      return; // 不正な入力では API を呼ばない
    }
    setInputError(null);
    setState({ kind: "loading" });
    setSelectedId(null);
    fetchCustomers(mode, raw, prepared.value);
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setInput("");
    setInputError(null);
    // 切り替えたらすぐ入力できるように
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  // URL の ?phone= / ?name= から検索を復元（戻る・再読み込み時）
  useEffect(() => {
    if (initialPrepared && "value" in initialPrepared) fetchCustomers(initialMode, initialQuery, initialPrepared.value);
    else inputRef.current?.focus();
    return () => abortRef.current?.abort();
    // 初回表示時のみ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateCustomer = (c: Customer) =>
    setState((s) => (s.kind === "done" ? { ...s, customers: s.customers.map((x) => (x.id === c.id ? c : x)) } : s));

  const selected = state.kind === "done" ? state.customers.find((c) => c.id === selectedId) : undefined;
  const text = MODE_TEXT[mode];

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-7 print:hidden">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(input);
          }}
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="customer-search" className="flex items-center gap-2 text-base font-semibold text-slate-800 sm:text-lg">
              {mode === "phone" ? <Phone className="size-5 text-blue-600" aria-hidden /> : <User className="size-5 text-blue-600" aria-hidden />}
              {text.label}
            </label>
            <div role="tablist" aria-label="検索方法" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
              {(["phone", "name"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => switchMode(m)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-sm font-medium transition-colors ${
                    mode === m ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {m === "phone" ? <Phone className="size-4" aria-hidden /> : <User className="size-4" aria-hidden />}
                  {m === "phone" ? "電話番号" : "名前"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:gap-3">
            <input
              ref={inputRef}
              id="customer-search"
              key={mode}
              type={mode === "phone" ? "tel" : "search"}
              inputMode={mode === "phone" ? "tel" : "text"}
              enterKeyHint="search"
              autoComplete="off"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (inputError) setInputError(null);
              }}
              placeholder={text.placeholder}
              maxLength={mode === "phone" ? 30 : 60}
              aria-invalid={inputError ? true : undefined}
              aria-describedby={inputError ? "customer-search-error" : "customer-search-hint"}
              className={`h-14 w-full appearance-none rounded-lg sm:flex-1 border bg-white px-4 text-xl tracking-wide text-slate-800 placeholder:text-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 sm:h-16 sm:text-2xl ${inputError ? "border-red-400" : "border-slate-300"}`}
            />
            <Button type="submit" size="lg" className="h-14 sm:h-16 sm:w-36" loading={state.kind === "loading"}>
              {state.kind !== "loading" && <Search className="size-5" aria-hidden />}
              検索
            </Button>
          </div>
          {inputError ? (
            <p id="customer-search-error" className="mt-2 text-sm text-red-600">
              {inputError}
            </p>
          ) : (
            <p id="customer-search-hint" className="mt-2 text-xs text-slate-500">
              {text.hint}
            </p>
          )}
        </form>
      </Card>

      <div aria-live="polite">
        {state.kind === "loading" && <Spinner label="検索中" />}
        {state.kind === "error" && <Alert>{state.message}</Alert>}
        {state.kind === "done" && state.customers.length === 0 && (
          <Card className="px-5 py-8 text-center print:hidden">
            <p className="text-lg font-semibold text-slate-800">該当する顧客が見つかりません</p>
            <p className="mt-1 text-sm text-slate-500">
              {state.mode === "phone" ? `${state.query} は登録されていません` : `「${state.query}」を含む名前の顧客は登録されていません`}
            </p>
            <Button
              className="mt-5"
              onClick={() => openCreate(state.mode === "phone" ? { phone: state.query } : { name: state.query })}
            >
              <UserPlus className="size-4" aria-hidden />
              {state.mode === "phone" ? "この電話番号で新規顧客を登録" : "この名前で新規顧客を登録"}
            </Button>
          </Card>
        )}
        {state.kind === "done" && state.customers.length > 1 && (
          <Card className="mb-5 print:hidden">
            <p className="border-b border-slate-200 px-5 py-3 text-sm font-medium text-slate-600">
              {state.customers.length}件の顧客が見つかりました。対象の顧客を選択してください。
              {state.mode === "name" && state.customers.length >= 50 && "（50件まで表示しています。名前をもう少し詳しく入力してください）"}
            </p>
            <ul className="divide-y divide-slate-100">
              {state.customers.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    aria-pressed={c.id === selectedId}
                    className={`flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-blue-50/50 ${c.id === selectedId ? "bg-blue-50" : ""}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-800">{c.name}</p>
                      <p className="truncate text-sm text-slate-500">
                        {c.phone}
                        {c.address ? `　${c.address}` : ""}
                      </p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {selected && <CustomerView key={selected.id} customer={selected} onUpdated={updateCustomer} />}
      </div>
    </div>
  );
}
