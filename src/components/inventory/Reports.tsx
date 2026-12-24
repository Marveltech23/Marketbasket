import React, { useEffect, useMemo, useState } from 'react';
import { naira, quantity, stockValue, type InventoryItem, type InventoryReportRow } from '../../lib/inventory';
import { fetchInventoryReport } from '../../services/inventoryService';
import { Card, FieldLabel, Input, Table, TableBody, TableCell, TableContainer, TableHead, TableHeaderCell, TableRow } from '../ui';

// Abuja is one hour ahead of UTC all year.
const day = (ago: number) => new Date(Date.now() + 3_600_000 - ago * 86_400_000).toISOString().slice(0, 10);

export const Reports: React.FC<{ items: InventoryItem[] }> = ({ items }) => {
  const [from, setFrom] = useState(day(29));
  const [to, setTo] = useState(day(0));
  const [rows, setRows] = useState<InventoryReportRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!from || !to) return;
    let current = true;
    fetchInventoryReport(from, to)
      .then((r) => { if (current) { setRows(r); setError(''); } })
      .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Could not load the report.'); });
    return () => { current = false; };
  }, [from, to, items]);

  const categories = useMemo(() => {
    const groups = new Map<string, InventoryItem[]>();
    items.filter((i) => !i.archived).forEach((i) => groups.set(i.category, [...(groups.get(i.category) ?? []), i]));
    return [...groups].map(([name, list]) => ({ name, count: list.length, value: stockValue(list) })).sort((a, b) => b.value - a.value);
  }, [items]);

  const sum = (key: 'inValue' | 'outValue' | 'wasteValue' | 'countValue') => (rows ?? []).reduce((s, r) => s + r[key], 0);
  const signed = (n: number) => `${n < 0 ? '−' : ''}${naira(Math.abs(n))}`;

  return (
    <div className="space-y-6">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 className="text-[16px] font-semibold text-ink">What moved</h3>
          <div className="flex gap-3">
            <div><FieldLabel htmlFor="rep-from">From</FieldLabel><Input id="rep-from" type="date" max={to} value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><FieldLabel htmlFor="rep-to">To</FieldLabel><Input id="rep-to" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </div>
        </div>
        {error && <p role="alert" className="text-[14px] text-status-danger">{error}</p>}
        {rows && rows.length === 0 && <p className="py-4 text-[14px] text-ink-muted">Nothing moved in these days.</p>}
        {rows && rows.length > 0 && (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  {['Item', 'Bought', 'Sold or used', 'Damaged or expired', 'Count differences'].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.itemId}>
                    <TableCell><span className="font-medium">{r.item}</span><span className="block text-[12px] text-ink-muted">{r.unit}</span></TableCell>
                    {([[r.inQty, r.inValue], [r.outQty, r.outValue], [r.wasteQty, r.wasteValue], [r.countQty, r.countValue]] as const).map(([q, v], i) => (
                      <TableCell key={i} className="num whitespace-nowrap">
                        {q === 0 ? <span className="text-ink-muted">–</span> : <>{q < 0 ? '−' : ''}{quantity(Math.abs(q))}<span className="block text-[12px] text-ink-muted">{signed(v)}</span></>}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                <TableRow className="font-semibold bg-subtle/50">
                  <TableCell>Total</TableCell>
                  {(['inValue', 'outValue', 'wasteValue', 'countValue'] as const).map((k) => <TableCell key={k} className="num">{signed(sum(k))}</TableCell>)}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="text-[16px] font-semibold text-ink">Money in stock, by category</h3>
        <ul className="divide-y divide-line">
          {categories.map((c) => (
            <li key={c.name} className="py-2.5 flex justify-between gap-4 text-[14px]">
              <span>{c.name} <span className="text-ink-muted">({c.count} {c.count === 1 ? 'item' : 'items'})</span></span>
              <strong className="num font-semibold">{naira(c.value)}</strong>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};
