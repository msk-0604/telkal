import { formatYmd } from "./format";
import type { ConstructionRecord, Customer } from "./types";

/**
 * 貼り付け用の地図 URL。日本語は記号に変換せずそのまま残して読みやすくする
 * （URL として壊れる空白や記号だけを変換）。
 */
export function readableMapsUrl(address: string): string {
  const q = address.trim().replace(/[\s#&?%+]/g, (c) => (/\s/.test(c) ? "+" : encodeURIComponent(c)));
  return `https://maps.google.com/?q=${q}`;
}

/** LINE やメールに貼り付けるための顧客情報テキスト */
export function customerShareText(customer: Customer, records: ConstructionRecord[] | null): string {
  const lines = [
    "【顧客情報】",
    `顧客名：${customer.name}`,
    `電話番号：${customer.phone}`,
    `住所：${customer.address ?? "未登録"}`,
  ];
  if (customer.address) lines.push(`地図：${readableMapsUrl(customer.address)}`);

  if (records) {
    lines.push("", `【工事履歴】${records.length}件`);
    if (records.length === 0) lines.push("工事履歴はまだありません");
    for (const r of records) {
      lines.push(`・${formatYmd(r.constructionDate)}　${r.title}`);
      if (r.address && r.address !== customer.address) lines.push(`　工事住所：${r.address}`);
      if (r.description) lines.push(`　内容：${r.description.replace(/\s*\n\s*/g, " ")}`);
      if (r.notes) lines.push(`　備考：${r.notes.replace(/\s*\n\s*/g, " ")}`);
    }
  }
  return lines.join("\n");
}

/** クリップボードにコピー（古いブラウザ向けの代替手段つき） */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function lineShareUrl(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}
