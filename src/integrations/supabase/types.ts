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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_internal_config: {
        Row: {
          access_hash: string
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_hash: string
          id?: number
          updated_at?: string
        }
        Update: {
          access_hash?: string
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      ai_provider_credentials: {
        Row: {
          encrypted_key: string
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          encrypted_key: string
          provider: string
          updated_at?: string
        }
        Update: {
          encrypted_key?: string
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          created_at: string
          id: string
          name: string
          notes: string | null
          phone: string
          preferred_date: string
          preferred_time: string
          service: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          phone: string
          preferred_date: string
          preferred_time: string
          service?: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          preferred_date?: string
          preferred_time?: string
          service?: string
          status?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          access_token: string
          created_at: string
          id: string
          last_message: string | null
          last_message_at: string
          unread_for_admin: number
          visitor_name: string
          visitor_phone: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          created_at?: string
          id?: string
          last_message?: string | null
          last_message_at?: string
          unread_for_admin?: number
          visitor_name: string
          visitor_phone?: string | null
        }
        Update: {
          access_token?: string
          created_at?: string
          id?: string
          last_message?: string | null
          last_message_at?: string
          unread_for_admin?: number
          visitor_name?: string
          visitor_phone?: string | null
        }
        Relationships: []
      }
      lens_options: {
        Row: {
          code: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          price: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          price?: number
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          sort_order?: number
        }
        Relationships: []
      }
      order_notifications: {
        Row: {
          attempts: number
          channel: string
          claimed_at: string
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          claimed_at?: string
          created_at?: string
          id?: string
          last_error?: string | null
          order_id: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          channel?: string
          claimed_at?: string
          created_at?: string
          id?: string
          last_error?: string | null
          order_id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string
          city: string
          created_at: string
          customer_name: string
          delivery_fee: number
          email: string | null
          id: string
          items: NonNullable<Json>
          order_number: number
          payment_method: string
          payment_status: string
          phone: string
          prescription_notes: string | null
          prescription_path: string | null
          status: string
          status_updated_at: string
          subtotal: number
          total: number
          tracking_code: string
          transaction_ref: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          city: string
          created_at?: string
          customer_name: string
          delivery_fee?: number
          email?: string | null
          id?: string
          items?: NonNullable<Json>
          order_number?: number
          payment_method?: string
          payment_status?: string
          phone: string
          prescription_notes?: string | null
          prescription_path?: string | null
          status?: string
          status_updated_at?: string
          subtotal?: number
          total?: number
          tracking_code?: string
          transaction_ref?: string | null
          user_id?: string | null
        }
        Update: {
          address?: string
          city?: string
          created_at?: string
          customer_name?: string
          delivery_fee?: number
          email?: string | null
          id?: string
          items?: NonNullable<Json>
          order_number?: number
          payment_method?: string
          payment_status?: string
          phone?: string
          prescription_notes?: string | null
          prescription_path?: string | null
          status?: string
          status_updated_at?: string
          subtotal?: number
          total?: number
          tracking_code?: string
          transaction_ref?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          category: string
          created_at: string
          description: string
          frame_color: string
          frame_shape: string
          gender: string
          id: string
          image_path: string | null
          image_url: string | null
          is_active: boolean
          is_featured: boolean
          name: string
          old_price: number | null
          price: number
          stock: number
          try_on_image_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string
          frame_color?: string
          frame_shape?: string
          gender?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          name: string
          old_price?: number | null
          price?: number
          stock?: number
          try_on_image_path?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          frame_color?: string
          frame_shape?: string
          gender?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          name?: string
          old_price?: number | null
          price?: number
          stock?: number
          try_on_image_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          city: string | null
          comment: string
          created_at: string
          id: string
          is_approved: boolean
          name: string
          order_id: string | null
          product_id: string | null
          rating: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          comment: string
          created_at?: string
          id?: string
          is_approved?: boolean
          name: string
          order_id?: string | null
          product_id?: string | null
          rating: number
          user_id?: string | null
        }
        Update: {
          city?: string | null
          comment?: string
          created_at?: string
          id?: string
          is_approved?: boolean
          name?: string
          order_id?: string | null
          product_id?: string | null
          rating?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          account_title: string
          address: string
          ai_provider: string
          announcement: string
          blue_cut_price: number
          delivery_fee: number
          easypaisa_number: string
          email: string
          hero_image_path: string | null
          hero_subtitle: string
          hero_title: string
          id: number
          jazzcash_number: string
          opening_hours: string
          phone: string
          photochromic_price: number
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          account_title?: string
          address?: string
          ai_provider?: string
          announcement?: string
          blue_cut_price?: number
          delivery_fee?: number
          easypaisa_number?: string
          email?: string
          hero_image_path?: string | null
          hero_subtitle?: string
          hero_title?: string
          id?: number
          jazzcash_number?: string
          opening_hours?: string
          phone?: string
          photochromic_price?: number
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          account_title?: string
          address?: string
          ai_provider?: string
          announcement?: string
          blue_cut_price?: number
          delivery_fee?: number
          easypaisa_number?: string
          email?: string
          hero_image_path?: string | null
          hero_subtitle?: string
          hero_title?: string
          id?: number
          jazzcash_number?: string
          opening_hours?: string
          phone?: string
          photochromic_price?: number
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_order_notification: {
        Args: { _channel: string; _order_id: string; _tracking_code: string }
        Returns: Json
      }
      complete_order_notification: {
        Args: {
          _channel: string
          _error: string
          _order_id: string
          _success: boolean
          _tracking_code: string
        }
        Returns: undefined
      }
      get_visitor_messages: {
        Args: { _conversation_id: string; _token: string }
        Returns: {
          body: string
          created_at: string
          id: string
          sender: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_published_shop_image: { Args: { _path: string }; Returns: boolean }
      owner_ai_credential_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          provider: string
        }[]
      }
      place_order: {
        Args: {
          _address: string
          _city: string
          _customer_name: string
          _email: string
          _items: Json
          _payment_method: string
          _phone: string
          _prescription_notes: string
          _prescription_path: string
          _transaction_ref: string
        }
        Returns: Json
      }
      read_ai_credential: {
        Args: { _access_secret: string; _provider: string }
        Returns: string
      }
      remove_ai_credential: { Args: { _provider: string }; Returns: undefined }
      save_ai_credential: {
        Args: {
          _access_secret: string
          _encrypted_key: string
          _provider: string
        }
        Returns: undefined
      }
      send_visitor_message: {
        Args: { _conversation_id: string; _message: string; _token: string }
        Returns: undefined
      }
      start_conversation: {
        Args: { _message: string; _name: string; _phone: string }
        Returns: Json
      }
      submit_order_review: {
        Args: { _code: string; _comment: string; _rating: number }
        Returns: undefined
      }
      track_order: { Args: { _code: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
