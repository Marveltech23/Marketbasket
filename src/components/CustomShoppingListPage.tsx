import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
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
  Eye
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
    submitCustomRequest, 
    customRequests,
    setActiveQuotationForModal, 
    setActiveTab,
    showToast 
  } = useApp();

  const [customerName, setCustomerName] = useState('Dr. Chidinma Okafor');
  const [phone, setPhone] = useState('+234 803 445 9921');
  const [email, setEmail] = useState('c.okafor@gmail.com');
  const [address, setAddress] = useState('Flat 4B, Hillview Residences, Mississippi St, Maitama');
  const [district, setDistrict] = useState(selectedDistrict.name);
  const [additionalInstructions, setAdditionalInstructions] = useState('Please ensure the crayfish is 100% sand-free and yams are dry.');
  const [attachedPhotoName, setAttachedPhotoName] = useState<string | null>(null);

  const [items, setItems] = useState<RowItem[]>([
    {
      id: 'row-1',
      foodstuffName: 'Old Benue White Yam',
      quantity: '4',
      unit: 'tuber',
      qualityVariety: 'Very firm and dry, not soft heads',
      notes: 'For pounded yam',
    },
    {
      id: 'row-2',
      foodstuffName: 'Clean Oron/Calabar Crayfish',
      quantity: '2',
      unit: 'paint bucket',
      qualityVariety: 'Large whole crayfish, sifted sand-free',
      notes: 'Clean whole, not ground',
    },
    {
      id: 'row-3',
      foodstuffName: 'Fresh Scotch Bonnet (Ata Rodo)',
      quantity: '1',
      unit: 'paint bucket',
      qualityVariety: 'Bright red and yellow, very spicy',
      notes: 'Morning fresh harvest',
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
    if (validItems.length === 0) {
      showToast('Please add at least one valid foodstuff name', 'warning');
      return;
    }

    const req = submitCustomRequest({
      customerName,
      phone,
      email,
      deliveryAddress: address,
      district,
      additionalInstructions,
      items: validItems
    });

    setSubmittedRequestNumber(req.requestNumber);
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  // Find a sample quotation ready for preview
  const sampleQuotation = customRequests.find(r => r.quotation)?.quotation;

  return (
    <div className="py-12 bg-[#FCFAF6]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EBF4EE] border border-emerald-200 text-[#0f3e2e] text-xs font-bold mb-3">
            <ClipboardList className="w-4 h-4 text-[#E67E22]" />
            <span>Abuja Market Shopper Service</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-[#0f3e2e] font-display tracking-tight">
            Your List. Our Market Run.
          </h1>

          <p className="text-sm sm:text-base text-stone-600 mt-3 leading-relaxed">
            Have a list of foodstuffs you need? Send it to us, and we’ll source the items from local markets for you. You’ll receive an itemized quotation to review and approve before paying anything.
          </p>
        </div>

        {/* 6-Step Custom List Workflow Bar */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-xs mb-10">
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-4 text-center">
            How The Custom List Workflow Operates:
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-[#FCFAF6] border border-stone-100">
              <span className="w-5 h-5 rounded-full bg-[#0f3e2e] text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-1.5">1</span>
              <p className="font-bold text-stone-900">Submit List</p>
              <p className="text-[10px] text-stone-500 mt-0.5">Type or photo upload</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FCFAF6] border border-stone-100">
              <span className="w-5 h-5 rounded-full bg-[#0f3e2e] text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-1.5">2</span>
              <p className="font-bold text-stone-900">Market Check</p>
              <p className="text-[10px] text-stone-500 mt-0.5">We check Utako/Wuse</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FCFAF6] border border-stone-100">
              <span className="w-5 h-5 rounded-full bg-[#0f3e2e] text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-1.5">3</span>
              <p className="font-bold text-stone-900">Receive Quote</p>
              <p className="text-[10px] text-stone-500 mt-0.5">Itemized with delivery</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EBF4EE] border border-emerald-200">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-1.5">4</span>
              <p className="font-bold text-emerald-950">You Approve</p>
              <p className="text-[10px] text-emerald-800 mt-0.5">Zero pressure</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FCFAF6] border border-stone-100">
              <span className="w-5 h-5 rounded-full bg-[#0f3e2e] text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-1.5">5</span>
              <p className="font-bold text-stone-900">Pay Quoted Total</p>
              <p className="text-[10px] text-stone-500 mt-0.5">Paystack secured</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FCFAF6] border border-stone-100">
              <span className="w-5 h-5 rounded-full bg-[#0f3e2e] text-white text-[11px] font-bold flex items-center justify-center mx-auto mb-1.5">6</span>
              <p className="font-bold text-stone-900">We Shop & Drop</p>
              <p className="text-[10px] text-stone-500 mt-0.5">Delivered to door</p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-center gap-2 text-xs text-stone-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-[#0f3e2e]">
              No automatic charge upon submission. You always inspect and approve the quotation first.
            </span>
          </div>
        </div>

        {/* Success Confirmation Card if just submitted */}
        {submittedRequestNumber && (
          <div className="mb-10 p-6 sm:p-8 rounded-3xl bg-emerald-50 border-2 border-emerald-300 shadow-lg animate-fade-in text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Shopping List Successfully Received
              </span>
              <h2 className="text-2xl font-black text-[#0f3e2e] mt-1">
                Request #{submittedRequestNumber}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 max-w-lg mx-auto mt-2 leading-relaxed">
                Our Abuja market sourcing team is reviewing current vendor prices at Utako and Wuse markets. An itemized quotation will be ready for your approval shortly.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setActiveTab('account');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-6 py-3 rounded-xl transition-all shadow-sm"
              >
                Track Status in Customer Account
              </button>

              {sampleQuotation && (
                <button
                  onClick={() => setActiveQuotationForModal(sampleQuotation)}
                  className="bg-white hover:bg-stone-50 text-[#0f3e2e] border border-emerald-300 text-xs font-bold px-5 py-3 rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Eye className="w-4 h-4 text-[#E67E22]" />
                  <span>View Sample Quotation</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Preset List Buttons */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-stone-100/70 p-3.5 rounded-2xl border border-stone-200">
          <span className="text-xs font-bold text-stone-700">Quick-Fill Popular List Presets:</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => loadPreset('soup')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-stone-300 hover:border-emerald-600 hover:text-[#0f3e2e] transition-colors"
            >
              🍲 Sunday Soup Essentials
            </button>
            <button
              type="button"
              onClick={() => loadPreset('pantry')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-stone-300 hover:border-emerald-600 hover:text-[#0f3e2e] transition-colors"
            >
              🌾 Monthly Pantry Restock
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
                        Foodstuff Name *
                      </label>
                      <input
                        type="text"
                        required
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

            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer bg-white border border-stone-300 hover:border-emerald-600 px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 flex items-center gap-2 transition-colors">
                <Upload className="w-4 h-4 text-stone-400" />
                <span>{attachedPhotoName ? 'Replace Photo' : 'Upload Image (PNG, JPG)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAttachedPhotoName(file.name);
                      showToast(`Attached image: ${file.name}`, 'info');
                    }
                  }}
                />
              </label>

              {attachedPhotoName && (
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-100/70 px-3 py-1.5 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{attachedPhotoName}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedPhotoName(null)}
                    className="text-stone-400 hover:text-red-500 ml-1"
                  >
                    ×
                  </button>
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
                <label className="block text-xs font-semibold text-stone-700 mb-1">Abuja Delivery District *</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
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
                  onChange={(e) => setAddress(e.target.value)}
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
