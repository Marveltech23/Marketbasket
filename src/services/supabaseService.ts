import { supabase, isSupabaseConfigured } from '../lib/supabase';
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
} from '../types';
import { INITIAL_PRODUCTS, CATEGORIES } from '../data/mockData';

export interface AdminSession {
  email: string;
  name: string;
  role: 'admin' | 'staff';
  authMode: 'supabase' | 'local';
}

export const isSupabaseLive = (): boolean => Boolean(isSupabaseConfigured && supabase !== null);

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
    isCustomListOrder: Boolean(row.is_custom_list_order),
    quotationId: row.quotation_id || undefined,
    sourcing: sourcingRow
      ? {
          marketLocation: sourcingRow.market_location || 'Utako Market',
          shopperName: sourcingRow.shopper_name || 'Assigned Shopper Pool',
          actualMarketTotalCost: Number(sourcingRow.actual_market_total_cost || 0),
          packagingCost: Number(sourcingRow.packaging_cost || 500),
          riderDeliveryFeePaid: Number(sourcingRow.rider_delivery_fee_paid || 0),
          customerDeliveryFeeCollected: Number(sourcingRow.customer_delivery_fee_collected || deliveryFee),
          productRevenue: Number(sourcingRow.product_revenue || subtotal),
          netContribution: Number(sourcingRow.net_contribution || 0),
          internalStaffNotes: sourcingRow.internal_staff_notes || undefined,
        }
      : {
          marketLocation: 'Utako Market & Wuse Market',
          shopperName: 'Assigned Shopper Pool',
          actualMarketTotalCost: Math.round(subtotal * 0.78),
          packagingCost: 500,
          riderDeliveryFeePaid: Math.max(1000, deliveryFee - 200),
          customerDeliveryFeeCollected: deliveryFee,
          productRevenue: subtotal,
          netContribution: Math.round(subtotal * 0.22 - 500),
        },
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
          deliveryFee: Number(latestQuote.delivery_fee || 0),
          totalPayable: Number(latestQuote.total_payable || 0),
          status: latestQuote.status,
          staffNotes: latestQuote.staff_notes || undefined,
        }
      : undefined,
  };
};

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
  async getProducts(): Promise<Product[]> {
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
            marketPurchaseEstCost: Number(v.market_purchase_est_cost || 0),
            inStock: Boolean(v.in_stock),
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
            image: product.image,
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
        console.error('Error upserting product in Supabase:', prodErr);
        return { ok: false, error: prodErr.message };
      }

      if (!savedProd || savedProd.length === 0) {
        return {
          ok: false,
          error: 'Supabase RLS blocked saving this product (0 rows updated). Run schema.sql in Supabase SQL Editor and confirm your profile has role = admin.',
        };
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

        const variantPayload = product.variants.map((v) => ({
          id: v.id,
          product_id: product.id,
          name: v.name,
          unit: v.unit,
          unit_amount: v.unitAmount,
          price: v.price,
          market_purchase_est_cost: v.marketPurchaseEstCost ?? null,
          in_stock: Boolean(v.inStock),
        }));

        const { data: savedVars, error: varErr } = await supabase
          .from('product_variants')
          .upsert(variantPayload, { onConflict: 'id' })
          .select('id');

        if (varErr) {
          console.error('Error upserting product variants in Supabase:', varErr);
          return { ok: false, error: varErr.message };
        }
        if (!savedVars || savedVars.length === 0) {
          return {
            ok: false,
            error: 'Supabase RLS blocked saving product prices/variants. Please re-run schema.sql in Supabase SQL Editor.',
          };
        }
      }

      return { ok: true };
    } catch (err: any) {
      console.error('Exception in upsertProduct:', err);
      return { ok: false, error: err?.message || 'Unknown error' };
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
      if (error) return { ok: false, error: error.message };
      if (!data || data.length === 0) {
        return {
          ok: false,
          error: 'Supabase RLS blocked deleting this product. Confirm your admin role and policies in schema.sql.',
        };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message };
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

      const { data, error } = await supabase
        .from('categories')
        .upsert(
          {
            id: category.id,
            name: category.name,
            slug: category.slug,
            description: category.description || '',
            image: category.image || '',
            item_count: category.itemCount || 0,
          },
          { onConflict: 'id' }
        )
        .select('id');

      if (error) {
        console.error('Error upserting category in Supabase:', error);
        return { ok: false, error: error.message };
      }
      if (!data || data.length === 0) {
        return {
          ok: false,
          error: 'Supabase RLS blocked saving this category (0 rows updated). Please run schema.sql in Supabase SQL Editor.',
        };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message };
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
      if (error) return { ok: false, error: error.message };
      if (!data || data.length === 0) {
        return {
          ok: false,
          error: 'Supabase RLS blocked deleting this category. Confirm your admin role and policies in schema.sql.',
        };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message };
    }
  },

  // 3e. Compress & Upload Image (uses Supabase Storage if configured, otherwise fast 720px compressed JPEG Data URL)
  async uploadCatalogImage(
    file: File,
    folder: 'products' | 'categories' = 'products'
  ): Promise<{ ok: boolean; url?: string; error?: string }> {
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read selected image file.'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Selected file is not a valid image.'));
          img.onload = () => {
            const maxDim = 720;
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              if (width >= height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(String(reader.result));
              return;
            }
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.75));
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });

      // Optionally try Supabase Storage bucket 'catalog-images' if present
      if (this.isConnected() && supabase) {
        try {
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
          const { error: uploadErr } = await supabase.storage
            .from('catalog-images')
            .upload(path, blob, { contentType: 'image/jpeg', upsert: true });

          if (!uploadErr) {
            const { data: pub } = supabase.storage.from('catalog-images').getPublicUrl(path);
            if (pub?.publicUrl) {
              return { ok: true, url: pub.publicUrl };
            }
          }
        } catch {
          // Storage bucket not configured — seamlessly fall back to compressed Data URL
        }
      }

      return { ok: true, url: dataUrl };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Image upload failed' };
    }
  },

  // 4. Fetch Orders (returns all orders when authenticated as staff via RLS)
  async getOrders(): Promise<Order[] | null> {
    if (!this.isConnected() || !supabase) return null;

    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*), order_sourcing_records(*)')
        .order('created_at', { ascending: false });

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

  // 5. Save Order + Order Items to Supabase
  async saveOrder(order: Order): Promise<boolean> {
    if (!this.isConnected() || !supabase) {
      return false;
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const customerId = sessionData.session?.user?.id || null;

      const { error: orderErr } = await supabase.from('orders').insert({
        id: order.id,
        order_number: order.orderNumber,
        customer_id: customerId,
        customer_name: order.customer.name,
        customer_phone: order.customer.phone,
        customer_email: order.customer.email,
        delivery_address: order.customer.address,
        district: order.customer.district,
        landmark: order.customer.landmark || null,
        delivery_instructions: order.customer.deliveryInstructions || null,
        subtotal: order.subtotal,
        delivery_fee: order.deliveryFee,
        total: order.total,
        payment_status: order.paymentStatus,
        payment_method: order.paymentMethod,
        order_status: order.orderStatus,
        status_history: order.statusHistory,
        assigned_rider: order.assignedRider || null,
        is_custom_list_order: Boolean(order.isCustomListOrder),
        quotation_id: order.quotationId || null,
      });

      if (orderErr) {
        console.error('Error inserting order in Supabase:', orderErr);
        return false;
      }

      if (order.items && order.items.length > 0) {
        const itemsPayload = order.items.map((it) => ({
          id: it.id,
          order_id: order.id,
          product_id: it.productId || null,
          product_name: it.productName,
          variant_name: it.variantName,
          unit: it.unit,
          unit_price: it.unitPrice,
          quantity: it.quantity,
          subtotal: it.subtotal,
          instructions: it.instructions || null,
          actual_market_cost: it.actualMarketCost ?? null,
          sourcing_notes: it.sourcingNotes || null,
          substitution_status: it.substitutionStatus || 'original',
        }));

        const { error: itemsErr } = await supabase.from('order_items').insert(itemsPayload);
        if (itemsErr) {
          console.error('Error inserting order items in Supabase:', itemsErr);
        }
      }

      return true;
    } catch (err) {
      console.error('Error saving order to Supabase:', err);
      return false;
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
      const { error } = await supabase.from('order_sourcing_records').upsert(
        {
          order_id: orderId,
          market_location: sourcing.marketLocation,
          shopper_name: sourcing.shopperName,
          actual_market_total_cost: sourcing.actualMarketTotalCost,
          packaging_cost: sourcing.packagingCost,
          rider_delivery_fee_paid: sourcing.riderDeliveryFeePaid,
          customer_delivery_fee_collected: sourcing.customerDeliveryFeeCollected,
          product_revenue: sourcing.productRevenue,
          net_contribution: sourcing.netContribution,
          internal_staff_notes: sourcing.internalStaffNotes || null,
        },
        { onConflict: 'order_id' }
      );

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

  // 9. Fetch Custom Shopping Requests + Quotations
  async getCustomRequests(): Promise<CustomShoppingRequest[] | null> {
    if (!this.isConnected() || !supabase) return null;

    try {
      const { data, error } = await supabase
        .from('custom_shopping_requests')
        .select('*, custom_quotations(*)')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Could not fetch live custom requests:', error.message);
        return null;
      }

      return (data || []).map(mapDbRequestToAppRequest);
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

      const { error } = await supabase.from('custom_shopping_requests').insert({
        id: request.id,
        request_number: request.requestNumber,
        customer_id: customerId,
        customer_name: request.customerName,
        phone: request.phone,
        email: request.email,
        delivery_address: request.deliveryAddress,
        district: request.district,
        additional_instructions: request.additionalInstructions || null,
        attached_photo_url: request.attachedPhotoUrl || null,
        status: request.status,
        status_history: request.statusHistory || [],
        linked_order_number: request.linkedOrderNumber || null,
        items: request.items,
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

      const updatePayload: Record<string, any> = { status: 'quotation_ready' };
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

  // 12. Update Quotation Status (Approved / Declined by Customer)
  async updateQuotationDecision(
    requestId: string,
    quotationId: string,
    requestStatus: 'approved' | 'declined',
    quotationStatus: 'approved_and_paid' | 'declined',
    linkedOrderNumber?: string
  ): Promise<boolean> {
    if (!this.isConnected() || !supabase) return false;

    try {
      const { data: rpcOk, error: rpcErr } = await supabase.rpc('customer_decide_quotation', {
        p_request_id: requestId,
        p_quotation_id: quotationId,
        p_decision: requestStatus,
        p_linked_order_number: linkedOrderNumber || null,
      });

      if (!rpcErr && rpcOk) return true;

      // Fallback direct update (when executed by staff session)
      await supabase
        .from('custom_quotations')
        .update({ status: quotationStatus })
        .eq('id', quotationId);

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

  // 13. Secure Customer Storefront Live Tracking (Orders by exact ID or Order Number)
  async getTrackedOrders(identifiers: string[]): Promise<Order[] | null> {
    if (!this.isConnected() || !supabase || identifiers.length === 0) return null;

    try {
      const { data, error } = await supabase.rpc('get_tracked_orders', {
        p_identifiers: identifiers,
      });

      if (error || !Array.isArray(data)) {
        return null;
      }
      return data.map(mapDbOrderToAppOrder);
    } catch {
      return null;
    }
  },

  // 14. Secure Customer Storefront Live Tracking (Custom Lists & Quotations)
  async getTrackedCustomRequests(identifiers: string[]): Promise<CustomShoppingRequest[] | null> {
    if (!this.isConnected() || !supabase || identifiers.length === 0) return null;

    try {
      const { data, error } = await supabase.rpc('get_tracked_custom_requests', {
        p_identifiers: identifiers,
      });

      if (error || !Array.isArray(data)) {
        return null;
      }
      return data.map(mapDbRequestToAppRequest);
    } catch {
      return null;
    }
  },

  // 15. Subscribe to Supabase Realtime Postgres Changes (Automatic Live Sync)
  subscribeToLiveChanges(onChange: () => void): () => void {
    if (!this.isConnected() || !supabase) return () => {};

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const trigger = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onChange();
      }, 300);
    };

    const channel = supabase
      .channel('marketbasket-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_variants' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_sourcing_records' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_shopping_requests' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_quotations' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'newsletter_subscribers' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contact_messages' }, trigger)
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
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
        console.error('Supabase restore_customer_history RPC error:', error);
        return {
          found: false,
          profile: null,
          orders: [],
          customRequests: [],
          error: error.message,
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
      console.error('Exception in restoreCustomerHistory:', err);
      return {
        found: false,
        profile: null,
        orders: [],
        customRequests: [],
        error: err?.message,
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
};

// Convenience named exports
export const getCategories = () => supabaseService.getCategories();
export const upsertCategoryInDb = (category: Category) => supabaseService.upsertCategory(category);
export const deleteCategoryInDb = (categoryId: string) => supabaseService.deleteCategory(categoryId);
export const getProducts = () => supabaseService.getProducts();
export const upsertProductInDb = (product: Product) => supabaseService.upsertProduct(product);
export const deleteProductInDb = (productId: string) => supabaseService.deleteProduct(productId);
export const uploadCatalogImage = (file: File, folder?: 'products' | 'categories') =>
  supabaseService.uploadCatalogImage(file, folder);
export const getOrdersFromDb = () => supabaseService.getOrders();
export const saveOrder = (order: Order) => supabaseService.saveOrder(order);
export const updateOrderStatusInDb = (
  orderId: string,
  status: OrderStatus,
  statusHistory: Order['statusHistory']
) => supabaseService.updateOrderStatus(orderId, status, statusHistory);
export const assignRiderInDb = (
  orderId: string,
  rider: NonNullable<Order['assignedRider']>,
  orderStatus: OrderStatus,
  statusHistory: Order['statusHistory']
) => supabaseService.assignRider(orderId, rider, orderStatus, statusHistory);
export const upsertOrderSourcingInDb = (orderId: string, sourcing: OrderSourcingRecord) =>
  supabaseService.upsertOrderSourcing(orderId, sourcing);
export const getCustomRequestsFromDb = () => supabaseService.getCustomRequests();
export const saveCustomRequest = (request: CustomShoppingRequest) =>
  supabaseService.saveCustomRequest(request);
export const updateCustomRequestStageInDb = (
  requestId: string,
  status: CustomListStatus,
  statusHistory: NonNullable<CustomShoppingRequest['statusHistory']>
) => supabaseService.updateCustomRequestStage(requestId, status, statusHistory);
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
  linkedOrderNumber?: string
) =>
  supabaseService.updateQuotationDecision(
    requestId,
    quotationId,
    requestStatus,
    quotationStatus,
    linkedOrderNumber
  );
export const getTrackedOrdersFromDb = (identifiers: string[]) =>
  supabaseService.getTrackedOrders(identifiers);
export const getTrackedCustomRequestsFromDb = (identifiers: string[]) =>
  supabaseService.getTrackedCustomRequests(identifiers);
export const subscribeToLiveChanges = (onChange: () => void) =>
  supabaseService.subscribeToLiveChanges(onChange);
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
      return { ok: false, error: error?.message || 'Invalid email or password.' };
    }

    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('name, role')
      .eq('id', data.user.id)
      .single();

    if (profileErr || !profile || (profile.role !== 'admin' && profile.role !== 'staff')) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'Access denied. This portal is restricted to authorized MarketBasket staff.',
      };
    }

    return {
      ok: true,
      session: {
        email: data.user.email || email,
        name: profile.name || 'MarketBasket Staff',
        role: profile.role as 'admin' | 'staff',
        authMode: 'supabase',
      },
    };
  } catch (err) {
    console.error('Supabase staff sign-in error:', err);
    return { ok: false, error: 'Unable to verify credentials right now. Please try again.' };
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

    if (!profile || (profile.role !== 'admin' && profile.role !== 'staff')) {
      return null;
    }

    return {
      email: user.email || '',
      name: profile.name || 'MarketBasket Staff',
      role: profile.role as 'admin' | 'staff',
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
