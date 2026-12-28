// Generated to match Supabase's `gen types typescript` output for the schema in
// supabase/migrations/0001_init.sql. Re-run by hand or replace with:
//   npx supabase gen types typescript --project-id nrlcypdrfmjdwuvuaryp > lib/supabase/types.ts
// after `supabase login`.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentMethod = "card" | "cod" | "instapay";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type SubscriberStatus = "pending" | "approved" | "rejected";
export type CouponRequestStatus = "pending" | "approved" | "rejected";
/** Who started a first-order coupon request (0035). */
export type CouponRequestOrigin = "site" | "admin";
export type NotificationChannel = "email" | "whatsapp";

// ─── ERP enums (see supabase/migrations/0003_erp_schema.sql) ──────────────
export type StaffRole = "cashier" | "manager" | "admin";
export type PosPaymentMethod = "cash" | "e-wallet" | "instapay" | "card";
export type PurchaseOrderStatus = "pending" | "received" | "partial" | "paid";
export type StockMovementType =
  | "purchase_in"
  | "online_sale"
  | "pos_sale"
  | "adjustment"
  | "return"
  | "transfer";

// ─── Returns (migration 0010) ──────────────────────────────────────
export type ReturnReason =
  | "defective"
  | "wrong_size"
  | "wrong_color"
  | "changed_mind"
  | "damaged_in_shipping"
  | "other";
export type RefundMethod =
  | "cash"
  | "card_original"
  | "store_credit"
  | "bank_transfer";

export interface ShippingAddress {
  name: string;
  phone: string;
  email?: string | null;
  governorate: string;
  governorate_code?: string;
  /** Arabic name of the shipping area that was charged (0032). */
  shipping_zone?: string;
  city: string;
  street: string;
  building?: string | null;
  notes?: string | null;
}

export interface TrackingEvent {
  status: string;
  location?: string;
  timestamp: string;
  note?: string;
}

export type Database = {
  public: {
    Tables: {
      collections: {
        Row: {
          id: string;
          slug: string;
          name_ar: string;
          name_en: string;
          description_ar: string | null;
          description_en: string | null;
          cover_image: string | null;
          sort_order: number;
          is_active: boolean;
          parent_slug: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_ar: string;
          name_en: string;
          description_ar?: string | null;
          description_en?: string | null;
          cover_image?: string | null;
          sort_order?: number;
          is_active?: boolean;
          parent_slug?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name_ar?: string;
          name_en?: string;
          description_ar?: string | null;
          description_en?: string | null;
          cover_image?: string | null;
          sort_order?: number;
          is_active?: boolean;
          parent_slug?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };

      products: {
        Row: {
          id: string;
          slug: string;
          collection_id: string | null;
          name_ar: string;
          name_en: string;
          description_ar: string | null;
          description_en: string | null;
          base_price: number;
          sale_price: number | null;
          images: string[];
          tags: string[];
          material_ar: string | null;
          material_en: string | null;
          weight_kg: number | null;
          // === Product specifications (migration: add_product_specifications_columns) ===
          dimensions: string | null;
          laptop_inches: number | null;
          material_type: string | null;
          wheel_type: string | null;
          lock_type: string | null;
          capacity_liters: number | null;
          is_water_resistant: boolean;
          is_expandable: boolean;
          // === /specs ===
          // 'cover' (default) crops images to fill the container. 'contain'
          // letterboxes with padding so the full bag is visible — use for
          // product-on-white photography with non-square source ratios.
          image_fit: "cover" | "contain";
          // Source image orientation; controls aspect ratio of the gallery
          // container. 'landscape' suits Milano sources (~1.4), 'portrait'
          // suits Calvin Klein sources (~0.75), 'square' is the default.
          image_aspect: "square" | "landscape" | "portrait";
          is_active: boolean;
          // show_in_store=true + is_active=false → POS-only product
          // (rings up at the till, hidden from /catalog).
          show_in_store: boolean;
          // POS-only price. Null → POS uses website pricing.
          // See migration 0007_store_specific_pricing.sql.
          store_price: number | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          collection_id?: string | null;
          name_ar: string;
          name_en: string;
          description_ar?: string | null;
          description_en?: string | null;
          base_price: number;
          sale_price?: number | null;
          images?: string[];
          tags?: string[];
          material_ar?: string | null;
          material_en?: string | null;
          weight_kg?: number | null;
          dimensions?: string | null;
          laptop_inches?: number | null;
          material_type?: string | null;
          wheel_type?: string | null;
          lock_type?: string | null;
          capacity_liters?: number | null;
          is_water_resistant?: boolean;
          is_expandable?: boolean;
          image_fit?: "cover" | "contain";
          image_aspect?: "square" | "landscape" | "portrait";
          is_active?: boolean;
          show_in_store?: boolean;
          store_price?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          collection_id?: string | null;
          name_ar?: string;
          name_en?: string;
          description_ar?: string | null;
          description_en?: string | null;
          base_price?: number;
          sale_price?: number | null;
          images?: string[];
          tags?: string[];
          material_ar?: string | null;
          material_en?: string | null;
          weight_kg?: number | null;
          dimensions?: string | null;
          laptop_inches?: number | null;
          material_type?: string | null;
          wheel_type?: string | null;
          lock_type?: string | null;
          capacity_liters?: number | null;
          is_water_resistant?: boolean;
          is_expandable?: boolean;
          image_fit?: "cover" | "contain";
          image_aspect?: "square" | "landscape" | "portrait";
          is_active?: boolean;
          show_in_store?: boolean;
          store_price?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
        ];
      };

      product_variants: {
        Row: {
          id: string;
          product_id: string | null;
          color_ar: string | null;
          color_en: string | null;
          color_hex: string | null;
          size_inches: number | null;
          size_label_ar: string | null;
          is_set: boolean;
          sku: string | null;
          stock_qty: number;
          price_override: number | null;
          /** POS-only per-variant price. Overrides products.store_price
              for this variant. Null → falls through to product-level
              store_price, then website pricing. */
          store_price_override: number | null;
          /** Display order inside the product (0034). Product pages pair the
              n-th colour with the n-th photo, so always sort by this. */
          position: number;
          /** What the same piece sells for elsewhere, shown as an
              informational line only. Set only with evidence on file. */
          market_price: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id?: string | null;
          color_ar?: string | null;
          color_en?: string | null;
          color_hex?: string | null;
          size_inches?: number | null;
          size_label_ar?: string | null;
          is_set?: boolean;
          sku?: string | null;
          stock_qty?: number;
          price_override?: number | null;
          store_price_override?: number | null;
          position?: number;
          market_price?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string | null;
          color_ar?: string | null;
          color_en?: string | null;
          color_hex?: string | null;
          size_inches?: number | null;
          size_label_ar?: string | null;
          is_set?: boolean;
          sku?: string | null;
          stock_qty?: number;
          price_override?: number | null;
          store_price_override?: number | null;
          position?: number;
          market_price?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };

      orders: {
        Row: {
          id: string;
          order_number: string;
          user_id: string | null;
          guest_email: string | null;
          guest_phone: string | null;
          status: OrderStatus;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          paymob_order_id: string | null;
          subtotal: number;
          /** NULL = not set yet: agreed with the shopper on the confirmation call (since 2026-12-28); 0 = free. */
          shipping_fee: number | null;
          discount_amount: number;
          loyalty_discount: number;
          total: number;
          shipping_address: ShippingAddress;
          referral_code: string | null;
          /** Subscriber coupon redeemed on this order (0029); amount is discount_amount. */
          coupon_code: string | null;
          /** Secret for the private order link /[locale]/o/<token> (0031). */
          view_token: string;
          /** Area the shipping fee was charged for (0032); null on old/POS orders. */
          shipping_zone_id: string | null;
          /** Courier COD collection fee passed to the customer (0032). */
          cod_fee: number;
          /** Handed to the courier — the delivery clock starts here (0032). */
          shipped_at: string | null;
          /** Denormalised flag — true if any order_returns row points
              at this order. Maintained by createOrderReturn(). */
          has_returns: boolean;
          /** Sum of refund_amount across all order_returns rows for
              this order. Used in net-revenue reports. */
          returns_total: number;
          /** Discount the owner set by hand after the order came in (0035);
              on top of discount_amount (the coupon's). Already in total. */
          manual_discount: number;
          /** Why, for the admin; not shown to the customer. */
          manual_discount_note: string | null;
          manual_discount_by: string | null;
          manual_discount_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_number: string;
          user_id?: string | null;
          guest_email?: string | null;
          guest_phone?: string | null;
          status?: OrderStatus;
          payment_method: PaymentMethod;
          payment_status?: PaymentStatus;
          paymob_order_id?: string | null;
          subtotal: number;
          shipping_fee?: number | null;
          discount_amount?: number;
          loyalty_discount?: number;
          total: number;
          shipping_address: ShippingAddress;
          referral_code?: string | null;
          coupon_code?: string | null;
          view_token?: string;
          shipping_zone_id?: string | null;
          cod_fee?: number;
          shipped_at?: string | null;
          has_returns?: boolean;
          returns_total?: number;
          manual_discount?: number;
          manual_discount_note?: string | null;
          manual_discount_by?: string | null;
          manual_discount_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_number?: string;
          user_id?: string | null;
          guest_email?: string | null;
          guest_phone?: string | null;
          status?: OrderStatus;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          paymob_order_id?: string | null;
          subtotal?: number;
          shipping_fee?: number | null;
          discount_amount?: number;
          loyalty_discount?: number;
          total?: number;
          shipping_address?: ShippingAddress;
          referral_code?: string | null;
          coupon_code?: string | null;
          shipping_zone_id?: string | null;
          cod_fee?: number;
          shipped_at?: string | null;
          has_returns?: boolean;
          returns_total?: number;
          manual_discount?: number;
          manual_discount_note?: string | null;
          manual_discount_by?: string | null;
          manual_discount_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      order_items: {
        Row: {
          id: string;
          order_id: string | null;
          variant_id: string | null;
          product_id: string | null;
          qty: number;
          unit_price: number;
          snapshot_name: string | null;
          snapshot_image: string | null;
        };
        Insert: {
          id?: string;
          order_id?: string | null;
          variant_id?: string | null;
          product_id?: string | null;
          qty: number;
          unit_price: number;
          snapshot_name?: string | null;
          snapshot_image?: string | null;
        };
        Update: {
          id?: string;
          order_id?: string | null;
          variant_id?: string | null;
          product_id?: string | null;
          qty?: number;
          unit_price?: number;
          snapshot_name?: string | null;
          snapshot_image?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };

      shipping_zones: {
        Row: {
          id: string;
          code: string;
          governorate_code: string;
          name_ar: string;
          name_en: string;
          fee: number;
          sort_order: number;
          is_active: boolean;
          needs_review: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          governorate_code: string;
          name_ar: string;
          name_en: string;
          fee: number;
          sort_order?: number;
          is_active?: boolean;
          needs_review?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          governorate_code?: string;
          name_ar?: string;
          name_en?: string;
          fee?: number;
          sort_order?: number;
          is_active?: boolean;
          needs_review?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };

      cod_tracking: {
        Row: {
          id: string;
          order_id: string | null;
          courier_name: string | null;
          tracking_number: string | null;
          current_status: string | null;
          current_location: string | null;
          estimated_delivery: string | null;
          events: TrackingEvent[];
          last_updated: string;
        };
        Insert: {
          id?: string;
          order_id?: string | null;
          courier_name?: string | null;
          tracking_number?: string | null;
          current_status?: string | null;
          current_location?: string | null;
          estimated_delivery?: string | null;
          events?: TrackingEvent[];
          last_updated?: string;
        };
        Update: {
          id?: string;
          order_id?: string | null;
          courier_name?: string | null;
          tracking_number?: string | null;
          current_status?: string | null;
          current_location?: string | null;
          estimated_delivery?: string | null;
          events?: TrackingEvent[];
          last_updated?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cod_tracking_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: true;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };

      wishlists: {
        Row: {
          id: string;
          user_id: string | null;
          product_id: string | null;
          variant_id: string | null;
          added_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          added_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          added_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlists_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlists_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlists_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
        ];
      };

      reviews: {
        Row: {
          id: string;
          product_id: string | null;
          user_id: string | null;
          guest_name: string | null;
          governorate: string | null;
          rating: number;
          title: string | null;
          body: string | null;
          images: string[];
          verified_purchase: boolean;
          is_approved: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id?: string | null;
          user_id?: string | null;
          guest_name?: string | null;
          governorate?: string | null;
          rating: number;
          title?: string | null;
          body?: string | null;
          images?: string[];
          verified_purchase?: boolean;
          is_approved?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string | null;
          user_id?: string | null;
          guest_name?: string | null;
          governorate?: string | null;
          rating?: number;
          title?: string | null;
          body?: string | null;
          images?: string[];
          verified_purchase?: boolean;
          is_approved?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      notification_subscriptions: {
        Row: {
          id: string;
          product_id: string | null;
          variant_id: string | null;
          user_id: string | null;
          guest_email: string | null;
          guest_phone: string | null;
          channel: NotificationChannel;
          notified: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id?: string | null;
          variant_id?: string | null;
          user_id?: string | null;
          guest_email?: string | null;
          guest_phone?: string | null;
          channel: NotificationChannel;
          notified?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string | null;
          variant_id?: string | null;
          user_id?: string | null;
          guest_email?: string | null;
          guest_phone?: string | null;
          channel?: NotificationChannel;
          notified?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_subscriptions_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_subscriptions_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      newsletter_subscribers: {
        Row: {
          id: string;
          email: string;
          locale: "ar" | "en";
          subscribed_at: string;
          is_active: boolean;
          /** Owner review (0029): approved subscribers get a personal coupon. */
          status: SubscriberStatus;
          reviewed_at: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          locale: "ar" | "en";
          subscribed_at?: string;
          is_active?: boolean;
          status?: SubscriberStatus;
          reviewed_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          locale?: "ar" | "en";
          subscribed_at?: string;
          is_active?: boolean;
          status?: SubscriberStatus;
          reviewed_at?: string | null;
        };
        Relationships: [];
      };

      // ─── Coupons (0029, 0033) ──────────────────────────────────
      coupons: {
        Row: {
          id: string;
          code: string;
          percent_off: number;
          subscriber_id: string | null;
          email: string | null;
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          used_at: string | null;
          order_id: string | null;
          /** First-order codes only (0033): last 10 digits of the mobile. */
          phone: string | null;
          source: "newsletter" | "first_order";
        };
        Insert: {
          id?: string;
          code: string;
          percent_off: number;
          subscriber_id?: string | null;
          email?: string | null;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          used_at?: string | null;
          order_id?: string | null;
          phone?: string | null;
          source?: "newsletter" | "first_order";
        };
        Update: {
          id?: string;
          code?: string;
          percent_off?: number;
          subscriber_id?: string | null;
          email?: string | null;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          used_at?: string | null;
          order_id?: string | null;
          phone?: string | null;
          source?: "newsletter" | "first_order";
        };
        Relationships: [
          {
            foreignKeyName: "coupons_subscriber_id_fkey";
            columns: ["subscriber_id"];
            isOneToOne: true;
            referencedRelation: "newsletter_subscribers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coupons_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };

      // ─── First-order coupon requests (0033) ────────────────────
      coupon_requests: {
        Row: {
          id: string;
          /** Last 10 digits of the mobile. */
          phone: string;
          locale: "ar" | "en";
          /** Asked from this product's page; null = the homepage. */
          product_id: string | null;
          status: CouponRequestStatus;
          requested_at: string;
          reviewed_at: string | null;
          coupon_id: string | null;
          /** 'site' = the shopper asked; 'admin' = made from the dashboard (0035). */
          origin: CouponRequestOrigin;
        };
        Insert: {
          id?: string;
          phone: string;
          locale?: "ar" | "en";
          product_id?: string | null;
          status?: CouponRequestStatus;
          requested_at?: string;
          reviewed_at?: string | null;
          coupon_id?: string | null;
          origin?: CouponRequestOrigin;
        };
        Update: {
          id?: string;
          phone?: string;
          locale?: "ar" | "en";
          product_id?: string | null;
          status?: CouponRequestStatus;
          requested_at?: string;
          reviewed_at?: string | null;
          coupon_id?: string | null;
          origin?: CouponRequestOrigin;
        };
        Relationships: [
          {
            foreignKeyName: "coupon_requests_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coupon_requests_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
        ];
      };

      // ─── ERP tables (added by 0003_erp_schema.sql) ──────────────────
      suppliers: {
        Row: {
          id: string;
          name: string;
          phone: string | null;
          address: string | null;
          notes: string | null;
          total_paid: number;
          total_owed: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          phone?: string | null;
          address?: string | null;
          notes?: string | null;
          total_paid?: number;
          total_owed?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          phone?: string | null;
          address?: string | null;
          notes?: string | null;
          total_paid?: number;
          total_owed?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };

      purchase_orders: {
        Row: {
          id: string;
          supplier_id: string | null;
          order_date: string;
          total_cost: number;
          amount_paid: number;
          amount_owed: number;
          status: PurchaseOrderStatus;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          supplier_id?: string | null;
          order_date?: string;
          total_cost?: number;
          amount_paid?: number;
          amount_owed?: number;
          status?: PurchaseOrderStatus;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          supplier_id?: string | null;
          order_date?: string;
          total_cost?: number;
          amount_paid?: number;
          amount_owed?: number;
          status?: PurchaseOrderStatus;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey";
            columns: ["supplier_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
        ];
      };

      purchase_order_items: {
        Row: {
          id: string;
          purchase_order_id: string | null;
          product_id: string | null;
          variant_id: string | null;
          qty: number;
          unit_cost: number;
          total_cost: number; // generated
        };
        Insert: {
          id?: string;
          purchase_order_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          qty: number;
          unit_cost: number;
          // total_cost is GENERATED, never written.
        };
        Update: {
          id?: string;
          purchase_order_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          qty?: number;
          unit_cost?: number;
        };
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey";
            columns: ["purchase_order_id"];
            isOneToOne: false;
            referencedRelation: "purchase_orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
        ];
      };

      staff: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          phone: string | null;
          role: StaffRole;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          phone?: string | null;
          role?: StaffRole;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          name?: string;
          phone?: string | null;
          role?: StaffRole;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      pos_sales: {
        Row: {
          id: string;
          sale_number: string;
          cashier_id: string | null;
          subtotal: number;
          discount_amount: number;
          total: number;
          payment_method: PosPaymentMethod;
          payment_ref: string | null;
          notes: string | null;
          /** Denormalised — maintained by createPosReturn(). */
          has_returns: boolean;
          returns_total: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          sale_number: string;
          cashier_id?: string | null;
          subtotal: number;
          discount_amount?: number;
          total: number;
          payment_method: PosPaymentMethod;
          payment_ref?: string | null;
          notes?: string | null;
          has_returns?: boolean;
          returns_total?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          sale_number?: string;
          cashier_id?: string | null;
          subtotal?: number;
          discount_amount?: number;
          total?: number;
          payment_method?: PosPaymentMethod;
          payment_ref?: string | null;
          notes?: string | null;
          has_returns?: boolean;
          returns_total?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pos_sales_cashier_id_fkey";
            columns: ["cashier_id"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id"];
          },
        ];
      };

      pos_sale_items: {
        Row: {
          id: string;
          sale_id: string | null;
          variant_id: string | null;
          product_id: string | null;
          qty: number;
          unit_price: number;
          total_price: number; // generated
          snapshot_name: string | null;
          snapshot_color: string | null;
          snapshot_size: string | null;
        };
        Insert: {
          id?: string;
          sale_id?: string | null;
          variant_id?: string | null;
          product_id?: string | null;
          qty: number;
          unit_price: number;
          // total_price is GENERATED, never written.
          snapshot_name?: string | null;
          snapshot_color?: string | null;
          snapshot_size?: string | null;
        };
        Update: {
          id?: string;
          sale_id?: string | null;
          variant_id?: string | null;
          product_id?: string | null;
          qty?: number;
          unit_price?: number;
          snapshot_name?: string | null;
          snapshot_color?: string | null;
          snapshot_size?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "pos_sale_items_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "pos_sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pos_sale_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pos_sale_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };

      stock_movements: {
        Row: {
          id: string;
          variant_id: string | null;
          product_id: string | null;
          type: StockMovementType;
          qty_change: number;
          qty_before: number;
          qty_after: number;
          reference_type: string | null;
          reference_id: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          variant_id?: string | null;
          product_id?: string | null;
          type: StockMovementType;
          qty_change: number;
          qty_before: number;
          qty_after: number;
          reference_type?: string | null;
          reference_id?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          variant_id?: string | null;
          product_id?: string | null;
          type?: StockMovementType;
          qty_change?: number;
          qty_before?: number;
          qty_after?: number;
          reference_type?: string | null;
          reference_id?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stock_movements_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };

      // ─── Returns system (0010_returns_system.sql) ────────────────
      order_returns: {
        Row: {
          id: string;
          order_id: string;
          reason: ReturnReason;
          refund_method: RefundMethod;
          refund_amount: number;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          reason: ReturnReason;
          refund_method: RefundMethod;
          refund_amount: number;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          reason?: ReturnReason;
          refund_method?: RefundMethod;
          refund_amount?: number;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_returns_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };

      order_return_items: {
        Row: {
          id: string;
          return_id: string;
          order_item_id: string | null;
          product_id: string | null;
          variant_id: string | null;
          qty: number;
          unit_price: number;
          total_amount: number; // GENERATED
        };
        Insert: {
          id?: string;
          return_id: string;
          order_item_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          qty: number;
          unit_price: number;
          // total_amount is GENERATED, never written.
        };
        Update: {
          id?: string;
          return_id?: string;
          order_item_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          qty?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_return_items_return_id_fkey";
            columns: ["return_id"];
            isOneToOne: false;
            referencedRelation: "order_returns";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_return_items_order_item_id_fkey";
            columns: ["order_item_id"];
            isOneToOne: false;
            referencedRelation: "order_items";
            referencedColumns: ["id"];
          },
        ];
      };

      pos_returns: {
        Row: {
          id: string;
          sale_id: string;
          reason: ReturnReason;
          refund_method: RefundMethod;
          refund_amount: number;
          notes: string | null;
          cashier_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          sale_id: string;
          reason: ReturnReason;
          refund_method: RefundMethod;
          refund_amount: number;
          notes?: string | null;
          cashier_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          sale_id?: string;
          reason?: ReturnReason;
          refund_method?: RefundMethod;
          refund_amount?: number;
          notes?: string | null;
          cashier_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pos_returns_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "pos_sales";
            referencedColumns: ["id"];
          },
        ];
      };

      pos_return_items: {
        Row: {
          id: string;
          return_id: string;
          sale_item_id: string | null;
          product_id: string | null;
          variant_id: string | null;
          qty: number;
          unit_price: number;
          total_amount: number; // GENERATED
        };
        Insert: {
          id?: string;
          return_id: string;
          sale_item_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          qty: number;
          unit_price: number;
          // total_amount is GENERATED, never written.
        };
        Update: {
          id?: string;
          return_id?: string;
          sale_item_id?: string | null;
          product_id?: string | null;
          variant_id?: string | null;
          qty?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "pos_return_items_return_id_fkey";
            columns: ["return_id"];
            isOneToOne: false;
            referencedRelation: "pos_returns";
            referencedColumns: ["id"];
          },
        ];
      };

      // ─── Storefront merchandising (0006_homepage_featured_products.sql) ──
      homepage_featured_products: {
        Row: {
          id: string;
          product_id: string;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          position: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          position?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "homepage_featured_products_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };

      // ─── Spotlight singleton (0011_homepage_featured_spotlight.sql) ──
      // Always exactly 0 or 1 rows (enforced by `id boolean check (id = true)`).
      homepage_featured_spotlight: {
        Row: {
          id: boolean;
          product_id: string;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          product_id: string;
          updated_at?: string;
        };
        Update: {
          id?: boolean;
          product_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "homepage_featured_spotlight_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
    };

    Views: Record<string, never>;
    Functions: {
      deduct_stock_atomic: {
        Args: {
          p_variant_id: string;
          p_qty: number;
          p_reference_type: string;
          p_reference_id: string;
          p_created_by: string | null;
          p_movement_type?: StockMovementType;
        };
        Returns: void;
      };
      deduct_stock_bulk_atomic: {
        Args: {
          p_items: Array<{ variant_id: string; qty: number }>;
          p_reference_type: string;
          p_reference_id: string;
          p_created_by: string | null;
          p_movement_type?: StockMovementType;
        };
        Returns: void;
      };
      is_active_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      restock_atomic: {
        Args: {
          p_variant_id: string;
          p_qty: number;
          p_reference_type: string;
          p_reference_id: string;
          p_created_by: string | null;
          p_movement_type?: "return" | "adjustment";
          p_notes?: string | null;
        };
        Returns: void;
      };
      expire_unpaid_instapay_orders: {
        Args: {
          p_business_seconds?: number;
          p_limit?: number;
        };
        Returns: Array<{
          expired_order_id: string;
          order_number: string;
          items_restocked: number;
        }>;
      };
      cancel_order_with_restock: {
        Args: { p_order_id: string };
        Returns: Array<{
          was_cancelled: boolean;
          items_restocked: number;
          units_restocked: number;
        }>;
      };
      reopen_cancelled_order: {
        Args: { p_order_id: string; p_status: string; p_by?: string | null };
        Returns: Array<{ new_status: OrderStatus; items_taken: number; units_taken: number }>;
      };
      rate_limit_hit: {
        Args: { p_key: string; p_window_seconds: number; p_max: number };
        Returns: Array<{ allowed: boolean; hits: number; retry_after: number }>;
      };
      is_cairo_business_hours: {
        Args: { p_at: string };
        Returns: boolean;
      };
      cairo_business_deadline: {
        Args: { p_start: string; p_business_seconds: number };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

// =====================
// Convenience aliases
// =====================

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];

export type Collection = Tables<"collections">;
export type Product = Tables<"products">;
export type ProductVariant = Tables<"product_variants">;
export type Order = Tables<"orders">;
export type OrderItem = Tables<"order_items">;
export type CodTracking = Tables<"cod_tracking">;
export type Wishlist = Tables<"wishlists">;
export type Review = Tables<"reviews">;
export type NotificationSubscription = Tables<"notification_subscriptions">;

// ─── ERP aliases ──────────────────────────────────────────────────────────
export type Supplier = Tables<"suppliers">;
export type PurchaseOrder = Tables<"purchase_orders">;
export type PurchaseOrderItem = Tables<"purchase_order_items">;
export type Staff = Tables<"staff">;
export type PosSale = Tables<"pos_sales">;
export type PosSaleItem = Tables<"pos_sale_items">;
export type StockMovement = Tables<"stock_movements">;
export type HomepageFeaturedProduct = Tables<"homepage_featured_products">;
export type OrderReturn = Tables<"order_returns">;
export type OrderReturnItem = Tables<"order_return_items">;
export type PosReturn = Tables<"pos_returns">;
export type PosReturnItem = Tables<"pos_return_items">;
