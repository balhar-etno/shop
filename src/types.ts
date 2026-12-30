export interface ProductAngle {
  url: string;
  label?: string;
}

export type ProductSpecs = Record<string, string | number | boolean | null>;

export interface ProductItem {
  id: string;
  sku: string | null;
  name: string;
  group: string | null;
  price: number;
  stock: number;
  image: string | null;
  images: ProductAngle[] | null;
  specs: ProductSpecs | null;
  description: string | null;
}

export interface CartEntry {
  product: ProductItem;
  quantity: number;
}

export type ContactChannel = 'whatsapp' | 'phone';

export interface OrderItem {
  product_id: string;
  sku: string | null;
  name: string;
  price: number;
  quantity: number;
  in_stock_qty?: number;
  preorder_qty?: number;
  is_preorder?: boolean;
}

export interface OrderInsert {
  customer_name: string | null;
  customer_phone: string;
  delivery_city: string | null;
  delivery_address: string | null;
  items: OrderItem[];
  subtotal: number;
  status: 'new';
  has_preorder: boolean;
  contact_channel: ContactChannel | null;
}
