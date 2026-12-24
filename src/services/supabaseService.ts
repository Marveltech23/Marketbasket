import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { inspectAndSanitizeImageFile, sanitizeImageUrl } from '../lib/fileSecurity';
import { reportAndMaskError, inferErrorSeverity } from '../lib/errorHandler';
import { isSafeCustomListPhotoUrl } from '../lib/securityUtils';
import {
  Product,
  Category,
  Order,
  OrderStatus,
  OrderSourcingRecord,
  CustomShoppingRequest,
  CustomListStatus,
  CustomQuotation,
  CustomerProfile,
  CustomerRecord,
  NewsletterSubscriber,
  ContactInquiry,
  SystemErrorLog,
} from '../types';
import { INITIAL_PRODUCTS, CATEGORIES } from '../data/mockData';

export interface AdminSession {
  email: string;
  name: string;
  role: 'admin' | 'staff' | 'shopper' | 'dispatcher';
  authMode: 'supabase' | 'local';
}

export interface StorefrontBroadcastEvent {
  kind: 'order_update' | 'custom_list_update' | 'catalog_update';
  refId?: string;
  refNumber?: string;
  summary: string;
  timestamp?: string;
}

export const isSupabaseLive = (): boolean => Boolean(isSupabaseConfigured && supabase !== null);

let storefrontBroadcastSender: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
let storefrontBroadcastSubscribed = false;

const getOrCreateStorefrontBroadcastSender = () => {
  if (!supabase) return null;
  if (!storefrontBroadcastSender) {
    storefrontBroadcastSender = supabase.channel('foodbasket-storefront-live', {
      config: { broadcast: { self: false, ack: false } },
    });
    storefrontBroadcastSubscribed = false;
  }
  return storefrontBroadcastSender;
};

const ensureChannelSubscribed = (
  channel: ReturnType<NonNullable<typeof supabase>['channel']>
): Promise<void> => {
  if (storefrontBroadcastSubscribed) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timeout = setTimeout(finish, 2500);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        storefrontBroadcastSubscribed = true;
        clearTimeout(timeout);
        finish();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        storefrontBroadcastSubscribed = false;
        clearTimeout(timeout);
        finish();
      }
    });
  });
};

const ACCT_META_PREFIX = '\n[ACCT_META:';

interface AccountingMetaTrailer {
  dp?: OrderSourcingRecord['deliveryProvider'];
  ost?: number;
  oe?: number;
  me?: number;
  ss?: OrderSourcingRecord['marvabSettlementStatus'];
  sr?: string;
  sa?: string;
}

const parseAccountingMeta = (
  rawNotes?: string | null
): { cleanNotes?: string; meta: AccountingMetaTrailer } => {
  if (!rawNotes) return { cleanNotes: undefined, meta: {} };
  const idx = rawNotes.indexOf(ACCT_META_PREFIX);
  if (idx === -1) return { cleanNotes: rawNotes, meta: {} };
  const cleanNotes = rawNotes.slice(0, idx).trim() || undefined;
  const trailer = rawNotes.slice(idx + ACCT_META_PREFIX.length);
  const endIdx = trailer.lastIndexOf(']');
  if (endIdx === -1) return { cleanNotes, meta: {} };
  try {
    const parsed = JSON.parse(trailer.slice(0, endIdx));
    return { cleanNotes, meta: typeof parsed === 'object' && parsed ? parsed : {} };
  } catch {
    return { cleanNotes, meta: {} };
  }
};

const serializeAccountingMeta = (sourcing: OrderSourcingRecord): string | null => {
  const cleanNotes = parseAccountingMeta(sourcing.internalStaffNotes).cleanNotes || '';
  const meta: AccountingMetaTrailer = {};
  if (sourcing.deliveryProvider) meta.dp = sourcing.deliveryProvider;
  if (sourcing.obmSupplyTotal !== undefined) meta.ost = Math.round(sourcing.obmSupplyTotal);
  if (sourcing.obmEarnings !== undefined) meta.oe = Math.round(sourcing.obmEarnings);
  if (sourcing.marvabEarnings !== undefined) meta.me = Math.round(sourcing.marvabEarnings);
  if (sourcing.marvabSettlementStatus) meta.ss = sourcing.marvabSettlementStatus;
  if (sourcing.marvabSettlementRef) meta.sr = sourcing.marvabSettlementRef;
  if (sourcing.marvabSettledAt) meta.sa = sourcing.marvabSettledAt;

  if (Object.keys(meta).length === 0) return cleanNotes || null;
  return `${cleanNotes}${ACCT_META_PREFIX}${JSON.stringify(meta)}]`;
};

const mapDbOrderToAppOrder = (row: any): Order => {
  const sourcingRow = Array.isArray(row.order_sourcing_records)
    ? row.order_sourcing_records[0]
    : row.order_sourcing_records;

  const subtotal = Number(row.subtotal || 0);
  const deliveryFee = Number(row.delivery_fee || 0);

  return {
    id: row.id,
    orderNumber: row.order_number,
    createdAt: row.created_at,
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      email: row.customer_email,
      address: row.delivery_address,
      district: row.district,
      landmark: row.landmark || undefined,
      deliveryInstructions: row.delivery_instructions || undefined,
    },
    items: (row.order_items || []).map((it: any) => ({
      id: it.id,
      productId: it.product_id || undefined,
      productName: it.product_name,
      variantName: it.variant_name,
      unit: it.unit,
      unitPrice: Number(it.unit_price || 0),
      quantity: Number(it.quantity || 1),
      subtotal: Number(it.subtotal || 0),
      instructions: it.instructions || undefined,
      actualMarketCost: it.actual_market_cost !== null && it.actual_market_cost !== undefined
        ? Number(it.actual_market_cost)
        : undefined,
      sourcingNotes: it.sourcing_notes || undefined,
      substitutionStatus: it.substitution_status || 'original',
    })),
    subtotal,
    deliveryFee,
    total: Number(row.total || subtotal + deliveryFee),
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    orderStatus: row.order_status as OrderStatus,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    assignedRider: row.assigned_rider || undefined,
    deliveryPin: row.delivery_pin || undefined,
    deliveryDate: row.delivery_date || undefined,
    paymentReference: row.payment_reference || undefined,
    isCustomListOrder: Boolean(row.is_custom_list_order),
    quotationId: row.quotation_id || undefined,
    sourcing: (() => {
      if (sourcingRow) {
        const { cleanNotes, meta } = parseAccountingMeta(sourcingRow.internal_staff_notes);
        return {
          marketLocation: sourcingRow.market_location || 'Abuja Operations Hub',
          shopperName: sourcingRow.shopper_name || 'OBM Foods',
          actualMarketTotalCost: Number(sourcingRow.actual_market_total_cost || 0),
          packagingCost: Number(sourcingRow.packaging_cost ?? 0),
          riderDeliveryFeePaid: Number(sourcingRow.rider_delivery_fee_paid ?? deliveryFee),
          customerDeliveryFeeCollected: Number(sourcingRow.customer_delivery_fee_collected ?? deliveryFee),
          deliveryProvider: (sourcingRow.delivery_provider || meta.dp || 'Bolt') as OrderSourcingRecord['deliveryProvider'],
          productRevenue: Number(sourcingRow.product_revenue || subtotal),
          netContribution: Number(sourcingRow.net_contribution || 0),
          obmSupplyTotal:
            sourcingRow.obm_supply_total !== null && sourcingRow.obm_supply_total !== undefined
              ? Number(sourcingRow.obm_supply_total)
              : meta.ost,
          obmEarnings:
            sourcingRow.obm_earnings !== null && sourcingRow.obm_earnings !== undefined
              ? Number(sourcingRow.obm_earnings)
              : meta.oe,
          marvabEarnings:
            sourcingRow.marvab_earnings !== null && sourcingRow.marvab_earnings !== undefined
              ? Number(sourcingRow.marvab_earnings)
              : meta.me,
          marvabSettlementStatus: (sourcingRow.marvab_settlement_status ||
            meta.ss ||
            'unsettled') as OrderSourcingRecord['marvabSettlementStatus'],
          marvabSettlementRef: sourcingRow.marvab_settlement_ref || meta.sr || undefined,
          marvabSettledAt: sourcingRow.marvab_settled_at || meta.sa || undefined,
          internalStaffNotes: cleanNotes,
        };
      }
      return {
        marketLocation: 'Abuja Operations Hub',
        shopperName: 'OBM Foods',
        actualMarketTotalCost: Math.round(subtotal * 0.78),
        packagingCost: 0,
        riderDeliveryFeePaid: deliveryFee,
        customerDeliveryFeeCollected: deliveryFee,
        deliveryProvider: 'Bolt' as OrderSourcingRecord['deliveryProvider'],
        productRevenue: subtotal,
        netContribution: Math.round(subtotal * 0.22),
        marvabSettlementStatus: 'unsettled' as OrderSourcingRecord['marvabSettlementStatus'],
      };
    })(),
  };
};

const mapDbRequestToAppRequest = (row: any): CustomShoppingRequest => {
  const quotations = Array.isArray(row.custom_quotations) ? row.custom_quotations : [];
  // Pick the most recent quotation if multiple exist
  const latestQuote = quotations.sort(
    (a: any, b: any) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  )[0];

  return {
    id: row.id,
    requestNumber: row.request_number,
    createdAt: row.created_at,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email,
    deliveryAddress: row.delivery_address,
    district: row.district,
    additionalInstructions: row.additional_instructions || undefined,
    attachedPhotoUrl: row.attached_photo_url || undefined,
    status: row.status as CustomListStatus,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    linkedOrderNumber: row.linked_order_number || undefined,
    lastEditedAt: row.last_edited_at || undefined,
    editCount: Number(row.edit_count || 0),
    hasUnreadEdit: Boolean(row.has_unread_edit),
    items: Array.isArray(row.items) ? row.items : [],
    quotation: latestQuote
      ? {
          id: latestQuote.id,
          quotationNumber: latestQuote.quotation_number,
          requestId: latestQuote.request_id,
          createdAt: latestQuote.created_at,
          expiresAt: latestQuote.expires_at,
          customer: {
            name: latestQuote.customer_name,
            phone: latestQuote.phone,
            email: latestQuote.email,
            deliveryAddress: latestQuote.delivery_address,
            district: latestQuote.district,
          },
          items: Array.isArray(latestQuote.items) ? latestQuote.items : [],
          itemsSubtotal: Number(latestQuote.items_subtotal || 0),
          // Delivery is free for the customer, so an older quote that listed a
          // delivery fee is shown without it while it awaits approval.
          deliveryFee:
            latestQuote.status === 'awaiting_customer_approval'
              ? 0
              : Number(latestQuote.delivery_fee || 0),
          totalPayable:
            latestQuote.status === 'awaiting_customer_approval'
              ? Number(latestQuote.items_subtotal || 0)
              : Number(latestQuote.total_payable || 0),
          status: latestQuote.status,
          staffNotes: latestQuote.staff_notes || undefined,
        }
      : undefined,
  };
};

// Messages the server writes for customers; everything else stays masked.
const customerMessage = (error: { message?: string } | null): string | null =>
  /^(The minimum order is|Please refresh the page|Only \d+ left of )|is sold out for this delivery|out of stock/.test(error?.message || '') ? error!.message! : null;

export const supabaseService = {
  isConnected(): boolean {
    return isSupabaseLive();
  },

  // 1. Fetch Categories
  async getCategories(): Promise<Category[]> {
    if (!this.isConnected() || !supabase) return CATEGORIES;

    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('created_at', { ascending: true });
      if (error || !data || data.length === 0) {
        return CATEGORIES;
      }
      return data.map((c: any) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description || '',
        image: c.image || '',
        itemCount: Number(c.item_count || 0),
      }));
    } catch (err) {
      console.error('Error in getCategories:', err);
      return CATEGORIES;
    }
  },

  // 2. Fetch Products + Variants
  // Buying costs are staff-only (variant_costs), so only the admin page asks for them.
  async getProducts(withCosts = false): Promise<Product[]> {
    if (!this.isConnected() || !supabase) {
      return INITIAL_PRODUCTS;
    }

    try {
      const { data: productsData, error: prodErr } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .order('last_price_updated', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: true });

      if (prodErr || !productsData || productsData.length === 0) {
        if (prodErr) console.warn('Falling back to local products:', prodErr.message);
        return INITIAL_PRODUCTS;
      }

      const [{ data: costRows }, { data: lowSizes }] = await Promise.all([
        withCosts
          ? supabase.from('variant_costs').select('variant_id, shopper_price, market_cost')
          : Promise.resolve({ data: [] }),
        // Sizes nearly finished for the next delivery; the server checks again at checkout.
        supabase.rpc('get_low_availability'),
      ]);
      const left = (lowSizes || {}) as Record<string, number>;
      const costs = new Map((costRows || []).map((c: any) => [c.variant_id as string, c]));

      return productsData.map((p: any) => ({
        id: p.id,
        name: p.name,
        localName: p.local_name || undefined,
        category: p.category_id,
        description: p.description || '',
        storageTips: p.storage_tips || undefined,
        sourcingOrigin: p.sourcing_origin || undefined,
        image: p.image,
        additionalImages: Array.isArray(p.additional_images) ? p.additional_images : [],
        isPopular: Boolean(p.is_popular),
        isSeasonal: Boolean(p.is_seasonal),
        inStock: Boolean(p.in_stock),
        lastPriceUpdated: p.last_price_updated,
        variants: (p.product_variants || [])
          .map((v: any) => ({
            id: v.id,
            name: v.name,
            unit: v.unit,
            unitAmount: Number(v.unit_amount || 1),
            price: Number(v.price || 0),
            marketPurchaseEstCost: costs.get(v.id)?.market_cost ?? undefined,
            obmSupplyPrice: costs.get(v.id)?.shopper_price ?? undefined,
            inStock: Boolean(v.in_stock),
            leftForDelivery: v.id in left ? Number(left[v.id]) : undefined,
          }))
          .sort((a: any, b: any) => a.price - b.price || a.id.localeCompare(b.id)),
      }));
    } catch (err) {
      console.error('Error in getProducts:', err);
      return INITIAL_PRODUCTS;
    }
  },

  // 3. Upsert Product & Variants (Admin Staff — verifies row persisted in Postgres)
  async upsertProduct(product: Product): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false, error: 'Supabase not connected' };

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        return {
          ok: false,
          error: 'Your Admin Supabase session expired. Please Sign Out and sign back in at /admin.',
        };
      }

      const safeImage = sanitizeImageUrl(product.image);
      if (!safeImage) {
        return {
          ok: false,
          error: 'Invalid image URL. Only HTTPS image URLs or verified uploaded JPEG/PNG/WebP photos are allowed.',
        };
      }

      const { data: savedProd, error: prodErr } = await supabase
        .from('products')
        .upsert(
          {
            id: product.id,
            name: product.name,
            local_name: product.localName || null,
            category_id: product.category || null,
            description: product.description,
            storage_tips: product.storageTips || null,
            sourcing_origin: product.sourcingOrigin || null,
            image: safeImage,
            additional_images: product.additionalImages || [],
            is_popular: Boolean(product.isPopular),
            is_seasonal: Boolean(product.isSeasonal),
            in_stock: Boolean(product.inStock),
            last_price_updated: product.lastPriceUpdated || new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .select('id');

      if (prodErr) {
        const masked = reportAndMaskError(
          'catalog.upsert_product',
          prodErr,
          'Unable to save foodstuff changes right now. Please try again.'
        );
        return { ok: false, error: masked.userMessage };
      }

      if (!savedProd || savedProd.length === 0) {
        const masked = reportAndMaskError(
          'catalog.upsert_product.zero_rows',
          'RLS blocked upsertProduct (0 rows returned)',
          'Unable to save foodstuff changes right now. Please check your permissions and try again.'
        );
        return { ok: false, error: masked.userMessage };
      }

      if (product.variants && product.variants.length > 0) {
        const variantIds = product.variants.map((v) => v.id);

        // Remove variants that staff deleted from this product
        const { data: existingVars } = await supabase
          .from('product_variants')
          .select('id')
          .eq('product_id', product.id);

        const idsToRemove = (existingVars || [])
          .map((ev: any) => ev.id as string)
          .filter((id) => !variantIds.includes(id));

        if (idsToRemove.length > 0) {
          await supabase.from('product_variants').delete().in('id', idsToRemove);
        }

        const extendedVariantPayload = product.variants.map((v) => ({
          id: v.id,
          product_id: product.id,
          name: v.name,
          unit: v.unit,
          unit_amount: v.unitAmount,
          price: v.price,
          market_purchase_est_cost: v.marketPurchaseEstCost ?? null,
          obm_supply_price: v.obmSupplyPrice || null,
          in_stock: Boolean(v.inStock),
        }));

        // The database moves the two cost columns to the private variant_costs table.
        const { data: savedVars, error: varErr } = await supabase
          .from('product_variants')
          .upsert(extendedVariantPayload, { onConflict: 'id' })
          .select('id');

        if (varErr) {
          const masked = reportAndMaskError(
            'catalog.upsert_variants',
            varErr,
            'Unable to save product prices right now. Please try again.'
          );
          return { ok: false, error: masked.userMessage };
        }
        if (!savedVars || savedVars.length === 0) {
          const masked = reportAndMaskError(
            'catalog.upsert_variants.zero_rows',
            'RLS blocked upsert product_variants (0 rows returned)',
            'Unable to save product prices right now. Please try again.'
          );
          return { ok: false, error: masked.userMessage };
        }
      }

      return { ok: true };
    } catch (err: any) {
      const masked = reportAndMaskError(
        'catalog.upsert_product.exception',
        err,
        'Unable to save foodstuff changes right now. Please try again.'
      );
      return { ok: false, error: masked.userMessage };
    }
  },

  // 3b. Delete Product (Admin Staff)
  async deleteProduct(productId: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };
    try {
      const { data, error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId)
        .select('id');
      if (error) {
        const masked = reportAndMaskError('catalog.delete_product', error, 'Unable to delete foodstuff right now.');
        return { ok: false, error: masked.userMessage };
      }
      if (!data || data.length === 0) {
        const masked = reportAndMaskError('catalog.delete_product.zero_rows', 'RLS blocked deleteProduct', 'Unable to delete foodstuff right now.');
        return { ok: false, error: masked.userMessage };
      }
      return { ok: true };
    } catch (err: any) {
      const masked = reportAndMaskError('catalog.delete_product.exception', err, 'Unable to delete foodstuff right now.');
      return { ok: false, error: masked.userMessage };
    }
  },

  // 3c. Upsert Category (Admin Staff — verifies row persisted in Postgres)
  async upsertCategory(category: Category): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        return {
          ok: false,
          error: 'Your Admin Supabase session expired. Please Sign Out and sign back in at /admin.',
        };
      }

      const safeImage = sanitizeImageUrl(category.image);
      if (!safeImage) {
        return {
          ok: false,
          error: 'Invalid category image URL. Only HTTPS URLs or verified uploaded photos are allowed.',
        };
      }

      const { data, error } = await supabase
        .from('categories')
        .upsert(
          {
            id: category.id,
            name: category.name,
            slug: category.slug,
            description: category.description || '',
            image: safeImage,
            item_count: category.itemCount || 0,
          },
          { onConflict: 'id' }
        )
        .select('id');

      if (error) {
        const masked = reportAndMaskError('catalog.upsert_category', error, 'Unable to save category right now.');
        return { ok: false, error: masked.userMessage };
      }
      if (!data || data.length === 0) {
        const masked = reportAndMaskError('catalog.upsert_category.zero_rows', 'RLS blocked upsertCategory', 'Unable to save category right now.');
        return { ok: false, error: masked.userMessage };
      }
      return { ok: true };
    } catch (err: any) {
      const masked = reportAndMaskError('catalog.upsert_category.exception', err, 'Unable to save category right now.');
      return { ok: false, error: masked.userMessage };
    }
  },

  // 3d. Delete Category (Admin Staff)
  async deleteCategory(categoryId: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };
    try {
      const { data, error } = await supabase
        .from('categories')
        .delete()
        .eq('id', categoryId)
        .select('id');
      if (error) {
        const masked = reportAndMaskError('catalog.delete_category', error, 'Unable to delete category right now.');
        return { ok: false, error: masked.userMessage };
      }
      if (!data || data.length === 0) {
        const masked = reportAndMaskError('catalog.delete_category.zero_rows', 'RLS blocked deleteCategory', 'Unable to delete category right now.');
        return { ok: false, error: masked.userMessage };
      }
      return { ok: true };
    } catch (err: any) {
      const masked = reportAndMaskError('catalog.delete_category.exception', err, 'Unable to delete category right now.');
      return { ok: false, error: masked.userMessage };
    }
  },

  // 3e. Deep Security Inspection + Pixel Re-Encode + Cryptographically Random Filename
  async uploadCatalogImage(
    file: File,
    folder: 'products' | 'categories' | 'custom-lists' = 'products'
  ): Promise<{ ok: boolean; url?: string; randomFilename?: string; error?: string }> {
    try {
      // Customer handwritten list photos NEVER upload to public buckets (prevents public listing/PII leaks).
      // Encode once cleanly to compact 640px WebP/JPEG (auto-stepping down to 480px if > 260 KB) and hard-cap <= 320 KB.
      if (folder === 'custom-lists') {
        let inspected = await inspectAndSanitizeImageFile(file, 640, 0.68);
        if (!inspected.ok || !inspected.dataUrl || !inspected.randomFilename) {
          return { ok: false, error: inspected.error || 'File rejected by security inspection.' };
        }
        if (inspected.dataUrl.length > 260_000) {
          inspected = await inspectAndSanitizeImageFile(file, 480, 0.55);
          if (!inspected.ok || !inspected.dataUrl || !inspected.randomFilename) {
            return { ok: false, error: inspected.error || 'File rejected by security inspection.' };
          }
        }
        if (inspected.dataUrl.length > 320_000) {
          return {
            ok: false,
            error: 'Image is too complex/large after compression. Please upload a clearer, smaller photo.',
          };
        }
        return {
          ok: true,
          url: inspected.dataUrl,
          randomFilename: inspected.randomFilename,
        };
      }

      // Staff catalogue & category uploads stay crisp at 640px WebP (~18-45 KB) on public CDN `catalog-images` bucket.
      const inspected = await inspectAndSanitizeImageFile(file, 640, 0.72);
      if (!inspected.ok || !inspected.dataUrl || !inspected.blob || !inspected.randomFilename) {
        return { ok: false, error: inspected.error || 'File rejected by security inspection.' };
      }

      if (this.isConnected() && supabase) {
        try {
          const randomPath = `${folder}/${inspected.randomFilename}`;
          const { error: uploadErr } = await supabase.storage
            .from('catalog-images')
            .upload(randomPath, inspected.blob, {
              contentType: inspected.contentType || 'image/webp',
              cacheControl: '31536000',
              upsert: false,
            });

          if (!uploadErr) {
            const { data: pub } = supabase.storage.from('catalog-images').getPublicUrl(randomPath);
            if (pub?.publicUrl) {
              return { ok: true, url: pub.publicUrl, randomFilename: inspected.randomFilename };
            }
          }
        } catch {
          // Storage bucket not configured yet — fall back to compact Data URL below
        }
      }

      // Compact fallback if catalog-images bucket is not yet created so Postgres rows stay small
      const compactFallback = await inspectAndSanitizeImageFile(file, 480, 0.58);
      return {
        ok: true,
        url: compactFallback.ok && compactFallback.dataUrl ? compactFallback.dataUrl : inspected.dataUrl,
        randomFilename: inspected.randomFilename,
      };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Image upload failed' };
    }
  },

  // 3b. Remove Replaced / Deleted Image from Supabase `catalog-images` Storage (prevents orphan bloat)
  async deleteCatalogStorageImage(publicUrl?: string | null): Promise<boolean> {
    if (!publicUrl || !this.isConnected() || !supabase) return false;
    try {
      const marker = '/storage/v1/object/public/catalog-images/';
      const idx = publicUrl.indexOf(marker);
      if (idx === -1) return false;
      const relativePath = decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
      if (!relativePath || relativePath.includes('..')) return false;
      const { error } = await supabase.storage.from('catalog-images').remove([relativePath]);
      return !error;
    } catch {
      return false;
    }
  },

  // 4. Fetch Orders (bounded to recent 120 by default for low egress; pass 0 for full lifetime history)
  async getOrders(limit: number = 120): Promise<Order[] | null> {
    if (!this.isConnected() || !supabase) return null;

    try {
      let query = supabase
        .from('orders')
        .select('*, order_items(*), order_sourcing_records(*)')
        // Unpaid checkouts are not orders; the owner finds them under Payment problems.
        .in('payment_status', ['paid', 'refunded'])
        .order('created_at', { ascending: false });

      if (limit > 0) {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) {
        console.warn('Could not fetch live orders:', error.message);
        return null;
      }

      return (data || []).map(mapDbOrderToAppOrder);
    } catch (err) {
      console.error('Error in getOrders:', err);
      return null;
    }
  },

  // 5. Server-Verified Order Creation (NEVER sends prices, delivery fees, or totals from frontend)
  async createVerifiedOrder(params: {
    customer: Order['customer'];
    paymentMethod: Order['paymentMethod'];
    marketingOptIn: boolean;
    items: {
      product_id: string;
      variant_id: string;
      quantity: number;
      instructions?: string;
    }[];
  }): Promise<{ ok: boolean; order?: Order; error?: string }> {
    if (!this.isConnected() || !supabase) {
      return { ok: false, error: 'Database is not connected.' };
    }

    // Client pre-check (backend RPC enforces this authoritatively as well)
    for (const item of params.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 500) {
        return { ok: false, error: 'Quantity must be a whole number of at least 1.' };
      }
    }

    try {
      const { data, error } = await supabase.rpc('create_verified_order', {
        p_customer_name: params.customer.name.trim(),
        p_customer_phone: params.customer.phone.trim(),
        p_customer_email: params.customer.email.trim().toLowerCase(),
        p_delivery_address: params.customer.address.trim(),
        p_district: params.customer.district,
        p_landmark: params.customer.landmark?.trim() || null,
        p_delivery_instructions: params.customer.deliveryInstructions?.trim() || null,
        p_payment_method: params.paymentMethod,
        p_marketing_opt_in: Boolean(params.marketingOptIn),
        p_items: params.items.map((it) => ({
          product_id: it.product_id,
          variant_id: it.variant_id,
          quantity: it.quantity,
          instructions: it.instructions || null,
        })),
      });

      const shown = customerMessage(error);
      if (shown) return { ok: false, error: shown };
      if (error || !data) {
        const masked = reportAndMaskError(
          'checkout.create_verified_order',
          error || 'Empty response from create_verified_order RPC',
          'We could not complete your order right now. Please try again or contact support.'
        );
        return { ok: false, error: masked.userMessage };
      }

      return { ok: true, order: mapDbOrderToAppOrder(data) };
    } catch (err: any) {
      const masked = reportAndMaskError(
        'checkout.create_verified_order.exception',
        err,
        'We could not complete your order right now. Please try again or contact support.'
      );
      return { ok: false, error: masked.userMessage };
    }
  },

  // 5b. Server-Verified Quotation Approval -> Order Creation (uses ONLY DB quotation prices + owner check)
  async approveQuotationAndCreateOrder(
    quotationId: string,
    paymentMethod: Order['paymentMethod'],
    ownerPhone?: string,
    ownerEmail?: string
  ): Promise<{ ok: boolean; order?: Order; error?: string }> {
    if (!this.isConnected() || !supabase) {
      return { ok: false, error: 'Service is temporarily unavailable. Please try again shortly.' };
    }

    try {
      const { data, error } = await supabase.rpc('approve_quotation_and_create_order', {
        p_quotation_id: quotationId,
        p_payment_method: paymentMethod,
        p_phone: ownerPhone?.trim() || null,
        p_email: ownerEmail?.trim().toLowerCase() || null,
      });

      const shown = customerMessage(error);
      if (shown) return { ok: false, error: shown };
      if (error || !data) {
        const masked = reportAndMaskError(
          'quotation.approve_and_create_order',
          error || 'Empty response from approve_quotation_and_create_order RPC',
          'We could not process your quotation approval right now. Please try again or contact support.'
        );
        return { ok: false, error: masked.userMessage };
      }

      return { ok: true, order: mapDbOrderToAppOrder(data) };
    } catch (err: any) {
      const masked = reportAndMaskError(
        'quotation.approve_and_create_order.exception',
        err,
        'We could not process your quotation approval right now. Please try again or contact support.'
      );
      return { ok: false, error: masked.userMessage };
    }
  },

  // 5c. Server-Side 4-Digit Proof-of-Delivery PIN Verification RPC (H2)
  async verifyDeliveryPinAndComplete(
    orderId: string,
    pin?: string,
    overrideReason?: string
  ): Promise<{ ok: boolean; note?: string; error?: string; rpcUnavailable?: boolean }> {
    if (!this.isConnected() || !supabase) {
      return { ok: false, rpcUnavailable: true, error: 'Database offline' };
    }

    try {
      const { data, error } = await supabase.rpc('verify_delivery_pin_and_complete', {
        p_order_id: orderId,
        p_pin: pin?.trim() || null,
        p_override_reason: overrideReason?.trim() || null,
      });

      if (error) {
        const msg = String(error.message || '');
        if (error.code === '42883' || msg.includes('Could not find the function')) {
          return { ok: false, rpcUnavailable: true, error: msg };
        }
        return { ok: false, error: msg };
      }

      if (data && typeof data === 'object' && 'ok' in data) {
        const payload = data as { ok: boolean; note?: string; error?: string };
        return payload;
      }

      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'PIN verification failed' };
    }
  },

  // 6. Update Order Status (Admin Staff)
  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    statusHistory: Order['statusHistory']
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };

    try {
      const { error } = await supabase
        .from('orders')
        .update({
          order_status: status,
          status_history: statusHistory,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId);

      if (error) {
        console.error('Error updating order status in Supabase:', error);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Exception updating order status:', err);
      return { ok: false, error: err?.message };
    }
  },

  // 6b. Process Real Refund Accounting (Updates payment_status, order_status & sourcing contribution)
  async updateOrderRefund(
    orderId: string,
    paymentStatus: Order['paymentStatus'],
    orderStatus: OrderStatus,
    statusHistory: Order['statusHistory'],
    updatedSourcing?: OrderSourcingRecord
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          payment_status: paymentStatus,
          order_status: orderStatus,
          status_history: statusHistory,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId);

      if (error) {
        console.error('Error recording order refund in Supabase:', error);
        return { ok: false, error: error.message };
      }

      if (updatedSourcing) {
        await this.upsertOrderSourcing(orderId, updatedSourcing);
      }

      return { ok: true };
    } catch (err: any) {
      console.error('Exception recording order refund:', err);
      return { ok: false, error: err?.message };
    }
  },

  // 7. Assign Dispatch Rider (Admin Staff)
  async assignRider(
    orderId: string,
    rider: NonNullable<Order['assignedRider']>,
    orderStatus: OrderStatus,
    statusHistory: Order['statusHistory']
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };

    try {
      const { error } = await supabase
        .from('orders')
        .update({
          assigned_rider: rider,
          order_status: orderStatus,
          status_history: statusHistory,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId);

      if (error) {
        console.error('Error assigning rider in Supabase:', error);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Exception assigning rider:', err);
      return { ok: false, error: err?.message };
    }
  },

  // 8. Upsert Order Sourcing & Profit Margin Record (Admin Staff)
  async upsertOrderSourcing(
    orderId: string,
    sourcing: OrderSourcingRecord
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };

    try {
      const cleanNotes = parseAccountingMeta(sourcing.internalStaffNotes).cleanNotes || null;
      const corePayload = {
        order_id: orderId,
        market_location: sourcing.marketLocation,
        shopper_name: sourcing.shopperName || 'OBM Foods',
        actual_market_total_cost: sourcing.actualMarketTotalCost,
        packaging_cost: sourcing.packagingCost,
        rider_delivery_fee_paid: sourcing.riderDeliveryFeePaid,
        customer_delivery_fee_collected: sourcing.customerDeliveryFeeCollected,
        product_revenue: sourcing.productRevenue,
        net_contribution: sourcing.netContribution,
      };

      const extendedPayload = {
        ...corePayload,
        delivery_provider: sourcing.deliveryProvider || 'Bolt',
        obm_supply_total: sourcing.obmSupplyTotal ?? null,
        obm_earnings: sourcing.obmEarnings ?? null,
        marvab_earnings: sourcing.marvabEarnings ?? null,
        marvab_settlement_status: sourcing.marvabSettlementStatus || 'unsettled',
        marvab_settlement_ref: sourcing.marvabSettlementRef || null,
        marvab_settled_at: sourcing.marvabSettledAt || null,
        internal_staff_notes: cleanNotes,
      };

      let { error } = await supabase
        .from('order_sourcing_records')
        .upsert(extendedPayload, { onConflict: 'order_id' });

      // Graceful fallback if 004_accounting_and_settlements.sql hasn't been executed yet:
      // persist all accounting fields safely inside internal_staff_notes trailer so zero data is lost.
      if (error && /delivery_provider|obm_|marvab_|column|PGRST204/i.test(`${error.code || ''} ${error.message || ''}`)) {
        const fallbackRes = await supabase
          .from('order_sourcing_records')
          .upsert(
            {
              ...corePayload,
              internal_staff_notes: serializeAccountingMeta(sourcing),
            },
            { onConflict: 'order_id' }
          );
        error = fallbackRes.error;
      }

      if (error) {
        console.error('Error saving sourcing record in Supabase:', error);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Exception saving sourcing record:', err);
      return { ok: false, error: err?.message };
    }
  },

  // 9. Fetch Custom Shopping Requests + Quotations (bounded to recent 80 by default; pass 0 for full history)
  async getCustomRequests(limit: number = 80): Promise<CustomShoppingRequest[] | null> {
    if (!this.isConnected() || !supabase) return null;

    try {
      let query = supabase
        .from('custom_shopping_requests')
        .select('*, custom_quotations(*)')
        .order('created_at', { ascending: false });

      if (limit > 0) {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) {
        console.warn('Could not fetch live custom requests:', error.message);
        return null;
      }

      // The shopper's prices are kept apart from the quotation customers see.
      const quotationIds = (data || []).flatMap((r: any) => (r.custom_quotations || []).map((q: any) => q.id));
      const { data: costRows } = quotationIds.length
        ? await supabase.from('quotation_costs').select('quotation_id, items').in('quotation_id', quotationIds)
        : { data: [] };
      const costs = new Map<string, any>(
        (costRows || []).flatMap((row: any) =>
          (row.items || []).map((c: any) => [`${row.quotation_id}|${c.id}`, c] as [string, any])
        )
      );
      return (data || []).map(mapDbRequestToAppRequest).map((req) =>
        req.quotation
          ? {
              ...req,
              quotation: {
                ...req.quotation,
                items: req.quotation.items.map((item) => {
                  const cost = costs.get(`${req.quotation!.id}|${item.id}`);
                  return cost
                    ? { ...item, obmSupplyPrice: cost.shopperUnit ?? undefined, marketCost: cost.marketCost ?? undefined }
                    : item;
                }),
              },
            }
          : req
      );
    } catch (err) {
      console.error('Error in getCustomRequests:', err);
      return null;
    }
  },

  // 10. Save Custom Shopping Request
  async saveCustomRequest(request: CustomShoppingRequest): Promise<boolean> {
    if (!this.isConnected() || !supabase) {
      return false;
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const customerId = sessionData.session?.user?.id || null;

      // M1: Enforce strict attached_photo_url allowlist (blocks external tracking pixels)
      const safeAttachedPhoto =
        request.attachedPhotoUrl && isSafeCustomListPhotoUrl(request.attachedPhotoUrl)
          ? request.attachedPhotoUrl.trim()
          : null;

      const { error } = await supabase.from('custom_shopping_requests').insert({
        id: request.id,
        request_number: request.requestNumber,
        customer_id: customerId,
        customer_name: request.customerName.trim().slice(0, 150),
        phone: request.phone.trim().slice(0, 40),
        email: request.email.trim().toLowerCase().slice(0, 200),
        delivery_address: request.deliveryAddress.trim().slice(0, 400),
        district: request.district,
        additional_instructions: request.additionalInstructions?.trim().slice(0, 1000) || null,
        attached_photo_url: safeAttachedPhoto,
        status: 'submitted',
        status_history: request.statusHistory || [],
        linked_order_number: null,
        items: request.items.slice(0, 50),
      });

      if (error) {
        console.error('Error inserting custom request in Supabase:', error);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error saving custom request to Supabase:', err);
      return false;
    }
  },

  // 10b. Update Custom Shopping Request Fulfilment Stage & Live Note (Admin Staff)
  async updateCustomRequestStage(
    requestId: string,
    status: CustomListStatus,
    statusHistory: NonNullable<CustomShoppingRequest['statusHistory']>
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };

    try {
      const { error } = await supabase
        .from('custom_shopping_requests')
        .update({
          status,
          status_history: statusHistory,
          has_unread_edit: false,
        })
        .eq('id', requestId);

      if (error) {
        console.error('Error updating custom request stage in Supabase:', error);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Exception updating custom request stage:', err);
      return { ok: false, error: err?.message };
    }
  },

  // 10c. Customer Live Edit of Custom Shopping List (Owner-verified RPC, alerts shopper live with full diff)
  async editCustomRequest(params: {
    requestId: string;
    phone: string;
    email: string;
    items: CustomShoppingRequest['items'];
    additionalInstructions?: string;
    deliveryAddress?: string;
    district?: string;
    changeSummary?: string;
  }): Promise<{ ok: boolean; request?: CustomShoppingRequest; error?: string }> {
    if (!this.isConnected() || !supabase) {
      return { ok: false, error: 'Database is not connected.' };
    }

    try {
      const baseArgs = {
        p_request_id: params.requestId,
        p_phone: params.phone.trim(),
        p_email: params.email.trim().toLowerCase(),
        p_items: params.items,
        p_additional_instructions: params.additionalInstructions ?? null,
        p_delivery_address: params.deliveryAddress?.trim() || null,
        p_district: params.district || null,
      };

      // Try upgraded 8-param RPC with detailed change summary first; fall back cleanly to 7-param RPC if migration 002 not run yet
      let { data, error } = await supabase.rpc('customer_edit_custom_request', {
        ...baseArgs,
        p_change_summary: params.changeSummary ? params.changeSummary.slice(0, 4000) : null,
      });

      if (error && (error.code === 'PGRST202' || /p_change_summary|could not find the function/i.test(error.message || ''))) {
        const fallback = await supabase.rpc('customer_edit_custom_request', baseArgs);
        data = fallback.data;
        error = fallback.error;
      }

      if (error || !data) {
        const masked = reportAndMaskError(
          'custom_list.customer_edit',
          error || 'Empty response from customer_edit_custom_request RPC',
          'We could not save your list changes right now. Please try again shortly.'
        );
        return { ok: false, error: masked.userMessage };
      }

      return { ok: true, request: mapDbRequestToAppRequest(data) };
    } catch (err: any) {
      const masked = reportAndMaskError(
        'custom_list.customer_edit.exception',
        err,
        'We could not save your list changes right now. Please try again shortly.'
      );
      return { ok: false, error: masked.userMessage };
    }
  },

  // 10d. Staff Acknowledge Customer Edit Alert (clears has_unread_edit badge)
  async acknowledgeCustomRequestEdit(requestId: string): Promise<{ ok: boolean }> {
    if (!this.isConnected() || !supabase) return { ok: false };
    try {
      const { error } = await supabase
        .from('custom_shopping_requests')
        .update({ has_unread_edit: false })
        .eq('id', requestId);
      return { ok: !error };
    } catch {
      return { ok: false };
    }
  },

  // 11. Save Itemized Quotation (Admin Staff)
  async saveQuotation(
    requestId: string,
    quotation: CustomQuotation,
    statusHistory?: CustomShoppingRequest['statusHistory']
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false };

    try {
      const { error: quotErr } = await supabase.from('custom_quotations').upsert(
        {
          id: quotation.id,
          quotation_number: quotation.quotationNumber,
          request_id: requestId,
          customer_name: quotation.customer.name,
          phone: quotation.customer.phone,
          email: quotation.customer.email,
          delivery_address: quotation.customer.deliveryAddress,
          district: quotation.customer.district,
          items_subtotal: quotation.itemsSubtotal,
          delivery_fee: quotation.deliveryFee,
          total_payable: quotation.totalPayable,
          status: quotation.status,
          expires_at: quotation.expiresAt,
          staff_notes: quotation.staffNotes || null,
          items: quotation.items,
        },
        { onConflict: 'id' }
      );

      if (quotErr) {
        console.error('Error saving quotation in Supabase:', quotErr);
        return { ok: false, error: quotErr.message };
      }

      const updatePayload: Record<string, any> = { status: 'quotation_ready', has_unread_edit: false };
      if (statusHistory) {
        updatePayload.status_history = statusHistory;
      }

      const { error: reqErr } = await supabase
        .from('custom_shopping_requests')
        .update(updatePayload)
        .eq('id', requestId);

      if (reqErr) {
        console.error('Error updating request status after quotation:', reqErr);
      }

      return { ok: true };
    } catch (err: any) {
      console.error('Exception in saveQuotation:', err);
      return { ok: false, error: err?.message };
    }
  },

  // 12. Update Quotation Status (Approved / Declined by Customer — owner-verified)
  async updateQuotationDecision(
    requestId: string,
    quotationId: string,
    requestStatus: 'approved' | 'declined',
    quotationStatus: 'approved_and_paid' | 'declined',
    linkedOrderNumber?: string,
    ownerPhone?: string,
    ownerEmail?: string
  ): Promise<boolean> {
    if (!this.isConnected() || !supabase) return false;

    try {
      const { data: rpcOk, error: rpcErr } = await supabase.rpc('customer_decide_quotation', {
        p_request_id: requestId,
        p_quotation_id: quotationId,
        p_decision: requestStatus,
        p_linked_order_number: linkedOrderNumber || null,
        p_phone: ownerPhone?.trim() || null,
        p_email: ownerEmail?.trim().toLowerCase() || null,
      });

      if (!rpcErr && rpcOk) return true;

      // Fallback direct update (only succeeds when executed by authenticated staff session via RLS)
      const { error: qErr } = await supabase
        .from('custom_quotations')
        .update({ status: quotationStatus })
        .eq('id', quotationId);

      if (qErr) return false;

      await supabase
        .from('custom_shopping_requests')
        .update({
          status: requestStatus,
          ...(linkedOrderNumber ? { linked_order_number: linkedOrderNumber } : {}),
        })
        .eq('id', requestId);

      return true;
    } catch (err) {
      console.error('Error updating quotation decision:', err);
      return false;
    }
  },

  // 13. Secure Customer Storefront Live Tracking (Orders by exact ID or Order Number, capped at 25)
  async getTrackedOrders(identifiers: string[], phones: string[] = []): Promise<Order[] | null> {
    if (!this.isConnected() || !supabase || identifiers.length === 0) return null;

    try {
      // Migration 007: personal details come back only with the owner's phone.
      const { data, error } = await supabase.rpc('get_tracked_orders', {
        p_identifiers: identifiers.slice(0, 25),
        p_phones: phones.slice(0, 5),
      });

      if (error || !Array.isArray(data)) {
        return null;
      }
      return data.map((row: any) => ({ ...mapDbOrderToAppOrder(row), isLimited: row?.limited === true }));
    } catch {
      return null;
    }
  },

  // 14. Secure Customer Storefront Live Tracking (Custom Lists & Quotations, capped at 25)
  async getTrackedCustomRequests(identifiers: string[], phones: string[] = []): Promise<CustomShoppingRequest[] | null> {
    if (!this.isConnected() || !supabase || identifiers.length === 0) return null;

    try {
      // Migration 007: personal details come back only with the owner's phone.
      const { data, error } = await supabase.rpc('get_tracked_custom_requests', {
        p_identifiers: identifiers.slice(0, 25),
        p_phones: phones.slice(0, 5),
      });

      if (error || !Array.isArray(data)) {
        return null;
      }
      return data.map((row: any) => ({ ...mapDbRequestToAppRequest(row), isLimited: row?.limited === true }));
    } catch {
      return null;
    }
  },

  // 15. Scoped Supabase Realtime Subscription (Admin Operations Desk ONLY — zero storefront WebSocket egress)
  subscribeToLiveChanges(
    onScopesChanged: (scopes: Set<'catalog' | 'orders' | 'requests' | 'crm'>) => void
  ): () => void {
    if (!this.isConnected() || !supabase) return () => {};

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const pendingScopes = new Set<'catalog' | 'orders' | 'requests' | 'crm'>();

    const trigger = (scope: 'catalog' | 'orders' | 'requests' | 'crm') => {
      pendingScopes.add(scope);
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const snapshot = new Set(pendingScopes);
        pendingScopes.clear();
        if (snapshot.size > 0) {
          onScopesChanged(snapshot);
        }
      }, 1200);
    };

    const channel = supabase
      .channel('foodbasket-admin-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => trigger('orders'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_sourcing_records' }, () => trigger('orders'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_shopping_requests' }, () => trigger('requests'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_quotations' }, () => trigger('requests'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contact_messages' }, () => trigger('crm'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'newsletter_subscribers' }, () => trigger('crm'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => trigger('catalog'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_variants' }, () => trigger('catalog'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => trigger('catalog'))
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase?.removeChannel(channel);
    };
  },

  // 15b. Privacy-Safe Admin -> Storefront Live Broadcast (NO PII, instant push without page refresh!)
  async broadcastStorefrontUpdate(event: StorefrontBroadcastEvent): Promise<void> {
    if (!this.isConnected() || !supabase) return;
    try {
      const channel = getOrCreateStorefrontBroadcastSender();
      if (!channel) return;
      await ensureChannelSubscribed(channel);
      await channel.send({
        type: 'broadcast',
        event: 'live_update',
        payload: {
          ...event,
          timestamp: event.timestamp || new Date().toISOString(),
        },
      });
    } catch {
      // Non-blocking: storefront also syncs via postgres_changes & focus fallback
    }
  },

  // 15c. Lightweight Storefront Live Subscription (0 idle HTTP egress; wakes up ONLY on real Admin edits!)
  subscribeToStorefrontLiveUpdates(handlers: {
    onBroadcast: (event: StorefrontBroadcastEvent) => void;
    onCatalogDbChange: () => void;
  }): () => void {
    if (!this.isConnected() || !supabase) return () => {};

    let catalogDebounce: ReturnType<typeof setTimeout> | null = null;
    const triggerCatalogRefresh = () => {
      if (catalogDebounce) clearTimeout(catalogDebounce);
      catalogDebounce = setTimeout(() => {
        handlers.onCatalogDbChange();
      }, 800);
    };

    const channel = supabase
      .channel('foodbasket-storefront-live', {
        config: { broadcast: { self: false, ack: false } },
      })
      .on('broadcast', { event: 'live_update' }, (msg) => {
        const payload = msg?.payload as StorefrontBroadcastEvent | undefined;
        if (payload && payload.kind) {
          handlers.onBroadcast(payload);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, triggerCatalogRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_variants' }, triggerCatalogRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, triggerCatalogRefresh)
      .subscribe();

    return () => {
      if (catalogDebounce) clearTimeout(catalogDebounce);
      supabase?.removeChannel(channel);
    };
  },

  // 16. Record / Update Customer CRM Profile automatically (Zero-Signup)
  async recordCustomerActivity(params: {
    name: string;
    phone: string;
    email: string;
    district?: string;
    address?: string;
    landmark?: string;
    deliveryInstructions?: string;
    orderAmount?: number;
    isOrder?: boolean;
    isCustomList?: boolean;
    marketingOptIn?: boolean;
    source?: 'checkout' | 'custom_list' | 'contact' | 'newsletter';
  }): Promise<boolean> {
    if (!this.isConnected() || !supabase || !params.phone) return false;

    try {
      const { data, error } = await supabase.rpc('upsert_customer_from_activity', {
        p_name: params.name,
        p_phone: params.phone,
        p_email: params.email,
        p_district: params.district || '',
        p_address: params.address || '',
        p_landmark: params.landmark || null,
        p_delivery_instructions: params.deliveryInstructions || null,
        p_order_amount: params.orderAmount || 0,
        p_is_order: Boolean(params.isOrder),
        p_is_custom_list: Boolean(params.isCustomList),
        p_marketing_opt_in: params.marketingOptIn ?? true,
        p_source: params.source || 'checkout',
      });

      if (error) {
        console.warn('Could not upsert customer CRM record:', error.message);
        return false;
      }
      return Boolean(data);
    } catch {
      return false;
    }
  },

  // 17. Restore Customer Profile, Orders & Custom Lists after Cache Clear / Device Switch (Phone + Email)
  async restoreCustomerHistory(
    phone: string,
    email: string
  ): Promise<{
    found: boolean;
    profile: CustomerProfile | null;
    orders: Order[];
    customRequests: CustomShoppingRequest[];
    error?: string;
  }> {
    if (!this.isConnected() || !supabase) {
      return { found: false, profile: null, orders: [], customRequests: [] };
    }

    try {
      const { data, error } = await supabase.rpc('restore_customer_history', {
        p_phone: phone.trim(),
        p_email: email.trim().toLowerCase(),
      });

      if (error) {
        const masked = reportAndMaskError(
          'customer.restore_history',
          error,
          'We could not look up your records right now. Please try again shortly.'
        );
        return {
          found: false,
          profile: null,
          orders: [],
          customRequests: [],
          error: masked.userMessage,
        };
      }

      if (!data) {
        return { found: false, profile: null, orders: [], customRequests: [] };
      }

      const rawOrders = Array.isArray(data.orders) ? data.orders : [];
      const rawRequests = Array.isArray(data.custom_requests) ? data.custom_requests : [];

      return {
        found: Boolean(data.found),
        profile: data.profile || null,
        orders: rawOrders.map(mapDbOrderToAppOrder),
        customRequests: rawRequests.map(mapDbRequestToAppRequest),
      };
    } catch (err: any) {
      const masked = reportAndMaskError(
        'customer.restore_history.exception',
        err,
        'We could not look up your records right now. Please try again shortly.'
      );
      return {
        found: false,
        profile: null,
        orders: [],
        customRequests: [],
        error: masked.userMessage,
      };
    }
  },

  // 18. Fetch All Customers for Admin CRM (Staff-Only RLS)
  async getCustomers(): Promise<CustomerRecord[] | null> {
    if (!this.isConnected() || !supabase) return null;

    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .order('last_activity_at', { ascending: false });

      if (error) return null;

      return (data || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        normalizedPhone: c.normalized_phone,
        email: c.email,
        district: c.district || '',
        address: c.address || '',
        landmark: c.landmark || undefined,
        deliveryInstructions: c.delivery_instructions || undefined,
        totalOrders: Number(c.total_orders || 0),
        totalSpent: Number(c.total_spent || 0),
        customListsCount: Number(c.custom_lists_count || 0),
        marketingOptIn: Boolean(c.marketing_opt_in),
        source: c.source || 'checkout',
        firstSeenAt: c.first_seen_at,
        lastActivityAt: c.last_activity_at,
      }));
    } catch {
      return null;
    }
  },

  // 19. Save & Fetch Newsletter / Market Price Alert Subscribers
  async saveNewsletterSubscriber(email: string, phone?: string): Promise<boolean> {
    if (!this.isConnected() || !supabase) return false;
    try {
      const { error } = await supabase
        .from('newsletter_subscribers')
        .insert({ email: email.trim().toLowerCase(), phone: phone || null });
      // Treat duplicate email gracefully as success
      return !error || error.code === '23505';
    } catch {
      return false;
    }
  },

  async getNewsletterSubscribers(): Promise<NewsletterSubscriber[] | null> {
    if (!this.isConnected() || !supabase) return null;
    try {
      const { data, error } = await supabase
        .from('newsletter_subscribers')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return null;
      return (data || []).map((s: any) => ({
        id: s.id,
        email: s.email,
        phone: s.phone || undefined,
        createdAt: s.created_at,
      }));
    } catch {
      return null;
    }
  },

  // 20. Save & Fetch Contact Inquiries
  async saveContactMessage(msg: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }): Promise<boolean> {
    if (!this.isConnected() || !supabase) return false;
    try {
      const { error } = await supabase.from('contact_messages').insert({
        name: msg.name.trim(),
        email: msg.email.trim().toLowerCase(),
        phone: msg.phone?.trim() || null,
        subject: msg.subject,
        message: msg.message.trim(),
      });
      return !error;
    } catch {
      return false;
    }
  },

  async getContactMessages(): Promise<ContactInquiry[] | null> {
    if (!this.isConnected() || !supabase) return null;
    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return null;
      return (data || []).map((m: any) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        phone: m.phone || undefined,
        subject: m.subject,
        message: m.message,
        createdAt: m.created_at,
      }));
    } catch {
      return null;
    }
  },

  // 21. Fetch Private System Error Logs (Lead Admin Only via RLS)
  async getErrorLogs(): Promise<SystemErrorLog[] | null> {
    if (!this.isConnected() || !supabase) return null;
    try {
      const { data, error } = await supabase
        .from('error_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150);
      if (error) return null;
      return (data || []).map((row: any) => {
        const details = row.details && typeof row.details === 'object' ? row.details : {};
        const context = row.context || 'unknown';
        const rawMessage = row.raw_message || '';
        const rawSev = details.severity;
        const severity =
          rawSev === 'critical' || rawSev === 'error' || rawSev === 'warning'
            ? rawSev
            : inferErrorSeverity(context, rawMessage);
        const status = row.status === 'resolved' ? 'resolved' : 'open';

        return {
          errorId: row.error_id,
          context,
          rawMessage,
          details,
          createdAt: row.created_at,
          severity,
          status,
          resolvedAt: row.resolved_at || undefined,
          resolutionNote: row.resolution_note || undefined,
          source: 'supabase' as const,
        };
      });
    } catch {
      return null;
    }
  },

  async updateErrorLogStatus(
    errorId: string,
    status: 'open' | 'resolved',
    resolutionNote?: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false, error: 'Database offline' };
    try {
      const { error } = await supabase
        .from('error_logs')
        .update({
          status,
          resolved_at: status === 'resolved' ? new Date().toISOString() : null,
          resolution_note: resolutionNote?.trim() || null,
        })
        .eq('error_id', errorId);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not update error status' };
    }
  },

  async deleteErrorLog(errorId: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false, error: 'Database offline' };
    try {
      const { error } = await supabase.from('error_logs').delete().eq('error_id', errorId);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not delete error log' };
    }
  },

  async clearErrorLogs(mode: 'resolved' | 'all'): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConnected() || !supabase) return { ok: false, error: 'Database offline' };
    try {
      const query = supabase.from('error_logs').delete();
      const { error } =
        mode === 'resolved' ? await query.eq('status', 'resolved') : await query.neq('error_id', '');
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not clear error logs' };
    }
  },
  // 22. Lead-Admin Safe Storage Hygiene RPC (clears 30+ day old completed list photo blobs, old rate limits & resolved error logs)
  async runStorageHygiene(retentionDays: number = 30): Promise<{
    ok: boolean;
    clearedPhotos?: number;
    prunedRateLimits?: number;
    prunedErrors?: number;
    error?: string;
  }> {
    if (!this.isConnected() || !supabase) {
      return { ok: false, error: 'Database is not connected.' };
    }
    try {
      const { data, error } = await supabase.rpc('run_storage_hygiene', {
        p_photo_retention_days: Math.max(7, Math.floor(retentionDays)),
      });
      if (error || !data) {
        return {
          ok: false,
          error:
            error?.code === 'PGRST202'
              ? 'Run supabase/migrations/003_storage_hygiene.sql in Supabase SQL Editor first to enable 1-click storage optimization.'
              : error?.message || 'Unable to run storage optimization.',
        };
      }
      return {
        ok: true,
        clearedPhotos: Number(data.cleared_old_list_photos || 0),
        prunedRateLimits: Number(data.pruned_rate_limits || 0),
        prunedErrors: Number(data.pruned_resolved_errors || 0),
      };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Storage optimization failed.' };
    }
  },
};

// Convenience named exports
export const getCategories = () => supabaseService.getCategories();
export const upsertCategoryInDb = (category: Category) => supabaseService.upsertCategory(category);
export const deleteCategoryInDb = (categoryId: string) => supabaseService.deleteCategory(categoryId);
export const getProducts = (withCosts?: boolean) => supabaseService.getProducts(withCosts);
export const upsertProductInDb = (product: Product) => supabaseService.upsertProduct(product);
export const deleteProductInDb = (productId: string) => supabaseService.deleteProduct(productId);
export const uploadCatalogImage = (
  file: File,
  folder?: 'products' | 'categories' | 'custom-lists'
) => supabaseService.uploadCatalogImage(file, folder);
export const deleteCatalogStorageImageInDb = (publicUrl?: string | null) =>
  supabaseService.deleteCatalogStorageImage(publicUrl);
export const getOrdersFromDb = (limit?: number) => supabaseService.getOrders(limit);
export const createVerifiedOrderInDb = (
  params: Parameters<typeof supabaseService.createVerifiedOrder>[0]
) => supabaseService.createVerifiedOrder(params);
export const approveQuotationAndCreateOrderInDb = (
  quotationId: string,
  paymentMethod: Order['paymentMethod'],
  ownerPhone?: string,
  ownerEmail?: string
) =>
  supabaseService.approveQuotationAndCreateOrder(
    quotationId,
    paymentMethod,
    ownerPhone,
    ownerEmail
  );
export const verifyDeliveryPinAndCompleteInDb = (
  orderId: string,
  pin?: string,
  overrideReason?: string
) => supabaseService.verifyDeliveryPinAndComplete(orderId, pin, overrideReason);
export const updateOrderStatusInDb = (
  orderId: string,
  status: OrderStatus,
  statusHistory: Order['statusHistory']
) => supabaseService.updateOrderStatus(orderId, status, statusHistory);
export const updateOrderRefundInDb = (
  orderId: string,
  paymentStatus: Order['paymentStatus'],
  orderStatus: OrderStatus,
  statusHistory: Order['statusHistory'],
  updatedSourcing?: OrderSourcingRecord
) => supabaseService.updateOrderRefund(orderId, paymentStatus, orderStatus, statusHistory, updatedSourcing);
export const assignRiderInDb = (
  orderId: string,
  rider: NonNullable<Order['assignedRider']>,
  orderStatus: OrderStatus,
  statusHistory: Order['statusHistory']
) => supabaseService.assignRider(orderId, rider, orderStatus, statusHistory);
export const upsertOrderSourcingInDb = (orderId: string, sourcing: OrderSourcingRecord) =>
  supabaseService.upsertOrderSourcing(orderId, sourcing);
export const getCustomRequestsFromDb = (limit?: number) => supabaseService.getCustomRequests(limit);
export const saveCustomRequest = (request: CustomShoppingRequest) =>
  supabaseService.saveCustomRequest(request);
export const updateCustomRequestStageInDb = (
  requestId: string,
  status: CustomListStatus,
  statusHistory: NonNullable<CustomShoppingRequest['statusHistory']>
) => supabaseService.updateCustomRequestStage(requestId, status, statusHistory);
export const editCustomRequestInDb = (
  params: Parameters<typeof supabaseService.editCustomRequest>[0]
) => supabaseService.editCustomRequest(params);
export const acknowledgeCustomRequestEditInDb = (requestId: string) =>
  supabaseService.acknowledgeCustomRequestEdit(requestId);
export const saveQuotationInDb = (
  requestId: string,
  quotation: CustomQuotation,
  statusHistory?: CustomShoppingRequest['statusHistory']
) => supabaseService.saveQuotation(requestId, quotation, statusHistory);
export const updateQuotationDecisionInDb = (
  requestId: string,
  quotationId: string,
  requestStatus: 'approved' | 'declined',
  quotationStatus: 'approved_and_paid' | 'declined',
  linkedOrderNumber?: string,
  ownerPhone?: string,
  ownerEmail?: string
) =>
  supabaseService.updateQuotationDecision(
    requestId,
    quotationId,
    requestStatus,
    quotationStatus,
    linkedOrderNumber,
    ownerPhone,
    ownerEmail
  );
export const getTrackedOrdersFromDb = (identifiers: string[], phones: string[] = []) =>
  supabaseService.getTrackedOrders(identifiers, phones);
export const getTrackedCustomRequestsFromDb = (identifiers: string[], phones: string[] = []) =>
  supabaseService.getTrackedCustomRequests(identifiers, phones);
export const subscribeToLiveChanges = (
  onScopesChanged: (scopes: Set<'catalog' | 'orders' | 'requests' | 'crm'>) => void
) => supabaseService.subscribeToLiveChanges(onScopesChanged);
export const broadcastStorefrontUpdate = (event: StorefrontBroadcastEvent) =>
  supabaseService.broadcastStorefrontUpdate(event);
export const subscribeToStorefrontLiveUpdates = (
  handlers: Parameters<typeof supabaseService.subscribeToStorefrontLiveUpdates>[0]
) => supabaseService.subscribeToStorefrontLiveUpdates(handlers);
export const recordCustomerActivityInDb = (params: Parameters<typeof supabaseService.recordCustomerActivity>[0]) =>
  supabaseService.recordCustomerActivity(params);
export const restoreCustomerHistoryFromDb = (phone: string, email: string) =>
  supabaseService.restoreCustomerHistory(phone, email);
export const getCustomersFromDb = () => supabaseService.getCustomers();
export const saveNewsletterSubscriberInDb = (email: string, phone?: string) =>
  supabaseService.saveNewsletterSubscriber(email, phone);
export const getNewsletterSubscribersFromDb = () => supabaseService.getNewsletterSubscribers();
export const saveContactMessageInDb = (msg: Parameters<typeof supabaseService.saveContactMessage>[0]) =>
  supabaseService.saveContactMessage(msg);
export const getContactMessagesFromDb = () => supabaseService.getContactMessages();
export const getErrorLogsFromDb = () => supabaseService.getErrorLogs();
export const updateErrorLogStatusInDb = (
  errorId: string,
  status: 'open' | 'resolved',
  resolutionNote?: string
) => supabaseService.updateErrorLogStatus(errorId, status, resolutionNote);
export const deleteErrorLogInDb = (errorId: string) => supabaseService.deleteErrorLog(errorId);
export const clearErrorLogsInDb = (mode: 'resolved' | 'all') => supabaseService.clearErrorLogs(mode);
export const runStorageHygieneInDb = (retentionDays?: number) =>
  supabaseService.runStorageHygiene(retentionDays);

export interface OperationalNotificationPayload {
  event: 'new_order' | 'new_custom_list' | 'quotation_ready' | 'rider_dispatched';
  referenceNumber: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  district?: string;
  totalNaira?: number;
  itemCount?: number;
  deliveryPin?: string;
  riderName?: string;
  riderPhone?: string;
  riderEta?: string;
  expiresAt?: string;
}

/**
 * Non-blocking trigger for the optional `send-notification` Supabase Edge Function.
 * Silently no-ops if the Edge Function or Resend secret is not deployed yet so checkout never blocks.
 */
export const triggerOperationalNotification = async (
  payload: OperationalNotificationPayload
): Promise<void> => {
  // Only invoke the Supabase Edge Function when explicitly enabled (avoids noisy 404 CORS errors before Edge Function deploy)
  if (
    !supabaseService.isConnected() ||
    !supabase ||
    import.meta.env.VITE_ENABLE_NOTIFICATIONS_FN !== 'true'
  ) {
    return;
  }
  try {
    // Hardened C2: Send ONLY event + referenceNumber; Edge Function looks up authoritative recipient & totals in DB
    await supabase.functions.invoke('send-notification', {
      body: {
        event: payload.event,
        referenceNumber: payload.referenceNumber,
      },
    });
  } catch {
    // Non-blocking: email provider may not be enabled yet
  }
};

const ALLOWED_STAFF_ROLES = ['admin', 'staff', 'shopper', 'dispatcher'] as const;

// Staff Authentication via Supabase Auth + public.profiles.role
export const authenticateStaffWithSupabase = async (
  email: string,
  password: string
): Promise<{ ok: boolean; session?: AdminSession; error?: string }> => {
  if (!supabaseService.isConnected() || !supabase) {
    return { ok: false, error: 'Supabase is not configured' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      const masked = reportAndMaskError(
        'auth.staff_sign_in',
        error || 'No user returned from signInWithPassword',
        'Unable to sign in. Please verify your email and password or contact support.'
      );
      return { ok: false, error: masked.userMessage };
    }

    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('name, role')
      .eq('id', data.user.id)
      .single();

    if (
      profileErr ||
      !profile ||
      !ALLOWED_STAFF_ROLES.includes(profile.role as (typeof ALLOWED_STAFF_ROLES)[number])
    ) {
      await supabase.auth.signOut();
      const masked = reportAndMaskError(
        'auth.staff_role_check',
        profileErr || `Unauthorized role: ${profile?.role || 'none'}`,
        'Access denied. Please contact the administrator if you believe this is an error.'
      );
      return { ok: false, error: masked.userMessage };
    }

    return {
      ok: true,
      session: {
        email: data.user.email || email,
        name: profile.name || 'Food Basket Staff',
        role: profile.role as AdminSession['role'],
        authMode: 'supabase',
      },
    };
  } catch (err) {
    const masked = reportAndMaskError(
      'auth.staff_sign_in.exception',
      err,
      'Unable to verify credentials right now. Please try again.'
    );
    return { ok: false, error: masked.userMessage };
  }
};

export const getActiveSupabaseStaffSession = async (): Promise<AdminSession | null> => {
  if (!supabaseService.isConnected() || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('name, role')
      .eq('id', user.id)
      .single();

    if (
      !profile ||
      !ALLOWED_STAFF_ROLES.includes(profile.role as (typeof ALLOWED_STAFF_ROLES)[number])
    ) {
      return null;
    }

    return {
      email: user.email || '',
      name: profile.name || 'Food Basket Staff',
      role: profile.role as AdminSession['role'],
      authMode: 'supabase',
    };
  } catch {
    return null;
  }
};

export const signOutSupabaseStaff = async (): Promise<void> => {
  if (!supabaseService.isConnected() || !supabase) return;
  try {
    await supabase.auth.signOut();
  } catch (err) {
    console.error('Supabase sign-out error:', err);
  }
};
