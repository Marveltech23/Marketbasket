import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { uploadCatalogImage } from '../services/supabaseService';
import { inferAbujaDistrictFromText } from '../lib/abujaLocation';
import { sanitizeQuantityInput } from '../lib/securityUtils';
import { Badge, Button, Card, FieldLabel, Input, Select, Textarea } from './ui';
import {
  ClipboardList,
  Plus,
  Trash2,
  Upload,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  LocateFixed,
  Loader2,
} from 'lucide-react';

interface RowItem {
  id: string;
  foodstuffName: string;
  quantity: string;
  unit: string;
  qualityVariety: string;
  notes: string;
}

export const CustomShoppingListPage: React.FC = () => {
  const {
    districts,
    selectedDistrict,
    setSelectedDistrict,
    isDetectingLocation,
    detectLocationDistrict,
    submitCustomRequest,
    customerProfile,
    setActiveTab,
    setAccountInitialTab,
    showToast,
    minOrder,
  } = useApp();

  const [customerName, setCustomerName] = useState(customerProfile?.name || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [email, setEmail] = useState(customerProfile?.email || '');
  const [address, setAddress] = useState(customerProfile?.address || '');
  const [district, setDistrict] = useState(customerProfile?.district || selectedDistrict.name);
  const [additionalInstructions, setAdditionalInstructions] = useState(
    customerProfile?.deliveryInstructions || ''
  );
  const [locationConfirmed, setLocationConfirmed] = useState<boolean>(false);
  const [attachedPhotoName, setAttachedPhotoName] = useState<string | null>(null);
  const [attachedPhotoUrl, setAttachedPhotoUrl] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  React.useEffect(() => {
    if (customerProfile) {
      if (!customerName) setCustomerName(customerProfile.name);
      if (!phone) setPhone(customerProfile.phone);
      if (!email) setEmail(customerProfile.email);
      if (!address) setAddress(customerProfile.address);
      if (customerProfile.district) setDistrict(customerProfile.district);
    }
  }, [customerProfile]);

  React.useEffect(() => {
    setDistrict(selectedDistrict.name);
  }, [selectedDistrict.name]);

  const [items, setItems] = useState<RowItem[]>([
    {
      id: 'row-1',
      foodstuffName: '',
      quantity: '1',
      unit: 'paint bucket',
      qualityVariety: '',
      notes: '',
    },
  ]);

  const [submittedRequestNumber, setSubmittedRequestNumber] = useState<string | null>(null);

  const addRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        foodstuffName: '',
        quantity: '1',
        unit: 'paint bucket',
        qualityVariety: '',
        notes: '',
      },
    ]);
  };

  const removeRow = (id: string) => {
    if (items.length <= 1) {
      showToast('A shopping list must have at least one foodstuff item', 'warning');
      return;
    }
    setItems((prev) => prev.filter((r) => r.id !== id));
  };

  const updateRow = (id: string, field: keyof RowItem, value: string) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const loadPreset = (presetName: string) => {
    if (presetName === 'soup') {
      setItems([
        {
          id: 'p1',
          foodstuffName: 'Fresh Ugwu & Waterleaf',
          quantity: '4',
          unit: 'bunch',
          qualityVariety: 'Crisp green dawn harvest',
          notes: 'Keep fresh in paper wrap',
        },
        {
          id: 'p2',
          foodstuffName: 'Stockfish Ear & Body (Okporoko)',
          quantity: '1',
          unit: 'pack',
          qualityVariety: 'Thick original Norwegian',
          notes: 'Cut into bite pieces if possible',
        },
        {
          id: 'p3',
          foodstuffName: 'Hand-Peeled Egusi Seeds',
          quantity: '1',
          unit: 'paint bucket',
          qualityVariety: 'Plump white seeds',
          notes: 'Mill with some crayfish',
        },
        {
          id: 'p4',
          foodstuffName: 'Pure Nsukka Red Palm Oil',
          quantity: '2',
          unit: 'litre',
          qualityVariety: 'Rich deep red, no water',
          notes: 'Sealed container',
        },
      ]);
      showToast('Loaded "Sunday Soup Starter Pack" preset!', 'info');
    } else if (presetName === 'pantry') {
      setItems([
        {
          id: 'p1',
          foodstuffName: 'Stone-Free Nigerian Rice',
          quantity: '1',
          unit: 'bag (25kg)',
          qualityVariety: 'Long grain double-destoned',
          notes: 'No chaff',
        },
        {
          id: 'p2',
          foodstuffName: 'Sweet Honey Beans (Oloyin)',
          quantity: '1',
          unit: 'paint bucket',
          qualityVariety: 'Clean brown sweet grains',
          notes: 'Weevil-free',
        },
        {
          id: 'p3',
          foodstuffName: 'Yellow Garri',
          quantity: '1',
          unit: 'paint bucket',
          qualityVariety: 'Crisp, sour, oil-infused',
          notes: 'Very dry',
        },
        {
          id: 'p4',
          foodstuffName: 'Aliero Red Onions',
          quantity: '1',
          unit: 'paint bucket',
          qualityVariety: 'Dry skin, firm',
          notes: 'No soft or sprouting heads',
        },
      ]);
      showToast('Loaded "Monthly Pantry Restock" preset!', 'info');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const validItems = items.filter((it) => it.foodstuffName.trim().length > 0);
    if (validItems.length === 0 && !attachedPhotoUrl) {
      showToast('Please add at least one foodstuff item or attach a photo of your list', 'warning');
      return;
    }

    const positiveQtyPattern = /^(?:[1-9][0-9]*(?:\.[0-9]{1,2})?|0?\.[1-9][0-9]?|[1-9][0-9]*\/[1-9][0-9]*)$/;
    for (const item of validItems) {
      if (!positiveQtyPattern.test(item.quantity.trim())) {
        showToast(
          `Quantity for "${item.foodstuffName}" must be a positive number (e.g. 1, 2, 1.5, or 1/2)`,
          'error'
        );
        return;
      }
    }

    const finalItems =
      validItems.length > 0
        ? validItems
        : [
            {
              id: `photo-item-${Date.now()}`,
              foodstuffName: 'Handwritten List Photo (See Attached Image)',
              quantity: '1',
              unit: 'pack',
              qualityVariety: 'Transcribe from attached customer photo',
              notes: '',
            },
          ];

    const req = submitCustomRequest({
      customerName,
      phone,
      email,
      deliveryAddress: address,
      district,
      additionalInstructions,
      attachedPhotoUrl: attachedPhotoUrl || undefined,
      items: finalItems,
    });

    setSubmittedRequestNumber(req.requestNumber);
    setAttachedPhotoName(null);
    setAttachedPhotoUrl(null);
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  return (
    <div className="py-10 sm:py-16 bg-canvas min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="pb-8 mb-8 border-b border-line max-w-2xl">
          <p className="text-[13px] font-medium text-ink-muted mb-1.5">
            Personal Shopper Service
          </p>
          <h1 className="text-[26px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
            Your List. Our Market Run.
          </h1>
          <p className="text-[15px] text-ink-secondary mt-2 leading-[1.55]">
            Have a list of foodstuffs you need? Send it to us and we&apos;ll handle the shopping for you. You&apos;ll receive an itemized quotation to review and approve before paying anything.
          </p>
        </div>

        {/* 6-Step Overview Strip */}
        <div className="pb-8 mb-8 border-b border-line">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
            {[
              { n: '01', title: 'Submit List', sub: 'Type or attach photo' },
              { n: '02', title: 'Price Check', sub: 'We verify live rates' },
              { n: '03', title: 'Receive Quote', sub: 'Itemized + delivery' },
              { n: '04', title: 'You Approve', sub: 'Zero obligation' },
              { n: '05', title: 'Pay Total', sub: 'Paystack secured' },
              { n: '06', title: 'Delivered', sub: 'Straight to your door' },
            ].map((s) => (
              <div key={s.n} className="space-y-1">
                <span className="text-[12px] font-semibold text-brand num">{s.n}</span>
                <p className="text-[14px] font-semibold text-ink">{s.title}</p>
                <p className="text-[13px] text-ink-muted">{s.sub}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-start sm:items-center gap-2 text-[14px] text-ink">
            <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} />
            <span className="font-medium">
              No automatic charge upon submission. You always inspect and approve the quotation first.
            </span>
          </div>
        </div>

        {/* Success Confirmation Banner */}
        {submittedRequestNumber && (
          <div className="mb-8 p-6 rounded-card bg-status-success-bg border border-status-success-border animate-fade-in flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" strokeWidth={1.75} />
              <div>
                <Badge tone="success" className="mb-1.5">
                  Shopping List Received
                </Badge>
                <h2 className="text-[20px] font-semibold text-ink num tracking-[-0.02em]">
                  Request #{submittedRequestNumber}
                </h2>
                <p className="text-[14px] text-ink-secondary mt-1 max-w-lg leading-[1.5]">
                  Our Abuja order team is verifying live availability and fresh pricing for your items. An itemized quotation will be ready for your approval shortly.
                </p>
              </div>
            </div>

            <Button
              fullWidthOnMobile
              onClick={() => {
                setAccountInitialTab('quotations');
                setActiveTab('account');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="shrink-0"
            >
              Track List in My Orders &amp; Lists
            </Button>
          </div>
        )}

        {/* Quick-Fill Presets Strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 py-3 border-b border-line">
          <span className="text-[14px] font-medium text-ink">Quick-Fill List Templates:</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => loadPreset('soup')}>
              Sunday Soup Essentials
            </Button>
            <Button variant="secondary" size="sm" onClick={() => loadPreset('pantry')}>
              Monthly Pantry Restock
            </Button>
          </div>
        </div>

        {/* Main Custom List Form */}
        <Card className="p-5 sm:p-8 lg:p-10">
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Section 1: Foodstuff Repeatable Rows */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    Requested Foodstuffs
                  </h3>
                  <p className="text-[14px] text-ink-muted mt-0.5">
                    Specify names, preferred quantities, and quality details
                  </p>
                </div>

                <Button size="sm" fullWidthOnMobile onClick={addRow}>
                  <Plus className="w-4 h-4" strokeWidth={1.75} />
                  <span>Add Item</span>
                </Button>
              </div>

              <div className="space-y-4">
                {items.map((row, index) => (
                  <div
                    key={row.id}
                    className="p-4 sm:p-5 rounded-card bg-canvas border border-line space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-ink flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-subtle border border-line text-ink text-[12px] flex items-center justify-center font-medium num">
                          {index + 1}
                        </span>
                        <span>Item Entry</span>
                      </span>

                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(row.id)}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-control text-ink-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                          title="Remove row"
                          aria-label={`Remove item ${index + 1}`}
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-6">
                        <FieldLabel>
                          Foodstuff Name {attachedPhotoUrl ? '(Optional with photo)' : '*'}
                        </FieldLabel>
                        <Input
                          type="text"
                          required={!attachedPhotoUrl}
                          value={row.foodstuffName}
                          onChange={(e) => updateRow(row.id, 'foodstuffName', e.target.value)}
                          placeholder="e.g. Benue Yam, Crayfish, Uziza seeds"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <FieldLabel>Quantity *</FieldLabel>
                        <Input
                          type="text"
                          inputMode="decimal"
                          required
                          maxLength={10}
                          value={row.quantity}
                          onChange={(e) => updateRow(row.id, 'quantity', sanitizeQuantityInput(e.target.value))}
                          placeholder="e.g. 2 or 1/2"
                          className="text-center font-medium num"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <FieldLabel>Measurement Unit *</FieldLabel>
                        <Select
                          value={row.unit}
                          onChange={(e) => updateRow(row.id, 'unit', e.target.value)}
                          className="capitalize"
                        >
                          <option value="paint bucket">Paint Bucket</option>
                          <option value="derica">Derica Tin</option>
                          <option value="tuber">Tuber(s)</option>
                          <option value="kg">Kilograms (kg)</option>
                          <option value="bag">Bag / Half Bag</option>
                          <option value="bunch">Bunch</option>
                          <option value="basket">Market Basket</option>
                          <option value="litre">Litre / Keg</option>
                          <option value="pieces">Pieces</option>
                          <option value="pack">Pack</option>
                        </Select>
                      </div>

                      <div className="sm:col-span-12">
                        <FieldLabel>
                          Preferred Variety, Quality, or Specification (Optional)
                        </FieldLabel>
                        <Input
                          type="text"
                          value={row.qualityVariety}
                          onChange={(e) => updateRow(row.id, 'qualityVariety', e.target.value)}
                          placeholder="e.g. 'Very dry Ijebu style', 'Large lively snails', 'Red cocoyam for soup thickener'"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addRow}
                className="mt-3 min-h-[44px] text-[14px] font-medium text-brand hover:text-brand-hover inline-flex items-center gap-1.5 px-2.5 rounded-control hover:bg-brand-soft transition-colors"
              >
                <span>+ Add another item to list</span>
              </button>
            </div>

            {/* Section 2: Optional Handwritten / Photo List Upload */}
            <div className="p-5 rounded-card bg-subtle border border-line space-y-3">
              <div>
                <h4 className="text-[15px] font-semibold text-ink flex items-center gap-2">
                  <Upload className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
                  <span>Optional: Attach Photo of Handwritten Shopping List</span>
                </h4>
                <p className="text-[13px] text-ink-muted mt-1 leading-[1.5]">
                  Already have a list scribbled on paper or your phone notepad? Upload an image and our team will transcribe it into your quotation.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="cursor-pointer min-h-[44px] bg-surface border border-line-strong hover:border-brand px-4 py-2 rounded-control text-[13px] font-medium text-ink inline-flex items-center gap-2 transition-colors">
                    {isProcessingPhoto ? (
                      <Loader2 className="w-4 h-4 text-brand animate-spin" strokeWidth={1.75} />
                    ) : (
                      <Upload className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
                    )}
                    <span>
                      {isProcessingPhoto
                        ? 'Verifying photo...'
                        : attachedPhotoUrl
                        ? 'Replace Photo'
                        : 'Upload Image (PNG, JPG)'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setIsProcessingPhoto(true);
                        const uploaded = await uploadCatalogImage(file, 'custom-lists');
                        setIsProcessingPhoto(false);
                        if (!uploaded.ok || !uploaded.randomFilename || !uploaded.url) {
                          showToast(uploaded.error || 'File rejected by security check', 'error');
                          return;
                        }
                        setAttachedPhotoName(uploaded.randomFilename);
                        setAttachedPhotoUrl(uploaded.url);
                        showToast(
                          'List photo attached! Our shopper will see it on the Operations Desk.',
                          'success'
                        );
                      }}
                    />
                  </label>

                  {attachedPhotoName && (
                    <div className="inline-flex items-center gap-2 text-[13px] font-medium text-status-success bg-status-success-bg border border-status-success-border px-3 py-1.5 rounded-control">
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                      <span>Photo ready for shopper</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachedPhotoName(null);
                          setAttachedPhotoUrl(null);
                        }}
                        className="text-ink-muted hover:text-status-danger ml-1 font-semibold px-1"
                        title="Remove photo"
                        aria-label="Remove attached photo"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>

                {attachedPhotoUrl && (
                  <div className="flex items-center gap-3.5 p-3 bg-surface rounded-card border border-line max-w-md">
                    <img
                      src={attachedPhotoUrl}
                      alt="Uploaded shopping list preview"
                      className="w-20 h-20 object-cover rounded-control border border-line shrink-0 bg-subtle"
                    />
                    <div className="min-w-0 text-[13px] space-y-1">
                      <p className="font-semibold text-ink">Handwritten list photo attached</p>
                      <p className="text-ink-muted leading-[1.45]">
                        Our personal shopper will view this image directly when preparing your itemized quote.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Customer Details & Abuja Location */}
            <div className="space-y-4 pt-4 border-t border-line">
              <h3 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                Customer &amp; Delivery Destination
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel htmlFor="cl-name">Your Full Name *</FieldLabel>
                  <Input
                    id="cl-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="cl-phone">WhatsApp Phone Number *</FieldLabel>
                  <Input
                    id="cl-phone"
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="cl-email">Email Address *</FieldLabel>
                  <Input
                    id="cl-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="cl-district"
                      className="block text-[13px] font-medium text-ink-secondary"
                    >
                      Abuja Delivery District *
                    </label>
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={async () => {
                        const detected = await detectLocationDistrict(false);
                        if (detected) setDistrict(detected.name);
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:text-brand-hover disabled:opacity-60"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                      <span>{isDetectingLocation ? 'Locating...' : 'Detect location'}</span>
                    </button>
                  </div>
                  <Select
                    id="cl-district"
                    value={district}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setDistrict(nextName);
                      const found = districts.find((d) => d.name === nextName);
                      if (found) setSelectedDistrict(found, 'manual');
                    }}
                  >
                    {districts.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.zone})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="cl-address">Abuja Street Address / Estate *</FieldLabel>
                  <Input
                    id="cl-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddress(val);
                      const matched = inferAbujaDistrictFromText(val, districts);
                      if (matched && matched.name !== district) {
                        setDistrict(matched.name);
                        setSelectedDistrict(matched, 'address');
                      }
                    }}
                    placeholder="e.g. House 12, 4th Avenue, Gwarinpa"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="flex items-start gap-2.5 p-3 rounded-control bg-subtle border border-line cursor-pointer text-[13px] text-ink">
                    <input
                      type="checkbox"
                      required
                      checked={locationConfirmed}
                      onChange={(e) => setLocationConfirmed(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-brand shrink-0"
                    />
                    <span>
                      I confirm my Abuja delivery location is{' '}
                      <strong className="font-semibold">{district}</strong> and the street address
                      above is accurate. I understand the minimum order is ₦{minOrder.toLocaleString()} and delivery is free every Wednesday and Saturday.
                    </span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="cl-instructions">
                    Additional Shopping Instructions (Optional)
                  </FieldLabel>
                  <Textarea
                    id="cl-instructions"
                    rows={2}
                    value={additionalInstructions}
                    onChange={(e) => setAdditionalInstructions(e.target.value)}
                    placeholder="e.g. Call before purchasing if sweet potatoes are out of stock; delivery preferred before 3:00 PM"
                  />
                </div>
              </div>
            </div>

            {/* Submission Area */}
            <div className="pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-[13px] text-ink-muted flex items-start sm:items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} />
                <span>You will receive an itemized quotation before any payment is requested.</span>
              </div>

              <Button type="submit" size="lg" fullWidthOnMobile className="shrink-0">
                <ClipboardList className="w-4 h-4" strokeWidth={1.75} />
                <span>Submit Shopping List for Quotation</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};
