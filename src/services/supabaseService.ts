import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Product, Order, CustomShoppingRequest } from '../types';
import { INITIAL_PRODUCTS, INITIAL_ORDERS, INITIAL_CUSTOM_REQUESTS } from '../data/mockData';

export const supabaseService = {
  // Check if live connection is active
  isConnected(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  // 1. Fetch Products
  async getProducts(): Promise<Product[]> {
    if (!this.isConnected() || !supabase) {
      return INITIAL_PRODUCTS;
    }

    try {
      const { data: productsData, error: prodErr } = await supabase
        .from('products')
        .select('*, product_variants(*)');

      if (prodErr || !productsData || productsData.length === 0) {
        console.warn('Falling back to local products:', prodErr?.message);
        return INITIAL_PRODUCTS;
      }

      return productsData.map((p: any) => ({
        id: p.id,
        name: p.name,
        localName: p.local_name,
        category: p.category_id,
        description: p.description,
        storageTips: p.storage_tips,
        sourcingOrigin: p.sourcing_origin,
        image: p.image,
        additionalImages: p.additional_images || [],
        isPopular: p.is_popular,
        isSeasonal: p.is_seasonal,
        inStock: p.in_stock,
        lastPriceUpdated: p.last_price_updated,
        variants: (p.product_variants || []).map((v: any) => ({
          id: v.id,
          name: v.name,
          unit: v.unit,
          unitAmount: v.unit_amount,
          price: Number(v.price),
          marketPurchaseEstCost: Number(v.market_purchase_est_cost || 0),
          inStock: v.in_stock,
        })),
      }));
    } catch (err) {
      console.error('Error in getProducts:', err);
      return INITIAL_PRODUCTS;
    }
  },

  // 2. Save Order to Supabase
  async saveOrder(order: Order): Promise<boolean> {
    if (!this.isConnected() || !supabase) {
      console.info('Saved order locally (Supabase not configured)');
      return false;
    }

    try {
      const { error: orderErr } = await supabase.from('orders').insert({
        id: order.id,
        order_number: order.orderNumber,
        customer_name: order.customer.name,
        customer_phone: order.customer.phone,
        customer_email: order.customer.email,
        delivery_address: order.customer.address,
        district: order.customer.district,
        landmark: order.customer.landmark,
        delivery_instructions: order.customer.deliveryInstructions,
        subtotal: order.subtotal,
        delivery_fee: order.deliveryFee,
        total: order.total,
        payment_status: order.paymentStatus,
        payment_method: order.paymentMethod,
        order_status: order.orderStatus,
        status_history: order.statusHistory,
        assigned_rider: order.assignedRider,
        is_custom_list_order: order.isCustomListOrder || false,
        quotation_id: order.quotationId,
      });

      if (orderErr) {
        console.error('Error inserting order in Supabase:', orderErr);
        return false;
      }

      // Insert Order Items
      const itemsPayload = order.items.map(it => ({
        id: it.id,
        order_id: order.id,
        product_id: it.productId,
        product_name: it.productName,
        variant_name: it.variantName,
        unit: it.unit,
        unit_price: it.unitPrice,
        quantity: it.quantity,
        subtotal: it.subtotal,
        instructions: it.instructions,
        actual_market_cost: it.actualMarketCost,
        sourcing_notes: it.sourcingNotes,
      }));

      await supabase.from('order_items').insert(itemsPayload);
      return true;
    } catch (err) {
      console.error('Error saving order to Supabase:', err);
      return false;
    }
  },

  // 3. Save Custom Shopping Request
  async saveCustomRequest(request: CustomShoppingRequest): Promise<boolean> {
    if (!this.isConnected() || !supabase) {
      return false;
    }

    try {
      const { error } = await supabase.from('custom_shopping_requests').insert({
        id: request.id,
        request_number: request.requestNumber,
        customer_name: request.customerName,
        phone: request.phone,
        email: request.email,
        delivery_address: request.deliveryAddress,
        district: request.district,
        additional_instructions: request.additionalInstructions,
        status: request.status,
        items: request.items,
      });

      return !error;
    } catch (err) {
      console.error('Error saving custom request to Supabase:', err);
      return false;
    }
  }
};

export const getProducts = async (): Promise<Product[]> => {
  return supabaseService.getProducts();
};

export const saveOrder = async (order: Order): Promise<boolean> => {
  return supabaseService.saveOrder(order);
};

export const saveCustomRequest = async (request: CustomShoppingRequest): Promise<boolean> => {
  return supabaseService.saveCustomRequest(request);
};

export const updateOrderStatusInDb = async (orderId: string, status: string, statusHistory: any[]): Promise<boolean> => {
  if (!supabaseService.isConnected() || !supabase) return false;
  try {
    const { error } = await supabase.from('orders').update({
      order_status: status,
      status_history: statusHistory,
      updated_at: new Date().toISOString()
    }).eq('id', orderId);
    return !error;
  } catch (err) {
    console.error('Error updating order status in Supabase:', err);
    return false;
  }
};

export const isSupabaseLive = (): boolean => supabaseService.isConnected();

