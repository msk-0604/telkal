"use client";

import { Check, Copy, MessageCircle, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyText, customerShareText, lineShareUrl } from "@/lib/share";
import type { ConstructionRecord, Customer } from "@/lib/types";

/** 顧客情報のコピー・LINE 送信・印刷 */
export function ShareActions({ customer, records }: { customer: Customer; records: ConstructionRecord[] | null }) {
  const [copied, setCopied] = useState<"ok" | "ng" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function onCopy() {
    const ok = await copyText(customerShareText(customer, records));
    setCopied(ok ? "ok" : "ng");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 2500);
  }

  function onLine() {
    window.open(lineShareUrl(customerShareText(customer, records)), "_blank", "noopener,noreferrer");
  }

  const btn =
    "inline-flex h-11 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 text-[13px] font-medium transition-colors sm:h-10 sm:gap-1.5 sm:px-4 sm:text-sm";

  return (
    <div className="print:hidden">
      <div className="grid grid-cols-3 gap-2 sm:flex">
        <button type="button" onClick={onCopy} className={`${btn} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
          {copied === "ok" ? <Check className="size-4 text-emerald-600" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied === "ok" ? "コピー済み" : "コピー"}
        </button>
        <button type="button" onClick={onLine} className={`${btn} border-[#06C755] bg-[#06C755] text-white hover:bg-[#05b34c]`}>
          <MessageCircle className="size-4" aria-hidden />
          LINEで送る
        </button>
        <button type="button" onClick={() => window.print()} className={`${btn} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
          <Printer className="size-4" aria-hidden />
          印刷
        </button>
      </div>
      {copied === "ng" && <p className="mt-2 text-sm text-red-600">コピーできませんでした。お使いのブラウザでは対応していない可能性があります。</p>}
      {records === null && <p className="mt-2 text-xs text-slate-400">工事履歴の読み込み後は、工事履歴も含めて送れます</p>}
    </div>
  );
}
