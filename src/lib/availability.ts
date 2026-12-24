// What can we get? Each size is available, limited per delivery day, or off.
// The database (migration 010) has the final say; this is for what people see.

import type { AvailabilityMode, CartItem, Product, ProductVariant, ToBuyItem } from '../types';

type SizeState = Pick<ProductVariant, 'inStock' | 'leftForDelivery'>;

export const isSizeSoldOut = (product: Pick<Product, 'inStock'>, size: SizeState): boolean =>
  !product.inStock || !size.inStock || size.leftForDelivery === 0;

export const isProductSoldOut = (product: Product): boolean =>
  !product.inStock || (product.variants.length > 0 && product.variants.every((v) => isSizeSoldOut(product, v)));

/** The size to show first: the first one that can be bought. */
export const firstAvailableSize = (product: Product): ProductVariant | undefined =>
  product.variants.find((v) => !isSizeSoldOut(product, v)) ?? product.variants[0];

/** Why a basket line cannot be bought as it is, or null when it is fine. */
export const basketLineProblem = (item: CartItem, products: Product[]): string | null => {
  const product = products.find((p) => p.id === item.productId);
  const size = product?.variants.find((v) => v.id === item.variantId);
  if (!product || !size) return null; // the server decides
  if (isSizeSoldOut(product, size)) return 'Sold out for this delivery. Please remove it.';
  if (size.leftForDelivery !== undefined && size.leftForDelivery < item.quantity) {
    return `Only ${size.leftForDelivery} left for this delivery.`;
  }
  return null;
};

export const availabilityMode = (product: Product, size: ProductVariant, limit?: number): AvailabilityMode =>
  !product.inStock || !size.inStock ? 'off' : limit ? 'limited' : 'available';

export interface ToBuyLine {
  key: string;
  deliveryDate: string | null;
  name: string;
  variant: string;
  quantity: number;
  orders: ToBuyItem[];
}

/** One line per size and delivery day, with the orders that need it. */
export const groupToBuy = (items: ToBuyItem[]): ToBuyLine[] => {
  const lines = new Map<string, ToBuyLine>();
  for (const item of items) {
    const key = `${item.deliveryDate}|${item.name}|${item.variant}`;
    const line = lines.get(key) ?? {
      key,
      deliveryDate: item.deliveryDate,
      name: item.name,
      variant: item.variant,
      quantity: 0,
      orders: [],
    };
    line.quantity += item.quantity;
    line.orders.push(item);
    lines.set(key, line);
  }
  return [...lines.values()];
};
