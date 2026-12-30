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
      affiliate_commissions: {
        Row: {
          affiliate_user_id: string
          base_xof: number
          commission_xof: number
          created_at: string
          id: string
          item_id: string
          reference: string
          referred_user_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_user_id: string
          base_xof: number
          commission_xof: number
          created_at?: string
          id?: string
          item_id: string
          reference: string
          referred_user_id: string
        }
        Update: {
          affiliate_user_id?: string
          base_xof?: number
          commission_xof?: number
          created_at?: string
          id?: string
          item_id?: string
          reference?: string
          referred_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_user_id_fkey"
            columns: ["affiliate_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_payouts: {
        Row: {
          account: string
          affiliate_user_id: string
          amount_xof: number
          created_at: string
          id: string
          method: string
          note: string | null
          settled_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          account: string
          affiliate_user_id: string
          amount_xof: number
          created_at?: string
          id?: string
          method: string
          note?: string | null
          settled_at?: string | null
          status?: string
        }
        Update: {
          account?: string
          affiliate_user_id?: string
          amount_xof?: number
          created_at?: string
          id?: string
          method?: string
          note?: string | null
          settled_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_payouts_affiliate_user_id_fkey"
            columns: ["affiliate_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          channels: string
          code: string
          country: string
          created_at: string
          full_name: string
          payout_account: string
          payout_details: NonNullable<Json>
          payout_method: string
          review_note: string | null
          reviewed_at: string | null
          status: string
          strategy: string
          updated_at: string
          user_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          channels: string
          code: string
          country: string
          created_at?: string
          full_name: string
          payout_account: string
          payout_details?: NonNullable<Json>
          payout_method: string
          review_note?: string | null
          reviewed_at?: string | null
          status?: string
          strategy: string
          updated_at?: string
          user_id: string
          whatsapp: string
        }
        Update: {
          channels?: string
          code?: string
          country?: string
          created_at?: string
          full_name?: string
          payout_account?: string
          payout_details?: NonNullable<Json>
          payout_method?: string
          review_note?: string | null
          reviewed_at?: string | null
          status?: string
          strategy?: string
          updated_at?: string
          user_id?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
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
      assistant_usage: {
        Row: {
          bucket: string
          day: string
          used: number
        }
        ComputedFields: never
        Insert: {
          bucket: string
          day?: string
          used?: number
        }
        Update: {
          bucket?: string
          day?: string
          used?: number
        }
        Relationships: []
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
      gpu_sessions: {
        Row: {
          assigned_at: string | null
          created_at: string
          end_reason: string | null
          ended_at: string | null
          id: string
          last_seen_at: string
          started_at: string | null
          status: string
          user_id: string
          worker_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          created_at?: string
          end_reason?: string | null
          ended_at?: string | null
          id: string
          last_seen_at?: string
          started_at?: string | null
          status?: string
          user_id: string
          worker_id?: string | null
        }
        Update: {
          assigned_at?: string | null
          created_at?: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          last_seen_at?: string
          started_at?: string | null
          status?: string
          user_id?: string
          worker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gpu_sessions_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "gpu_workers"
            referencedColumns: ["id"]
          },
        ]
      }
      gpu_settings: {
        Row: {
          capacity_per_worker: number
          id: boolean
          idle_seconds: number
          max_workers: number
          on_demand_create: boolean
          sweep_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity_per_worker?: number
          id?: boolean
          idle_seconds?: number
          max_workers?: number
          on_demand_create?: boolean
          sweep_token?: string
          updated_at?: string
        }
        Update: {
          capacity_per_worker?: number
          id?: boolean
          idle_seconds?: number
          max_workers?: number
          on_demand_create?: boolean
          sweep_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      gpu_workers: {
        Row: {
          capacity: number
          created_at: string
          error: string | null
          id: string
          idle_since: string | null
          managed: boolean
          pod_id: string | null
          ready_at: string | null
          shutdown_attempt_at: string | null
          status: string
          stopped_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          error?: string | null
          id?: string
          idle_since?: string | null
          managed?: boolean
          pod_id?: string | null
          ready_at?: string | null
          shutdown_attempt_at?: string | null
          status?: string
          stopped_at?: string | null
          url?: string | null
        }
        Update: {
          capacity?: number
          created_at?: string
          error?: string | null
          id?: string
          idle_since?: string | null
          managed?: boolean
          pod_id?: string | null
          ready_at?: string | null
          shutdown_attempt_at?: string | null
          status?: string
          stopped_at?: string | null
          url?: string | null
        }
        Relationships: []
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
      marketing_email_sends: {
        Row: {
          campaign: string
          created_at: string
          id: string
          provider_id: string | null
          status: string
          step: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign: string
          created_at?: string
          id?: string
          provider_id?: string | null
          status?: string
          step: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign?: string
          created_at?: string
          id?: string
          provider_id?: string | null
          status?: string
          step?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      marketing_unsubscribes: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      member_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          kind: string
          locale: string
          rating: number | null
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          kind: string
          locale?: string
          rating?: number | null
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          kind?: string
          locale?: string
          rating?: number | null
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      motion_transfer_jobs: {
        Row: {
          alpha_url: string | null
          cost: number
          created_at: string
          failure: string | null
          id: string
          input: NonNullable<Json>
          mode: string
          people: number
          provider_id: string | null
          refunded: boolean
          result_url: string | null
          seconds: number
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alpha_url?: string | null
          cost: number
          created_at?: string
          failure?: string | null
          id: string
          input: NonNullable<Json>
          mode: string
          people: number
          provider_id?: string | null
          refunded?: boolean
          result_url?: string | null
          seconds: number
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alpha_url?: string | null
          cost?: number
          created_at?: string
          failure?: string | null
          id?: string
          input?: NonNullable<Json>
          mode?: string
          people?: number
          provider_id?: string | null
          refunded?: boolean
          result_url?: string | null
          seconds?: number
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "motion_transfer_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_checkouts: {
        Row: {
          amount_xof: number
          created_at: string
          id: string
          item_id: string
          paid_at: string | null
          provider: string
          session_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_xof: number
          created_at?: string
          id?: string
          item_id: string
          paid_at?: string | null
          provider: string
          session_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_xof?: number
          created_at?: string
          id?: string
          item_id?: string
          paid_at?: string | null
          provider?: string
          session_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_choice: string
          avatar_path: string | null
          created_at: string
          display_name: string | null
          id: string
          ui_locale: string
          updated_at: string
          voice_language: string
          whatsapp_number: string | null
          whatsapp_prompt_dismissed_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_choice?: string
          avatar_path?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          ui_locale?: string
          updated_at?: string
          voice_language?: string
          whatsapp_number?: string | null
          whatsapp_prompt_dismissed_at?: string | null
        }
        Update: {
          avatar_choice?: string
          avatar_path?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          ui_locale?: string
          updated_at?: string
          voice_language?: string
          whatsapp_number?: string | null
          whatsapp_prompt_dismissed_at?: string | null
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
      referrals: {
        Row: {
          affiliate_user_id: string
          created_at: string
          referred_user_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_user_id: string
          created_at?: string
          referred_user_id: string
        }
        Update: {
          affiliate_user_id?: string
          created_at?: string
          referred_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_affiliate_user_id_fkey"
            columns: ["affiliate_user_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_pass_grants: {
        Row: {
          created_at: string
          days: number
          kind: string
          reference: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days: number
          kind: string
          reference: string
          user_id: string
        }
        Update: {
          created_at?: string
          days?: number
          kind?: string
          reference?: string
          user_id?: string
        }
        Relationships: []
      }
      stream_passes: {
        Row: {
          created_at: string
          live_until: string | null
          replay_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          live_until?: string | null
          replay_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          live_until?: string | null
          replay_until?: string | null
          updated_at?: string
          user_id?: string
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
      support_tickets: {
        Row: {
          contact: string
          created_at: string
          handled: boolean
          id: string
          locale: string
          message: string
          page: string | null
          transcript: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          contact: string
          created_at?: string
          handled?: boolean
          id?: string
          locale?: string
          message: string
          page?: string | null
          transcript?: NonNullable<Json>
        }
        Update: {
          contact?: string
          created_at?: string
          handled?: boolean
          id?: string
          locale?: string
          message?: string
          page?: string | null
          transcript?: NonNullable<Json>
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
      user_voices: {
        Row: {
          created_at: string
          last_used_at: string
          status: string
          user_id: string
          voice_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_used_at?: string
          status?: string
          user_id: string
          voice_id: string
        }
        Update: {
          created_at?: string
          last_used_at?: string
          status?: string
          user_id?: string
          voice_id?: string
        }
        Relationships: []
      }
      vidu_lives: {
        Row: {
          account: number
          billed_seconds: number | null
          caption_session: string | null
          client_secret: string | null
          close_reason: string | null
          conn_id: string
          created_at: string
          ended_at: string | null
          last_paid_at: string | null
          live_id: string
          mode: string
          paid_seconds: number
          session_id: string
          settled_at: string | null
          user_id: string
          voice_session: string | null
        }
        ComputedFields: never
        Insert: {
          account?: number
          billed_seconds?: number | null
          caption_session?: string | null
          client_secret?: string | null
          close_reason?: string | null
          conn_id: string
          created_at?: string
          ended_at?: string | null
          last_paid_at?: string | null
          live_id: string
          mode?: string
          paid_seconds?: number
          session_id: string
          settled_at?: string | null
          user_id: string
          voice_session?: string | null
        }
        Update: {
          account?: number
          billed_seconds?: number | null
          caption_session?: string | null
          client_secret?: string | null
          close_reason?: string | null
          conn_id?: string
          created_at?: string
          ended_at?: string | null
          last_paid_at?: string | null
          live_id?: string
          mode?: string
          paid_seconds?: number
          session_id?: string
          settled_at?: string | null
          user_id?: string
          voice_session?: string | null
        }
        Relationships: []
      }
      voice_import_lock: {
        Row: {
          expires_at: string
          id: boolean
          token: string | null
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          id?: boolean
          token?: string | null
        }
        Update: {
          expires_at?: string
          id?: boolean
          token?: string | null
        }
        Relationships: []
      }
      voice_trials: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_trials_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_purchase_validity: {
        Args: {
          p_days: number
          p_reference: string
          p_target: string
          p_user_id: string
        }
        Returns: string
      }
      assistant_take: {
        Args: { p_bucket: string; p_limit: number }
        Returns: boolean
      }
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
      get_stream_pass: {
        Args: Record<PropertyKey, never>
        Returns: {
          live_active: boolean
          live_until: string
          replay_active: boolean
          replay_until: string
        }[]
      }
      get_studio_account: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          seconds: number
        }[]
      }
      gpu_claim_session: {
        Args: { p_fixed_pods: number; p_session_id: string; p_user_id: string }
        Returns: Json
      }
      gpu_credit_balance: { Args: { p_user_id: string }; Returns: number }
      gpu_end_session: {
        Args: { p_reason: string; p_session_id: string; p_user_id: string }
        Returns: undefined
      }
      gpu_heartbeat: { Args: { p_user_id: string }; Returns: undefined }
      gpu_live_pods: { Args: Record<PropertyKey, never>; Returns: Json }
      gpu_pool_sweep: { Args: Record<PropertyKey, never>; Returns: undefined }
      gpu_reap: { Args: Record<PropertyKey, never>; Returns: Json }
      gpu_sweep_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      gpu_sweep_token_ok: { Args: { p_token: string }; Returns: boolean }
      gpu_worker_set: {
        Args: {
          p_error: string
          p_managed: boolean
          p_pod_id: string
          p_status: string
          p_url: string
          p_worker_id: string
        }
        Returns: undefined
      }
      grant_stream_pass: {
        Args: {
          p_days: number
          p_kind: string
          p_reference: string
          p_user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      motion_charge: {
        Args: { p_id: string; p_user_id: string }
        Returns: boolean
      }
      motion_refund: { Args: { p_id: string }; Returns: boolean }
      motion_sweep_tick: {
        Args: Record<PropertyKey, never>
        Returns: undefined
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
      vidu_paid: {
        Args: { p_seconds: number; p_user_id: string }
        Returns: undefined
      }
      vidu_sweep_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      voice_import_acquire: { Args: { p_token: string }; Returns: boolean }
      voice_import_release: { Args: { p_token: string }; Returns: undefined }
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
