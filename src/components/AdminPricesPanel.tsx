import React, { useMemo, useState } from 'react';
import type { Product, StoreSettings } from '../types';
import { saveShopperPrices, saveStoreSettings } from '../services/accountsService';
import { broadcastStorefrontUpdate } from '../services/supabaseService';
import { calculateTieredPricing } from '../lib/pricingTiers';
import { LOW_GAIN, gainOnMinimumOrder } from '../lib/accounts';
import { blockInvalidMoneyKeys, formatPositiveInputValue, sanitizeNairaInput } from '../lib/securityUtils';
import { Button, Card, FieldLabel, Input, Table, TableBody, TableCell, TableContainer, TableHead, TableHeaderCell, TableRow } from './ui';

interface AdminPricesPanelProps {
  products: Product[];
  settings: StoreSettings;
  /** The owner sees their own part and can change delivery settings. */
  isOwner: boolean;
  onSaved: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info' | 'error') => void;
}

// Market trips are on Tuesday and Friday, at most four days apart.
const STALE_AFTER_MS = 4 * 86_400_000;

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;

export const AdminPricesPanel: React.FC<AdminPricesPanelProps> = ({ products, settings, isOwner, onSaved, onNotify }) => {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const settingsChanged =
    draft.deliveryCost !== settings.deliveryCost ||
    draft.deliverySharePercent !== settings.deliverySharePercent ||
    draft.minOrder !== settings.minOrder;
  // One thing at a time, so a preview always shows exactly what will be saved.
  const pricesChanged = Object.keys(prices).length > 0;

  const rows = useMemo(
    () =>
      products.flatMap((p) =>
        p.variants.map((v) => {
          const shopperPrice = prices[v.id] ?? v.obmSupplyPrice ?? 0;
          const changed = v.id in prices || settingsChanged;
          const calc = calculateTieredPricing(shopperPrice, 0, changed ? undefined : v.price, draft);
          const newPrice = shopperPrice > 0 ? calc.customerPrice : v.price;
          return {
            id: v.id,
            name: p.name,
            variant: v.name,
            shopperPrice,
            oldPrice: v.price,
            newPrice,
            isOld: Date.now() - Date.parse(p.lastPriceUpdated) > STALE_AFTER_MS,
            ownerPart: calc.marvabMarkup,
            deliveryShare: calc.deliveryShare,
            lowestGain: gainOnMinimumOrder(shopperPrice, newPrice, draft),
          };
        })
      ),
    [products, prices, draft, settingsChanged]
  );

  const priced = rows.filter((r) => r.shopperPrice > 0);
  const missing = rows.length - priced.length;
  const stale = priced.filter((r) => r.isOld).length;
  const low = priced.filter((r) => r.lowestGain < LOW_GAIN);
  const worst = priced.reduce<number | null>((min, r) => (min === null ? r.lowestGain : Math.min(min, r.lowestGain)), null);
  const moving = rows.filter((r) => r.newPrice !== r.oldPrice).length;
  const visible = rows.filter((r) => `${r.name} ${r.variant}`.toLowerCase().includes(search.trim().toLowerCase()));

  const finish = async (res: { ok: boolean; error?: string }, message: string) => {
    if (res.ok) {
      setPrices({});
      void broadcastStorefrontUpdate({ kind: 'catalog_update', summary: 'Prices updated' });
      await onSaved();
    }
    onNotify(res.ok ? message : res.error || 'Could not save. Please try again.', res.ok ? 'success' : 'error');
    setIsSaving(false);
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    const res = await saveStoreSettings(draft);
    await finish(res, `Saved. ${res.pricesChanged ?? 0} customer prices were updated.`);
  };

  const handleSavePrices = async () => {
    setIsSaving(true);
    const list = Object.entries(prices).map(([id, price]) => ({ id, price }));
    await finish(await saveShopperPrices(list), `Saved ${list.length} ${list.length === 1 ? 'price' : 'prices'}.`);
  };

  const hasZero = Object.values(prices).some((p) => p <= 0);

  return (
    <div className="space-y-6">
      {isOwner && (
        <Card className="p-5 space-y-4">
          <div>
            <h3 className="text-[16px] font-semibold text-ink">Delivery and minimum order</h3>
            <p className="text-[13px] text-ink-muted mt-0.5">
              Only you can change these. Orders that are already paid keep their old amounts.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel htmlFor="set-delivery">Delivery cost per customer (₦)</FieldLabel>
              <Input
                id="set-delivery"
                inputMode="numeric"
                disabled={pricesChanged}
                value={formatPositiveInputValue(draft.deliveryCost)}
                onKeyDown={blockInvalidMoneyKeys}
                onChange={(e) => {
                  const deliveryCost = sanitizeNairaInput(e.target.value, 100000);
                  // Keep the same cover: a dearer delivery needs a bigger share.
                  const share = settings.deliveryCost > 0 ? (settings.deliverySharePercent * deliveryCost) / settings.deliveryCost : 8;
                  setDraft({ ...draft, deliveryCost, deliverySharePercent: Math.min(50, Math.round(share * 100) / 100) });
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor="set-share">Delivery share per item (%)</FieldLabel>
              <Input
                id="set-share"
                type="number"
                min={0}
                max={50}
                step={0.5}
                disabled={pricesChanged}
                value={draft.deliverySharePercent}
                onChange={(e) =>
                  setDraft({ ...draft, deliverySharePercent: Math.min(50, Math.max(0, Number(e.target.value) || 0)) })
                }
              />
            </div>
            <div>
              <FieldLabel htmlFor="set-min">Minimum order (₦)</FieldLabel>
              <Input
                id="set-min"
                inputMode="numeric"
                disabled={pricesChanged}
                value={formatPositiveInputValue(draft.minOrder)}
                onKeyDown={blockInvalidMoneyKeys}
                onChange={(e) => setDraft({ ...draft, minOrder: sanitizeNairaInput(e.target.value, 10000000) })}
              />
            </div>
          </div>
          {worst !== null && (
            <p className={`text-[14px] ${worst < LOW_GAIN ? 'text-status-danger font-semibold' : 'text-ink'}`}>
              {worst < 0
                ? `Warning: you would lose up to ${naira(-worst)} on a minimum order.`
                : `Your smallest gain on a minimum order: ${naira(worst)}.`}
              {low.length > 0 && ` ${low.length} ${low.length === 1 ? 'item is' : 'items are'} shown in red below.`}
            </p>
          )}
          {settingsChanged && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button disabled={isSaving} onClick={() => void handleSaveSettings()}>
                {isSaving ? 'Saving…' : `Save and update ${moving} prices`}
              </Button>
              <Button variant="ghost" disabled={isSaving} onClick={() => setDraft(settings)}>
                Cancel
              </Button>
              <span className="text-[13px] text-ink-muted">The table below shows the new prices. Nothing changes until you save.</span>
            </div>
          )}
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold text-ink">Item prices</h3>
            <p className="text-[13px] text-ink-muted mt-0.5">
              Type the shopper's price (their own profit is already inside it). The customer price is worked out for you.
            </p>
          </div>
          <Input
            aria-label="Search items"
            placeholder="Search items"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-[220px]"
          />
        </div>

        {missing > 0 && (
          <p className="p-3 rounded-control bg-status-warning-bg border border-status-warning-border text-[13px] text-ink">
            {missing} {missing === 1 ? 'item has' : 'items have'} no shopper price yet. Until you add it, what the shopper is
            owed for {missing === 1 ? 'it' : 'them'} is only an estimate.
          </p>
        )}

        {stale > 0 && (
          <p className="p-3 rounded-control bg-status-warning-bg border border-status-warning-border text-[13px] text-ink">
            {stale} {stale === 1 ? 'price is' : 'prices are'} more than 4 days old. Check them after each market trip (Tuesday
            and Friday), so a price rise in the market does not eat your gain.
          </p>
        )}

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Item</TableHeaderCell>
                <TableHeaderCell>Shopper's price</TableHeaderCell>
                {isOwner && <TableHeaderCell>My part</TableHeaderCell>}
                {isOwner && <TableHeaderCell>Delivery share</TableHeaderCell>}
                <TableHeaderCell>Customer pays</TableHeaderCell>
                {isOwner && <TableHeaderCell>Lowest gain</TableHeaderCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <span className="font-medium text-ink">{r.name}</span>
                    <span className="block text-[12px] text-ink-muted">{r.variant}</span>
                  </TableCell>
                  <TableCell>
                    <Input
                      aria-label={`Shopper's price for ${r.name}, ${r.variant}`}
                      inputMode="numeric"
                      placeholder="₦"
                      disabled={settingsChanged || isSaving}
                      value={formatPositiveInputValue(r.shopperPrice)}
                      onKeyDown={blockInvalidMoneyKeys}
                      onChange={(e) => setPrices({ ...prices, [r.id]: sanitizeNairaInput(e.target.value) })}
                      className="w-28 num"
                    />
                  </TableCell>
                  {isOwner && (
                    <TableCell className={`num ${r.ownerPart < 0 ? 'text-status-danger font-semibold' : ''}`}>
                      {r.shopperPrice > 0 ? naira(r.ownerPart) : '–'}
                    </TableCell>
                  )}
                  {isOwner && <TableCell className="num">{r.shopperPrice > 0 ? naira(r.deliveryShare) : '–'}</TableCell>}
                  <TableCell className="num whitespace-nowrap">
                    {r.newPrice !== r.oldPrice && (
                      <span className="text-ink-muted line-through mr-1.5">{naira(r.oldPrice)}</span>
                    )}
                    <span className="font-semibold text-ink">{naira(r.newPrice)}</span>
                  </TableCell>
                  {isOwner && (
                    <TableCell className={`num ${r.shopperPrice > 0 && r.lowestGain < LOW_GAIN ? 'text-status-danger font-semibold' : ''}`}>
                      {r.shopperPrice > 0 ? naira(r.lowestGain) : '–'}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {pricesChanged && (
          <div className="sticky bottom-0 bg-surface py-3 border-t border-line flex flex-wrap items-center gap-3">
            <Button disabled={isSaving || hasZero} onClick={() => void handleSavePrices()}>
              {isSaving ? 'Saving…' : `Save ${Object.keys(prices).length} ${Object.keys(prices).length === 1 ? 'price' : 'prices'}`}
            </Button>
            <Button variant="ghost" disabled={isSaving} onClick={() => setPrices({})}>
              Cancel
            </Button>
            {hasZero && <span className="text-[13px] text-status-danger">Every price must be more than ₦0.</span>}
          </div>
        )}
      </Card>
    </div>
  );
};
