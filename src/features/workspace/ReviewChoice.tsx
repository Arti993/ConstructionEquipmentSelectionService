"use client";
import { useState } from "react";
import type { Product } from "../../domain/catalog.ts";
import type { Copy } from "../../shared/copy.ts";
import { money } from "../../domain/money.ts";
export function ReviewChoice({
  candidates,
  onConfirm,
  t,
  disabled,
}: {
  candidates: Product[];
  onConfirm: (id: string) => void;
  t: Copy;
  disabled: boolean;
}) {
  const [selected, setSelected] = useState("");
  return (
    <div className="review-choice">
      <select
        aria-label={t.choose}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
      >
        <option value="">{t.choose}</option>
        {candidates.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name + " · " + money(item.priceKopecks)}
          </option>
        ))}
      </select>
      <button
        className="button small"
        disabled={!selected || disabled}
        onClick={() => onConfirm(selected)}
      >
        {t.confirm}
      </button>
    </div>
  );
}
