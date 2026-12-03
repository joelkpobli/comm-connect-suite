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
      ai_token_transactions: {
        Row: {
          created_at: string
          id: string
          kind: string
          reason: string
          reference: string
          tokens: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          reason: string
          reference: string
          tokens: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          reason?: string
          reference?: string
          tokens?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_token_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_time_transactions: {
        Row: {
          created_at: string
          id: string
          kind: string
          reason: string
          reference: string
          seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          reason: string
          reference: string
          seconds: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          reason?: string
          reference?: string
          seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_time_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      balance_validity: {
        Row: {
          audio_until: string | null
          credits_until: string | null
          tokens_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_until?: string | null
          credits_until?: string | null
          tokens_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          audio_until?: string | null
          credits_until?: string | null
          tokens_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_validity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          reason: string
          reference: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          kind: string
          reason: string
          reference: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          reason?: string
          reference?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_modules: {
        Row: {
          active: boolean
          message: string
          module: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          message?: string
          module: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          message?: string
          module?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          ui_locale: string
          updated_at: string
          voice_language: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          ui_locale?: string
          updated_at?: string
          voice_language?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          ui_locale?: string
          updated_at?: string
          voice_language?: string
        }
        Relationships: []
      }
      provider_usage_events: {
        Row: {
          cost_usd: number
          created_at: string
          error: string | null
          id: string
          kind: string
          provider: string
          status: string
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          provider: string
          status: string
        }
        Update: {
          cost_usd?: number
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          provider?: string
          status?: string
        }
        Relationships: []
      }
      studio_transactions: {
        Row: {
          created_at: string
          id: string
          reason: string
          reference: string
          seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reference: string
          seconds: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reference?: string
          seconds?: number
          user_id?: string
        }
        Relationships: []
      }
      studio_wallets: {
        Row: {
          created_at: string
          expires_at: string | null
          seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_notices: {
        Row: {
          created_at: string
          id: string
          message: string
          read_at: string | null
          severity: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read_at?: string | null
          severity?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read_at?: string | null
          severity?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      expire_balances: { Args: { p_user_id: string }; Returns: undefined }
      extend_validity: {
        Args: { p_days: number; p_target: string; p_user_id: string }
        Returns: string
      }
      get_ai_token_balance: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_audio_seconds: { Args: Record<PropertyKey, never>; Returns: number }
      get_credit_snapshot: { Args: Record<PropertyKey, never>; Returns: Json }
      get_credit_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          consumed: number
          received: number
        }[]
      }
      get_studio_account: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          seconds: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      post_ai_token_operation: {
        Args: {
          p_kind: string
          p_reason: string
          p_reference: string
          p_tokens: number
          p_user_id: string
        }
        Returns: string
      }
      post_audio_operation: {
        Args: {
          p_kind: string
          p_reason: string
          p_reference: string
          p_seconds: number
          p_user_id: string
        }
        Returns: string
      }
      post_credit_operation: {
        Args: {
          p_amount: number
          p_kind: string
          p_reason: string
          p_reference: string
          p_user_id: string
        }
        Returns: string
      }
      post_studio_operation: {
        Args: {
          p_days?: number
          p_reason: string
          p_reference: string
          p_seconds: number
          p_user_id: string
        }
        Returns: number
      }
      studio_hours_ready: { Args: Record<PropertyKey, never>; Returns: boolean }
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
