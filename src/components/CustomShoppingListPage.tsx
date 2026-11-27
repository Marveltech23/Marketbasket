import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { inspectAndSanitizeImageFile } from '../lib/fileSecurity';
import { inferAbujaDistrictFromText } from '../lib/abujaLocation';
import { MeasurementUnit } from '../types';
import { 
  ClipboardList, 
  Plus, 
  Trash2, 
  Upload, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight, 
  Sparkles, 
  HelpCircle,
  Clock,
  MapPin,
  FileText,
  LocateFixed,
  Loader2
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
    showToast 
  } = useApp();

  const [customerName, setCustomerName] = useState(customerProfile?.name || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [email, setEmail] = useState(customerProfile?.email || '');
  const [address, setAddress] = useState(customerProfile?.address || '');
  const [district, setDistrict] = useState(customerProfile?.district || selectedDistrict.name);
  const [additionalInstructions, setAdditionalInstructions] = useState(customerProfile?.deliveryInstructions || '');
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
    }
  ]);

  const [submittedRequestNumber, setSubmittedRequestNumber] = useState<string | null>(null);

  const addRow = () => {
    setItems(prev => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        foodstuffName: '',
        quantity: '1',
        unit: 'paint bucket',
        qualityVariety: '',
        notes: '',
      }
    ]);
  };

  const removeRow = (id: string) => {
    if (items.length <= 1) {
      showToast('A shopping list must have at least one foodstuff item', 'warning');
      return;
    }
    setItems(prev => prev.filter(r => r.id !== id));
  };

  const updateRow = (id: string, field: keyof RowItem, value: string) => {
    setItems(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  // Preset Template Loader
  const loadPreset = (presetName: string) => {
    if (presetName === 'soup') {
      setItems([
        { id: 'p1', foodstuffName: 'Fresh Ugwu & Waterleaf', quantity: '4', unit: 'bunch', qualityVariety: 'Crisp green dawn harvest', notes: 'Keep fresh in paper wrap' },
        { id: 'p2', foodstuffName: 'Stockfish Ear & Body (Okporoko)', quantity: '1', unit: 'pack', qualityVariety: 'Thick original Norwegian', notes: 'Cut into bite pieces if possible' },
        { id: 'p3', foodstuffName: 'Hand-Peeled Egusi Seeds', quantity: '1', unit: 'paint bucket', qualityVariety: 'Plump white seeds', notes: 'Mill with some crayfish' },
        { id: 'p4', foodstuffName: 'Pure Nsukka Red Palm Oil', quantity: '2', unit: 'litre', qualityVariety: 'Rich deep red, no water', notes: 'Sealed container' },
      ]);
      showToast('Loaded "Sunday Soup Starter Pack" preset!', 'info');
    } else if (presetName === 'pantry') {
      setItems([
        { id: 'p1', foodstuffName: 'Stone-Free Nigerian Rice', quantity: '1', unit: 'bag (25kg)', qualityVariety: 'Long grain double-destoned', notes: 'No chaff' },
        { id: 'p2', foodstuffName: 'Sweet Honey Beans (Oloyin)', quantity: '1', unit: 'paint bucket', qualityVariety: 'Clean brown sweet grains', notes: 'Weevil-free' },
        { id: 'p3', foodstuffName: 'Yellow Garri', quantity: '1', unit: 'paint bucket', qualityVariety: 'Crisp, sour, oil-infused', notes: 'Very dry' },
        { id: 'p4', foodstuffName: 'Aliero Red Onions', quantity: '1', unit: 'paint bucket', qualityVariety: 'Dry skin, firm', notes: 'No soft or sprouting heads' },
      ]);
      showToast('Loaded "Monthly Pantry Restock" preset!', 'info');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const validItems = items.filter(it => it.foodstuffName.trim().length > 0);
    if (validItems.length === 0 && !attachedPhotoUrl) {
      showToast('Please add at least one foodstuff item or attach a photo of your list', 'warning');
      return;
    }

    for (const item of validItems) {
      if (!/^[1-9][0-9]*$/.test(item.quantity.trim())) {
        showToast(`Quantity for "${item.foodstuffName}" must be a whole number of at least 1`, 'error');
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
      items: finalItems
    });

    setSubmittedRequestNumber(req.requestNumber);
    setAttachedPhotoName(null);
    setAttachedPhotoUrl(null);
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  return (
    <div className="py-10 sm:py-14 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Page Header */}
        <div className="pb-8 mb-8 border-b border-stone-200 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
            Personal Shopper Service
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
            Your List. Our Market Run.
          </h1>
          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
            Have a list of foodstuffs you need? Send it to us and we&apos;ll handle the shopping for you. You&apos;ll receive an itemized quotation to review and approve before paying anything.
          </p>
        </div>

        {/* Hairline-Divided 6-Step Strip (No 6 Mini Cards) */}
        <div className="pb-8 mb-8 border-b border-stone-200">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 text-xs">
            {[
              { n: '01', title: 'Submit List', sub: 'Type or attach photo' },
              { n: '02', title: 'Price Check', sub: 'We verify live rates' },
              { n: '03', title: 'Receive Quote', sub: 'Itemized + delivery' },
              { n: '04', title: 'You Approve', sub: 'Zero obligation' },
              { n: '05', title: 'Pay Total', sub: 'Paystack secured' },
              { n: '06', title: 'Delivered', sub: 'Straight to your door' },
            ].map((s) => (
              <div key={s.n} className="space-y-1">
                <span className="text-[11px] font-bold text-[#C85A17] num">{s.n}</span>
                <p className="font-bold text-stone-900">{s.title}</p>
                <p className="text-[11px] text-stone-500">{s.sub}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-2 text-xs text-[#0f3e2e]">
            <ShieldCheck className="w-4 h-4 text-[#0f3e2e] shrink-0" />
            <span className="font-semibold">
              No automatic charge upon submission. You always inspect and approve the quotation first.
            </span>
          </div>
        </div>

        {/* Success Confirmation Banner */}
        {submittedRequestNumber && (
          <div className="mb-8 p-6 rounded-xl bg-[#EBF4EE] border border-emerald-300 animate-fade-in flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#0f3e2e] shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Shopping List Received
                </p>
                <h2 className="text-xl font-extrabold text-[#0f3e2e] num">
                  Request #{submittedRequestNumber}
                </h2>
                <p className="text-xs text-stone-700 mt-1 max-w-lg leading-relaxed">
                  Our Abuja order team is verifying live availability and fresh pricing for your items. An itemized quotation will be ready for your approval shortly.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setAccountInitialTab('quotations');
                setActiveTab('account');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-5 py-3 rounded-lg transition-colors shrink-0"
            >
              Track List in My Orders &amp; Lists
            </button>
          </div>
        )}

        {/* Quick-Fill Presets Strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 py-3 border-b border-stone-200">
          <span className="text-xs font-bold text-stone-700">Quick-Fill List Templates:</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadPreset('soup')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-stone-300 hover:border-[#0f3e2e] text-stone-800 hover:text-[#0f3e2e] transition-colors"
            >
              Sunday Soup Essentials
            </button>
            <button
              type="button"
              onClick={() => loadPreset('pantry')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-stone-300 hover:border-[#0f3e2e] text-stone-800 hover:text-[#0f3e2e] transition-colors"
            >
              Monthly Pantry Restock
            </button>
          </div>
        </div>

        {/* Main Custom List Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-stone-200 shadow-card p-6 sm:p-10 space-y-8">
          
          {/* Section 1: Foodstuff Repeatable Rows */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">Requested Foodstuffs</h3>
                <p className="text-xs text-stone-500">Specify names, preferred quantities, and quality details</p>
              </div>

              <button
                type="button"
                onClick={addRow}
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-300" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-4">
              {items.map((row, index) => (
                <div 
                  key={row.id}
                  className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200/90 relative group transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-stone-200 text-stone-800 text-[10px] flex items-center justify-center font-bold">
                        {index + 1}
                      </span>
                      <span>Item Entry</span>
                    </span>

                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        className="text-stone-400 hover:text-red-600 p-1 transition-colors"
                        title="Remove row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    
                    {/* Item Name (5 cols) */}
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Foodstuff Name {attachedPhotoUrl ? '(Optional with photo)' : '*'}
                      </label>
                      <input
                        type="text"
                        required={!attachedPhotoUrl}
                        value={row.foodstuffName}
                        onChange={(e) => updateRow(row.id, 'foodstuffName', e.target.value)}
                        placeholder="e.g. Benue Yam, Crayfish, Uziza seeds"
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-300 bg-white focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>

                    {/* Quantity (2 cols) */}
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Quantity *
                      </label>
                      <input
                        type="text"
                        required
                        value={row.quantity}
                        onChange={(e) => updateRow(row.id, 'quantity', e.target.value)}
                        placeholder="e.g. 3, 1/2"
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-300 bg-white focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none text-center font-bold"
                      />
                    </div>

                    {/* Unit (3 cols) */}
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Measurement Unit *
                      </label>
                      <select
                        value={row.unit}
                        onChange={(e) => updateRow(row.id, 'unit', e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-300 bg-white focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none capitalize"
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
                      </select>
                    </div>

                    {/* Variety / Quality Spec (2 cols on small, full width second row) */}
                    <div className="sm:col-span-12">
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Preferred Variety, Quality, or Specification (Optional)
                      </label>
                      <input
                        type="text"
                        value={row.qualityVariety}
                        onChange={(e) => updateRow(row.id, 'qualityVariety', e.target.value)}
                        placeholder="e.g. 'Very dry Ijebu style', 'Large lively snails', 'Red cocoyam for soup thickener'"
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addRow}
              className="mt-3 text-xs font-bold text-[#0f3e2e] hover:text-[#16533f] flex items-center gap-1.5 py-1 px-2 rounded-lg hover:bg-emerald-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add another item to list</span>
            </button>
          </div>

          {/* Section 2: Optional Handwritten / Photo List Upload */}
          <div className="p-4 sm:p-5 rounded-2xl bg-stone-50 border border-stone-200">
            <h4 className="text-xs font-bold text-stone-900 mb-1 flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#E67E22]" />
              <span>Optional: Attach Photo of Handwritten Shopping List</span>
            </h4>
            <p className="text-[11px] text-stone-500 mb-3">
              Already have a list scribbled on paper or your phone notepad? Upload an image and our team will transcribe it into your quotation.
            </p>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="cursor-pointer bg-white border border-stone-300 hover:border-emerald-600 px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 flex items-center gap-2 transition-colors">
                  {isProcessingPhoto ? (
                    <Loader2 className="w-4 h-4 text-[#0f3e2e] animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-stone-400" />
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
                      const checked = await inspectAndSanitizeImageFile(file, 960, 0.72);
                      setIsProcessingPhoto(false);
                      if (!checked.ok || !checked.randomFilename || !checked.dataUrl) {
                        showToast(checked.error || 'File rejected by security check', 'error');
                        return;
                      }
                      setAttachedPhotoName(checked.randomFilename);
                      setAttachedPhotoUrl(checked.dataUrl);
                      showToast('List photo attached! Our shopper will see it on the Operations Desk.', 'success');
                    }}
                  />
                </label>

                {attachedPhotoName && (
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-100/70 px-3 py-1.5 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Photo ready for shopper</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedPhotoName(null);
                        setAttachedPhotoUrl(null);
                      }}
                      className="text-stone-500 hover:text-rose-600 ml-1 font-bold"
                      title="Remove photo"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>

              {attachedPhotoUrl && (
                <div className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-stone-200 max-w-md">
                  <img
                    src={attachedPhotoUrl}
                    alt="Uploaded shopping list preview"
                    className="w-20 h-20 object-cover rounded-lg border border-stone-200 shrink-0 bg-stone-100"
                  />
                  <div className="min-w-0 text-[11px] space-y-1">
                    <p className="font-bold text-[#0f3e2e]">Handwritten list photo attached</p>
                    <p className="text-stone-500">
                      Our personal shopper will view this image directly when preparing your itemized quote.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Customer Details & Abuja Location */}
          <div className="space-y-4 pt-4 border-t border-stone-200">
            <h3 className="text-base font-bold text-stone-900">Customer & Delivery Destination</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Your Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">WhatsApp Phone Number *</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-stone-700">Abuja Delivery District *</label>
                  <button
                    type="button"
                    disabled={isDetectingLocation}
                    onClick={async () => {
                      const detected = await detectLocationDistrict(false);
                      if (detected) setDistrict(detected.name);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3e2e] hover:text-[#E67E22] disabled:opacity-60"
                  >
                    {isDetectingLocation ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <LocateFixed className="w-3 h-3 text-[#E67E22]" />
                    )}
                    <span>{isDetectingLocation ? 'Locating...' : 'Detect location'}</span>
                  </button>
                </div>
                <select
                  value={district}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setDistrict(nextName);
                    const found = districts.find((d) => d.name === nextName);
                    if (found) setSelectedDistrict(found, 'manual');
                  }}
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none bg-white font-medium text-stone-800"
                >
                  {districts.map(d => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Abuja Street Address / Estate *</label>
                <input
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
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Additional Shopping Instructions (Optional)</label>
                <textarea
                  rows={2}
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  placeholder="e.g. Call before purchasing if sweet potatoes are out of stock; delivery preferred before 3:00 PM"
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Submission Area */}
          <div className="pt-6 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-stone-500 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>You will receive an itemized quotation before any payment is requested.</span>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold text-sm px-8 py-4 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              <ClipboardList className="w-4 h-4 text-emerald-300" />
              <span>Submit Shopping List for Quotation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
