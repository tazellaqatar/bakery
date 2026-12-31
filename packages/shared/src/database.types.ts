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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      box_sizes: {
        Row: {
          blurb: string | null
          name: string
          price: number
          size: number
        }
        ComputedFields: never
        Insert: {
          blurb?: string | null
          name: string
          price: number
          size: number
        }
        Update: {
          blurb?: string | null
          name?: string
          price?: number
          size?: number
        }
        Relationships: []
      }
      customer_addresses: {
        Row: {
          city: string
          created_at: string
          customer_id: string
          id: string
          instructions: string | null
          is_default: boolean
          label: string
          lat: number | null
          lng: number | null
          street: string
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          customer_id: string
          id?: string
          instructions?: string | null
          is_default?: boolean
          label?: string
          lat?: number | null
          lng?: number | null
          street: string
          zip?: string | null
        }
        Update: {
          city?: string
          created_at?: string
          customer_id?: string
          id?: string
          instructions?: string | null
          is_default?: boolean
          label?: string
          lat?: number | null
          lng?: number | null
          street?: string
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_addresses_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          avatar: string | null
          created_at: string
          email: string
          id: string
          joined_at: string
          name: string
          phone: string | null
          points: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          created_at?: string
          email: string
          id?: string
          joined_at?: string
          name: string
          phone?: string | null
          points?: number
          updated_at?: string
        }
        Update: {
          avatar?: string | null
          created_at?: string
          email?: string
          id?: string
          joined_at?: string
          name?: string
          phone?: string | null
          points?: number
          updated_at?: string
        }
        Relationships: []
      }
      deleted_orders: {
        Row: {
          code: string | null
          deleted_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          deleted_at?: string
          id: string
        }
        Update: {
          code?: string | null
          deleted_at?: string
          id?: string
        }
        Relationships: []
      }
      flavors: {
        Row: {
          allergens: string[]
          available: boolean
          description: string
          format_details: Json
          id: string
          image: string | null
          name: string
          sort_order: number
          tagline: string
          tint: string | null
        }
        ComputedFields: never
        Insert: {
          allergens?: string[]
          available?: boolean
          description: string
          format_details?: Json
          id: string
          image?: string | null
          name: string
          sort_order?: number
          tagline: string
          tint?: string | null
        }
        Update: {
          allergens?: string[]
          available?: boolean
          description?: string
          format_details?: Json
          id?: string
          image?: string | null
          name?: string
          sort_order?: number
          tagline?: string
          tint?: string | null
        }
        Relationships: []
      }
      formats: {
        Row: {
          available: boolean
          id: string
          label: string
          plural: string
          short: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          id: string
          label: string
          plural: string
          short: string
          sort_order?: number
        }
        Update: {
          available?: boolean
          id?: string
          label?: string
          plural?: string
          short?: string
          sort_order?: number
        }
        Relationships: []
      }
      order_items: {
        Row: {
          flavor_id: string
          format_id: string
          id: number
          order_id: string
          slot_index: number
        }
        ComputedFields: never
        Insert: {
          flavor_id: string
          format_id: string
          id?: never
          order_id: string
          slot_index: number
        }
        Update: {
          flavor_id?: string
          format_id?: string
          id?: never
          order_id?: string
          slot_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_flavor_id_fkey"
            columns: ["flavor_id"]
            isOneToOne: false
            referencedRelation: "flavors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_format_id_fkey"
            columns: ["format_id"]
            isOneToOne: false
            referencedRelation: "formats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          box_size: number
          code: string
          contact: string
          created_at: string
          customer_id: string | null
          day: string
          delivery_fee: number
          delivery_lat: number | null
          delivery_lng: number | null
          driver: string | null
          fulfillment: string
          fulfillment_date: string | null
          id: string
          name: string
          note: string | null
          origin: string
          payment_id: string | null
          payment_method: string
          payment_status: string
          payment_url: string | null
          price: number
          production_cash_cents: number
          production_counted_at: string | null
          production_earnings_cents: number
          production_pieces: number
          reward: boolean
          shipday_error: string | null
          shipday_order_id: string | null
          shipday_pushed_at: string | null
          shipday_status: string | null
          status: string
          suburb: string | null
          time_window: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          box_size: number
          code: string
          contact: string
          created_at?: string
          customer_id?: string | null
          day: string
          delivery_fee?: number
          delivery_lat?: number | null
          delivery_lng?: number | null
          driver?: string | null
          fulfillment: string
          fulfillment_date?: string | null
          id: string
          name: string
          note?: string | null
          origin?: string
          payment_id?: string | null
          payment_method?: string
          payment_status?: string
          payment_url?: string | null
          price: number
          production_cash_cents?: number
          production_counted_at?: string | null
          production_earnings_cents?: number
          production_pieces?: number
          reward?: boolean
          shipday_error?: string | null
          shipday_order_id?: string | null
          shipday_pushed_at?: string | null
          shipday_status?: string | null
          status?: string
          suburb?: string | null
          time_window: string
          updated_at?: string
        }
        Update: {
          box_size?: number
          code?: string
          contact?: string
          created_at?: string
          customer_id?: string | null
          day?: string
          delivery_fee?: number
          delivery_lat?: number | null
          delivery_lng?: number | null
          driver?: string | null
          fulfillment?: string
          fulfillment_date?: string | null
          id?: string
          name?: string
          note?: string | null
          origin?: string
          payment_id?: string | null
          payment_method?: string
          payment_status?: string
          payment_url?: string | null
          price?: number
          production_cash_cents?: number
          production_counted_at?: string | null
          production_earnings_cents?: number
          production_pieces?: number
          reward?: boolean
          shipday_error?: string | null
          shipday_order_id?: string | null
          shipday_pushed_at?: string | null
          shipday_status?: string | null
          status?: string
          suburb?: string | null
          time_window?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_box_size_fkey"
            columns: ["box_size"]
            isOneToOne: false
            referencedRelation: "box_sizes"
            referencedColumns: ["size"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_payouts: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          note: string | null
          paid_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          note?: string | null
          paid_at: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          note?: string | null
          paid_at?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          currency_iso: string
          id: number
          mode: string
          myfatoorah_api_key: string | null
          shipday_api_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          currency_iso?: string
          id?: number
          mode?: string
          myfatoorah_api_key?: string | null
          shipday_api_key?: string | null
          updated_at?: string
        }
        Update: {
          currency_iso?: string
          id?: number
          mode?: string
          myfatoorah_api_key?: string | null
          shipday_api_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      phone_otps: {
        Row: {
          attempts: number
          code: string
          consumed_at: string | null
          created_at: string
          email: string | null
          expires_at: string
          id: string
          mode: string
          name: string | null
          phone: string
          send_error: string | null
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code: string
          consumed_at?: string | null
          created_at?: string
          email?: string | null
          expires_at: string
          id?: string
          mode?: string
          name?: string | null
          phone: string
          send_error?: string | null
          sent_at?: string | null
        }
        Update: {
          attempts?: number
          code?: string
          consumed_at?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          mode?: string
          name?: string | null
          phone?: string
          send_error?: string | null
          sent_at?: string | null
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          customer_id: string | null
          email: string
          id: string
          platform: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          email: string
          id?: string
          platform?: string
          token: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          email?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          active_order_days: number[]
          auto_assign_driver: boolean
          delivery_fee_cents: number
          delivery_radius_km: number
          drivers: Json
          id: number
          kitchen_passcode: string
          kitchen_whatsapp: string
          last_order_time: string
          partner_passcode: string
          partner_rate_cinnamon_roll_cents: number
          partner_rate_cookie_cents: number
          partner_rate_pudding_cents: number
          partner_shop_address: string
          partner_shop_lat: number | null
          partner_shop_lng: number | null
          partner_shop_name: string
          partner_shop_phone: string
          shipday_auto_push: boolean
          shop_address: string
          shop_lat: number
          shop_lng: number
          shop_name: string
          shop_phone: string
          slot_print_times: Json
          staff_passcode: string
          taking_orders: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_order_days?: number[]
          auto_assign_driver?: boolean
          delivery_fee_cents?: number
          delivery_radius_km?: number
          drivers?: Json
          id?: number
          kitchen_passcode?: string
          kitchen_whatsapp?: string
          last_order_time?: string
          partner_passcode?: string
          partner_rate_cinnamon_roll_cents?: number
          partner_rate_cookie_cents?: number
          partner_rate_pudding_cents?: number
          partner_shop_address?: string
          partner_shop_lat?: number | null
          partner_shop_lng?: number | null
          partner_shop_name?: string
          partner_shop_phone?: string
          shipday_auto_push?: boolean
          shop_address?: string
          shop_lat?: number
          shop_lng?: number
          shop_name?: string
          shop_phone?: string
          slot_print_times?: Json
          staff_passcode?: string
          taking_orders?: boolean
          updated_at?: string
        }
        Update: {
          active_order_days?: number[]
          auto_assign_driver?: boolean
          delivery_fee_cents?: number
          delivery_radius_km?: number
          drivers?: Json
          id?: number
          kitchen_passcode?: string
          kitchen_whatsapp?: string
          last_order_time?: string
          partner_passcode?: string
          partner_rate_cinnamon_roll_cents?: number
          partner_rate_cookie_cents?: number
          partner_rate_pudding_cents?: number
          partner_shop_address?: string
          partner_shop_lat?: number | null
          partner_shop_lng?: number | null
          partner_shop_name?: string
          partner_shop_phone?: string
          shipday_auto_push?: boolean
          shop_address?: string
          shop_lat?: number
          shop_lng?: number
          shop_name?: string
          shop_phone?: string
          slot_print_times?: Json
          staff_passcode?: string
          taking_orders?: boolean
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
