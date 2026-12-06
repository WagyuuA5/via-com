export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          created_at: string
          district: string
          id: string
          is_default: boolean
          is_pin_outside_jabodetabek: boolean
          label: string
          latitude: number | null
          longitude: number | null
          phone: string
          postal_code: string
          province: string
          recipient: string
          street: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          district: string
          id?: string
          is_default?: boolean
          is_pin_outside_jabodetabek?: boolean
          label: string
          latitude?: number | null
          longitude?: number | null
          phone: string
          postal_code: string
          province: string
          recipient: string
          street: string
          updated_at?: string
          user_id: string
        }
        Update: {
          city?: string
          created_at?: string
          district?: string
          id?: string
          is_default?: boolean
          is_pin_outside_jabodetabek?: boolean
          label?: string
          latitude?: number | null
          longitude?: number | null
          phone?: string
          postal_code?: string
          province?: string
          recipient?: string
          street?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          summary: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          description: string | null
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          client_hash: string
          company: string | null
          created_at: string
          email: string
          id: string
          locale: string
          message: string
          name: string
          phone: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          client_hash: string
          company?: string | null
          created_at?: string
          email: string
          id?: string
          locale?: string
          message: string
          name: string
          phone?: string | null
          status?: string
          subject: string
        }
        Update: {
          client_hash?: string
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          locale?: string
          message?: string
          name?: string
          phone?: string | null
          status?: string
          subject?: string
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          base_fee: number
          city: string
          created_at: string
          display_label: string | null
          district: string
          eta_days_max: number
          eta_days_min: number
          id: string
          is_active: boolean
          latitude: number | null
          longitude: number | null
          per_km_fee: number | null
          province: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_fee?: number
          city: string
          created_at?: string
          display_label?: string | null
          district: string
          eta_days_max?: number
          eta_days_min?: number
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          per_km_fee?: number | null
          province: string
          updated_at?: string
        }
        Update: {
          base_fee?: number
          city?: string
          created_at?: string
          display_label?: string | null
          district?: string
          eta_days_max?: number
          eta_days_min?: number
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          per_km_fee?: number | null
          province?: string
          updated_at?: string
        }
        Relationships: []
      }
      internal_notes: {
        Row: {
          created_at: string
          created_by: string | null
          entity_id: string
          entity_type: string
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          entity_id: string
          entity_type: string
          id?: string
          note: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          name_snapshot: string
          order_id: string
          price_snapshot: number
          product_id: string | null
          qty: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name_snapshot: string
          order_id: string
          price_snapshot: number
          product_id?: string | null
          qty: number
        }
        Update: {
          created_at?: string
          id?: string
          name_snapshot?: string
          order_id?: string
          price_snapshot?: number
          product_id?: string | null
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          address_snapshot?: Json | null
          confirmed_delivery_date?: string | null
          confirmed_delivery_window?: string | null
          courier_name?: string | null
          created_at?: string
          customer_note?: string | null
          delivered_at?: string | null
          delivery_confirmed_at?: string | null
          expires_at?: string | null
          id?: string
          notes?: string | null
          order_number?: string
          paid_amount?: number | null
          paid_at?: string | null
          payment_code?: number | null
          payment_proof_path?: string | null
          payment_status?: string
          preferred_delivery_date?: string | null
          preferred_delivery_window?: string | null
          shipped_at?: string | null
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          tracking_number?: string | null
          updated_at?: string
          user_id: string
          verified_by?: string | null
        }
        Update: {
          address_id?: string | null
          address_snapshot?: Json | null
          confirmed_delivery_date?: string | null
          confirmed_delivery_window?: string | null
          courier_name?: string | null
          created_at?: string
          customer_note?: string | null
          delivered_at?: string | null
          delivery_confirmed_at?: string | null
          expires_at?: string | null
          id?: string
          notes?: string | null
          order_number?: string
          paid_amount?: number | null
          paid_at?: string | null
          payment_code?: number | null
          payment_proof_path?: string | null
          payment_status?: string
          preferred_delivery_date?: string | null
          preferred_delivery_window?: string | null
          shipped_at?: string | null
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      orders_events: {
        Row: {
          created_at: string
          created_by: string | null
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          metadata: Json | null
          note: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          metadata?: Json | null
          note?: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          metadata?: Json | null
          note?: string | null
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "orders_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string | null
          content_md: string
          cover_image_path: string | null
          created_at: string
          excerpt: string
          id: string
          locale: string
          published_at: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          content_md: string
          cover_image_path?: string | null
          created_at?: string
          excerpt: string
          id?: string
          locale?: string
          published_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          content_md?: string
          cover_image_path?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          locale?: string
          published_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_requests: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          note: string | null
          status: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          status?: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string
          category_id: string | null
          created_at: string
          description: string | null
          id: string
          images: string[]
          is_active: boolean
          is_for_rent: boolean
          is_for_sale: boolean
          name: string
          sale_price: number | null
          slug: string
          specs: NonNullable<Json>
          stock_sale: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          images?: string[]
          is_active?: boolean
          is_for_rent?: boolean
          is_for_sale?: boolean
          name: string
          sale_price?: number | null
          slug: string
          specs?: NonNullable<Json>
          stock_sale?: number
          updated_at?: string
        }
        Update: {
          brand?: string
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          images?: string[]
          is_active?: boolean
          is_for_rent?: boolean
          is_for_sale?: boolean
          name?: string
          sale_price?: number | null
          slug?: string
          specs?: NonNullable<Json>
          stock_sale?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          anonymized_at: string | null
          company_name: string | null
          created_at: string
          full_name: string
          id: string
          job_title: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          company_name?: string | null
          created_at?: string
          full_name?: string
          id: string
          job_title?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          company_name?: string | null
          created_at?: string
          full_name?: string
          id?: string
          job_title?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      rental_items: {
        Row: {
          created_at: string
          id: string
          min_duration_days: number
          min_qty: number
          price_per_day: number
          price_per_month: number
          product_id: string
          stock_available: number
          stock_total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          min_duration_days?: number
          min_qty?: number
          price_per_day?: number
          price_per_month?: number
          product_id: string
          stock_available?: number
          stock_total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          min_duration_days?: number
          min_qty?: number
          price_per_day?: number
          price_per_month?: number
          product_id?: string
          stock_available?: number
          stock_total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      rfq: {
        Row: {
          city: string
          company_name: string
          company_npwp: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role: string | null
          created_at: string
          delivery_address: string
          documents: NonNullable<Json>
          duration_days: number
          id: string
          is_outside_jabodetabek: boolean
          notes: string | null
          quote_valid_until: string | null
          quote_version: number
          quoted_total: number | null
          rfq_number: string
          start_date: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: string
          company_name: string
          company_npwp?: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role?: string | null
          created_at?: string
          delivery_address: string
          documents?: NonNullable<Json>
          duration_days?: number
          id?: string
          is_outside_jabodetabek?: boolean
          notes?: string | null
          quote_valid_until?: string | null
          quote_version?: number
          quoted_total?: number | null
          rfq_number?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["rfq_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          city?: string
          company_name?: string
          company_npwp?: string | null
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          contact_role?: string | null
          created_at?: string
          delivery_address?: string
          documents?: NonNullable<Json>
          duration_days?: number
          id?: string
          is_outside_jabodetabek?: boolean
          notes?: string | null
          quote_valid_until?: string | null
          quote_version?: number
          quoted_total?: number | null
          rfq_number?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["rfq_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rfq_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rfq_events: {
        Row: {
          created_at: string
          created_by: string | null
          from_status: Database["public"]["Enums"]["rfq_status"] | null
          id: string
          metadata: Json | null
          note: string | null
          rfq_id: string
          to_status: Database["public"]["Enums"]["rfq_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_status?: Database["public"]["Enums"]["rfq_status"] | null
          id?: string
          metadata?: Json | null
          note?: string | null
          rfq_id: string
          to_status: Database["public"]["Enums"]["rfq_status"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_status?: Database["public"]["Enums"]["rfq_status"] | null
          id?: string
          metadata?: Json | null
          note?: string | null
          rfq_id?: string
          to_status?: Database["public"]["Enums"]["rfq_status"]
        }
        Relationships: [
          {
            foreignKeyName: "rfq_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfq_events_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq"
            referencedColumns: ["id"]
          },
        ]
      }
      rfq_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          rfq_id: string
          unit_price_quoted: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          rfq_id: string
          unit_price_quoted?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          rfq_id?: string
          unit_price_quoted?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rfq_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfq_items_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq"
            referencedColumns: ["id"]
          },
        ]
      }
      service_tickets: {
        Row: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          brand: string
          category?: Database["public"]["Enums"]["service_issue_category"]
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          device_type: string
          diagnosis_summary?: string | null
          estimate_note?: string | null
          estimate_status?: string
          estimate_valid_until?: string | null
          estimated_cost?: number | null
          id?: string
          images?: string[]
          issue_description: string
          model?: string | null
          photos?: string[]
          pickup_method?: string
          preferred_date?: string | null
          rfq_id?: string | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_number?: string
          ticket_type?: string
          updated_at?: string
          user_id: string
          warranty_id?: string | null
          warranty_status_at_submission?: string | null
        }
        Update: {
          address_id?: string | null
          brand?: string
          category?: Database["public"]["Enums"]["service_issue_category"]
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          device_type?: string
          diagnosis_summary?: string | null
          estimate_note?: string | null
          estimate_status?: string
          estimate_valid_until?: string | null
          estimated_cost?: number | null
          id?: string
          images?: string[]
          issue_description?: string
          model?: string | null
          photos?: string[]
          pickup_method?: string
          preferred_date?: string | null
          rfq_id?: string | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_number?: string
          ticket_type?: string
          updated_at?: string
          user_id?: string
          warranty_id?: string | null
          warranty_status_at_submission?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_tickets_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_tickets_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_tickets_warranty_id_fkey"
            columns: ["warranty_id"]
            isOneToOne: false
            referencedRelation: "warranties"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          actor_id: string | null
          created_at: string
          delta: number
          id: string
          kind: string
          product_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          delta: number
          id?: string
          kind: string
          product_id: string
          reason: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          delta?: number
          id?: string
          kind?: string
          product_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_events: {
        Row: {
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          is_internal: boolean
          note: string
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          is_internal?: boolean
          note: string
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          is_internal?: boolean
          note?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "service_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      warranties: {
        Row: {
          created_at: string
          end_date: string
          id: string
          order_id: string | null
          product_id: string | null
          serial_number: string
          start_date: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          order_id?: string | null
          product_id?: string | null
          serial_number: string
          start_date: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          order_id?: string | null
          product_id?: string | null
          serial_number?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "warranties_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warranties_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warranties_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      warranty_lookup_attempts: {
        Row: {
          client_hash: string
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          client_hash: string
          created_at?: string
          id?: never
        }
        Update: {
          client_hash?: string
          created_at?: string
          id?: never
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_ticket_note: {
        Args: { p_note: string; p_ticket_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          is_internal: boolean
          note: string
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_id: string
        }
        SetofOptions: {
          from: "*"
          to: "ticket_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      add_ticket_photos: {
        Args: { p_paths: string[]; p_ticket_id: string }
        Returns: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        SetofOptions: {
          from: "*"
          to: "service_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_add_internal_note: {
        Args: { p_entity_id: string; p_entity_type: string; p_note: string }
        Returns: {
          created_at: string
          created_by: string | null
          entity_id: string
          entity_type: string
          id: string
          note: string
        }
        SetofOptions: {
          from: "*"
          to: "internal_notes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_adjust_stock: {
        Args: {
          p_delta: number
          p_kind: string
          p_product_id: string
          p_reason: string
        }
        Returns: Json
      }
      admin_anonymize_user: {
        Args: {
          p_confirm_phrase: string
          p_dry_run?: boolean
          p_request_id: string
        }
        Returns: Json
      }
      admin_cancel_order: {
        Args: { p_order_id: string; p_reason: string; p_refund?: boolean }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_confirm_delivery: {
        Args: {
          p_date: string
          p_note?: string
          p_order_id: string
          p_window: string
        }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_delete_category: { Args: { p_id: string }; Returns: undefined }
      admin_delete_product: { Args: { p_id: string }; Returns: undefined }
      admin_export_user_data: { Args: { p_request_id: string }; Returns: Json }
      admin_extend_warranty: {
        Args: {
          p_new_end_date: string
          p_reason: string
          p_warranty_id: string
        }
        Returns: {
          created_at: string
          end_date: string
          id: string
          order_id: string | null
          product_id: string | null
          serial_number: string
          start_date: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "warranties"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_handle_privacy_request: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          note: string | null
          status: string
          type: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "privacy_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_list_users: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_search?: string
        }
        Returns: {
          anonymized_at: string
          company_name: string
          created_at: string
          email: string
          email_confirmed_at: string
          full_name: string
          has_verified_mfa: boolean
          id: string
          job_title: string
          last_sign_in_at: string
          phone: string
          role: Database["public"]["Enums"]["user_role"]
          total_count: number
        }[]
      }
      admin_mark_refunded: {
        Args: { p_amount: number; p_note: string; p_order_id: string }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_propose_estimate: {
        Args: {
          p_amount: number
          p_note?: string
          p_ticket_id: string
          p_valid_until?: string
        }
        Returns: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        SetofOptions: {
          from: "*"
          to: "service_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_quote_rfq: {
        Args: {
          p_adjustments?: Json
          p_items: Json
          p_note?: string
          p_rfq_id: string
          p_valid_until?: string
        }
        Returns: {
          city: string
          company_name: string
          company_npwp: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role: string | null
          created_at: string
          delivery_address: string
          documents: NonNullable<Json>
          duration_days: number
          id: string
          is_outside_jabodetabek: boolean
          notes: string | null
          quote_valid_until: string | null
          quote_version: number
          quoted_total: number | null
          rfq_number: string
          start_date: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rfq"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_register_order_warranties: {
        Args: { p_order_id: string; p_units: Json }
        Returns: {
          created_at: string
          end_date: string
          id: string
          order_id: string | null
          product_id: string | null
          serial_number: string
          start_date: string
          status: string
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "warranties"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_remove_post: { Args: { p_id: string }; Returns: boolean }
      admin_reply_ticket: {
        Args: {
          p_is_internal?: boolean
          p_message: string
          p_ticket_id: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          is_internal: boolean
          note: string
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_id: string
        }
        SetofOptions: {
          from: "*"
          to: "ticket_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_report_overview: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      admin_report_service: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      admin_report_timeseries: {
        Args: {
          p_bucket?: string
          p_from: string
          p_metric: string
          p_to: string
        }
        Returns: {
          bucket_date: string
          value: number
        }[]
      }
      admin_report_top_products: {
        Args: { p_from: string; p_limit?: number; p_to: string }
        Returns: {
          name: string
          product_id: string
          revenue: number
          units_sold: number
        }[]
      }
      admin_set_message_status: {
        Args: { p_id: string; p_status: string }
        Returns: {
          client_hash: string
          company: string | null
          created_at: string
          email: string
          id: string
          locale: string
          message: string
          name: string
          phone: string | null
          status: string
          subject: string
        }
        SetofOptions: {
          from: "*"
          to: "contact_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_rfq_status: {
        Args: {
          p_note?: string
          p_rfq_id: string
          p_to_status: Database["public"]["Enums"]["rfq_status"]
        }
        Returns: {
          city: string
          company_name: string
          company_npwp: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role: string | null
          created_at: string
          delivery_address: string
          documents: NonNullable<Json>
          duration_days: number
          id: string
          is_outside_jabodetabek: boolean
          notes: string | null
          quote_valid_until: string | null
          quote_version: number
          quoted_total: number | null
          rfq_number: string
          start_date: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rfq"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_setting: {
        Args: { p_key: string; p_value: Json }
        Returns: {
          description: string | null
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "app_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_ticket_status: {
        Args: {
          p_note?: string
          p_ticket_id: string
          p_to_status: Database["public"]["Enums"]["ticket_status"]
        }
        Returns: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        SetofOptions: {
          from: "*"
          to: "service_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_user_role: {
        Args: {
          p_reason: string
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: {
          anonymized_at: string | null
          company_name: string | null
          created_at: string
          full_name: string
          id: string
          job_title: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_warranty_status: {
        Args: { p_reason: string; p_status: string; p_warranty_id: string }
        Returns: {
          created_at: string
          end_date: string
          id: string
          order_id: string | null
          product_id: string | null
          serial_number: string
          start_date: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "warranties"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_zone_active: {
        Args: { p_active: boolean; p_id: string }
        Returns: {
          base_fee: number
          city: string
          created_at: string
          display_label: string | null
          district: string
          eta_days_max: number
          eta_days_min: number
          id: string
          is_active: boolean
          latitude: number | null
          longitude: number | null
          per_km_fee: number | null
          province: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "delivery_zones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_update_order_status: {
        Args: {
          p_courier?: string
          p_note?: string
          p_order_id: string
          p_to_status: Database["public"]["Enums"]["order_status"]
          p_tracking?: string
        }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_upsert_category: {
        Args: {
          p_id?: string
          p_is_active?: boolean
          p_name?: string
          p_parent_id?: string
          p_slug?: string
          p_sort_order?: number
        }
        Returns: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_upsert_delivery_zone: {
        Args: { p: Json }
        Returns: {
          base_fee: number
          city: string
          created_at: string
          display_label: string | null
          district: string
          eta_days_max: number
          eta_days_min: number
          id: string
          is_active: boolean
          latitude: number | null
          longitude: number | null
          per_km_fee: number | null
          province: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "delivery_zones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_upsert_post: {
        Args: { p: Json }
        Returns: {
          author_id: string | null
          content_md: string
          cover_image_path: string | null
          created_at: string
          excerpt: string
          id: string
          locale: string
          published_at: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "posts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_upsert_product: {
        Args: { p: Json }
        Returns: {
          brand: string
          category_id: string | null
          created_at: string
          description: string | null
          id: string
          images: string[]
          is_active: boolean
          is_for_rent: boolean
          is_for_sale: boolean
          name: string
          sale_price: number | null
          slug: string
          specs: NonNullable<Json>
          stock_sale: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_verify_payment: {
        Args: {
          p_approve: boolean
          p_note?: string
          p_order_id: string
          p_received_amount?: number
        }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_order: {
        Args: { p_note?: string; p_order_id: string }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_rfq: {
        Args: { p_note?: string; p_rfq_id: string }
        Returns: {
          city: string
          company_name: string
          company_npwp: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role: string | null
          created_at: string
          delivery_address: string
          documents: NonNullable<Json>
          duration_days: number
          id: string
          is_outside_jabodetabek: boolean
          notes: string | null
          quote_valid_until: string | null
          quote_version: number
          quoted_total: number | null
          rfq_number: string
          start_date: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rfq"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_service_ticket: {
        Args: { p_note?: string; p_ticket_id: string }
        Returns: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        SetofOptions: {
          from: "*"
          to: "service_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_warranty_by_serial:
        | { Args: { p_client_hash: string; p_serial: string }; Returns: Json }
        | {
            Args: { p_serial_number: string }
            Returns: {
              end_date: string
              is_valid: boolean
              serial_number: string
              status: string
            }[]
          }
      cleanup_old_warranty_lookups: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      create_order: {
        Args: { p_address_id: string; p_items: Json; p_note?: string }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_privacy_request: {
        Args: { p_note?: string; p_type: string }
        Returns: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          note: string | null
          status: string
          type: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "privacy_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_service_ticket: {
        Args: {
          p_address_id?: string
          p_brand: string
          p_category?: Database["public"]["Enums"]["service_issue_category"]
          p_contact_name?: string
          p_contact_phone?: string
          p_device_type: string
          p_issue_description?: string
          p_model?: string
          p_pickup_method?: string
          p_preferred_date?: string
          p_rfq_id?: string
          p_serial_number?: string
          p_ticket_type: string
          p_warranty_id?: string
        }
        Returns: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        SetofOptions: {
          from: "*"
          to: "service_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      expire_own_stale_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      expire_stale_orders: { Args: Record<PropertyKey, never>; Returns: number }
      expire_stale_quotes: { Args: Record<PropertyKey, never>; Returns: number }
      generate_order_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_rfq_number: { Args: Record<PropertyKey, never>; Returns: string }
      generate_ticket_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_commerce_public: { Args: Record<PropertyKey, never>; Returns: Json }
      get_payment_instructions: { Args: { p_order_id: string }; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      link_warranty_to_account: {
        Args: { p_order_number: string; p_serial: string }
        Returns: Json
      }
      log_admin_action: {
        Args: {
          p_action: string
          p_after?: Json
          p_before?: Json
          p_entity_id: string
          p_entity_type: string
          p_summary: string
        }
        Returns: undefined
      }
      reconcile_sale_stock: {
        Args: Record<PropertyKey, never>
        Returns: {
          diff: number
          ledger_total: number
          product_id: string
          slug: string
          stock_sale: number
        }[]
      }
      respond_service_estimate: {
        Args: { p_approve: boolean; p_ticket_id: string }
        Returns: {
          address_id: string | null
          brand: string
          category: Database["public"]["Enums"]["service_issue_category"]
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          device_type: string
          diagnosis_summary: string | null
          estimate_note: string | null
          estimate_status: string
          estimate_valid_until: string | null
          estimated_cost: number | null
          id: string
          images: string[]
          issue_description: string
          model: string | null
          photos: string[]
          pickup_method: string
          preferred_date: string | null
          rfq_id: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: string
          ticket_type: string
          updated_at: string
          user_id: string
          warranty_id: string | null
          warranty_status_at_submission: string | null
        }
        SetofOptions: {
          from: "*"
          to: "service_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      respond_to_quote: {
        Args: { p_accept: boolean; p_note?: string; p_rfq_id: string }
        Returns: {
          city: string
          company_name: string
          company_npwp: string | null
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role: string | null
          created_at: string
          delivery_address: string
          documents: NonNullable<Json>
          duration_days: number
          id: string
          is_outside_jabodetabek: boolean
          notes: string | null
          quote_valid_until: string | null
          quote_version: number
          quoted_total: number | null
          rfq_number: string
          start_date: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rfq"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_delivery_preference: {
        Args: { p_date: string; p_order_id: string; p_window: string }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_contact_message: {
        Args: {
          p_client_hash?: string
          p_company?: string
          p_email: string
          p_locale?: string
          p_message?: string
          p_name: string
          p_phone?: string
          p_subject?: string
        }
        Returns: Json
      }
      submit_payment_proof: {
        Args: { p_order_id: string; p_path: string }
        Returns: {
          address_id: string | null
          address_snapshot: Json | null
          confirmed_delivery_date: string | null
          confirmed_delivery_window: string | null
          courier_name: string | null
          created_at: string
          customer_note: string | null
          delivered_at: string | null
          delivery_confirmed_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          order_number: string
          paid_amount: number | null
          paid_at: string | null
          payment_code: number | null
          payment_proof_path: string | null
          payment_status: string
          preferred_delivery_date: string | null
          preferred_delivery_window: string | null
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          tracking_number: string | null
          updated_at: string
          user_id: string
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      order_status:
        | "pending"
        | "paid"
        | "processing"
        | "shipped"
        | "delivered"
        | "cancelled"
        | "refunded"
      rfq_status:
        | "draft"
        | "submitted"
        | "quoted"
        | "negotiating"
        | "accepted"
        | "rejected"
        | "cancelled"
        | "expired"
      service_issue_category:
        | "tidak_menyala"
        | "layar"
        | "baterai_pengisian"
        | "kinerja_lambat"
        | "keyboard_touchpad"
        | "jaringan"
        | "kerusakan_fisik"
        | "lainnya"
      ticket_status:
        | "open"
        | "diagnosing"
        | "waiting_parts"
        | "repairing"
        | "done"
        | "closed"
        | "cancelled"
      user_role: "user" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      order_status: [
        "pending",
        "paid",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "refunded",
      ],
      rfq_status: [
        "draft",
        "submitted",
        "quoted",
        "negotiating",
        "accepted",
        "rejected",
        "cancelled",
        "expired",
      ],
      service_issue_category: [
        "tidak_menyala",
        "layar",
        "baterai_pengisian",
        "kinerja_lambat",
        "keyboard_touchpad",
        "jaringan",
        "kerusakan_fisik",
        "lainnya",
      ],
      ticket_status: [
        "open",
        "diagnosing",
        "waiting_parts",
        "repairing",
        "done",
        "closed",
        "cancelled",
      ],
      user_role: ["user", "admin"],
    },
  },
} as const
