"use client";

import { useState } from "react";
import { formatDate } from "@/lib/format";
import type { ConstructionRecord, Customer } from "@/lib/types";
import { CustomerCard } from "./customer-card";
import { RecordsSection } from "./records-section";

/** 顧客情報カード + 工事履歴 */
export function CustomerView({ customer, onUpdated }: { customer: Customer; onUpdated: (c: Customer) => void }) {
  const [records, setRecords] = useState<ConstructionRecord[] | null>(null);
  return (
    <div className="space-y-5">
      {/* 印刷時だけ表示する見出し */}
      <div className="hidden items-end justify-between border-b-2 border-slate-800 pb-2 print:flex">
        <p className="text-xl font-bold">顧客情報</p>
        <p className="text-sm">TELKAL　印刷日：{formatDate(new Date().toISOString())}</p>
      </div>
      <CustomerCard customer={customer} records={records} onUpdated={onUpdated} />
      <RecordsSection key={customer.id} customer={customer} onRecordsChange={setRecords} />
    </div>
  );
}
