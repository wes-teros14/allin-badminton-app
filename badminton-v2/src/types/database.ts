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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      announcer_clips: {
        Row: {
          key: string
          path: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          key: string
          path: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          key?: string
          path?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          content: string | null
          id: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content?: string | null
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string | null
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cheer_types: {
        Row: {
          emoji: string
          id: string
          is_active: boolean
          name: string
          slug: string
        }
        Insert: {
          emoji: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
        }
        Update: {
          emoji?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      cheers: {
        Row: {
          cheer_type_id: string
          created_at: string
          giver_id: string
          id: string
          match_id: string | null
          receiver_id: string
          session_id: string | null
        }
        Insert: {
          cheer_type_id: string
          created_at?: string
          giver_id: string
          id?: string
          match_id?: string | null
          receiver_id: string
          session_id?: string | null
        }
        Update: {
          cheer_type_id?: string
          created_at?: string
          giver_id?: string
          id?: string
          match_id?: string | null
          receiver_id?: string
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cheers_cheer_type_id_fkey"
            columns: ["cheer_type_id"]
            isOneToOne: false
            referencedRelation: "cheer_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cheers_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cheers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      generator_presets: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          settings: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          settings: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          settings?: Json
          updated_at?: string
        }
        Relationships: []
      }
      match_results: {
        Row: {
          completed_at: string
          game_number: number
          id: string
          match_id: string
          winning_pair_index: number
        }
        Insert: {
          completed_at?: string
          game_number?: number
          id?: string
          match_id: string
          winning_pair_index: number
        }
        Update: {
          completed_at?: string
          game_number?: number
          id?: string
          match_id?: string
          winning_pair_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_results_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          court_number: number | null
          created_at: string
          duration_seconds: number | null
          id: string
          queue_position: number
          session_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["match_status"]
          team1_player1_id: string
          team1_player2_id: string
          team2_player1_id: string
          team2_player2_id: string
        }
        Insert: {
          court_number?: number | null
          created_at?: string
          duration_seconds?: number | null
          id?: string
          queue_position: number
          session_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team1_player1_id: string
          team1_player2_id: string
          team2_player1_id: string
          team2_player2_id: string
        }
        Update: {
          court_number?: number | null
          created_at?: string
          duration_seconds?: number | null
          id?: string
          queue_position?: number
          session_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team1_player1_id?: string
          team1_player2_id?: string
          team2_player1_id?: string
          team2_player2_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      no_cheer_players: {
        Row: {
          added_at: string
          added_by: string | null
          player_id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          player_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          player_id?: string
        }
        Relationships: []
      }
      payment_notes: {
        Row: {
          note: string
          registration_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          note: string
          registration_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          note?: string
          registration_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read_at: string | null
          related_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          related_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          related_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_finance_notes: {
        Row: {
          personal_share_note: string
          session_id: string
          updated_at: string
        }
        Insert: {
          personal_share_note: string
          session_id: string
          updated_at?: string
        }
        Update: {
          personal_share_note?: string
          session_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      cheer_later_players: {
        Row: {
          added_at: string
          added_by: string | null
          player_id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          player_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          player_id?: string
        }
        Relationships: []
      }
      payment_exempt_players: {
        Row: {
          added_at: string
          added_by: string | null
          player_id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          player_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          player_id?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          id: number
          phone_number: string | null
          qr_code_url: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: number
          phone_number?: string | null
          qr_code_url?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          phone_number?: string | null
          qr_code_url?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      player_cheer_stats: {
        Row: {
          cheers_given: number
          cheers_received: number
          defense_received: number
          good_sport_received: number
          great_teammate_received: number
          movement_received: number
          offense_received: number
          player_id: string
          solid_effort_received: number
          technique_received: number
          updated_at: string
        }
        Insert: {
          cheers_given?: number
          cheers_received?: number
          defense_received?: number
          good_sport_received?: number
          great_teammate_received?: number
          movement_received?: number
          offense_received?: number
          player_id: string
          solid_effort_received?: number
          technique_received?: number
          updated_at?: string
        }
        Update: {
          cheers_given?: number
          cheers_received?: number
          defense_received?: number
          good_sport_received?: number
          great_teammate_received?: number
          movement_received?: number
          offense_received?: number
          player_id?: string
          solid_effort_received?: number
          technique_received?: number
          updated_at?: string
        }
        Relationships: []
      }
      player_pair_stats: {
        Row: {
          losses_against: number
          other_player_id: string
          player_id: string
          updated_at: string
          wins_together: number
        }
        Insert: {
          losses_against?: number
          other_player_id: string
          player_id: string
          updated_at?: string
          wins_together?: number
        }
        Update: {
          losses_against?: number
          other_player_id?: string
          player_id?: string
          updated_at?: string
          wins_together?: number
        }
        Relationships: []
      }
      player_stats: {
        Row: {
          games_played: number
          player_id: string
          sessions_attended: number
          updated_at: string
          wins: number
        }
        Insert: {
          games_played?: number
          player_id: string
          sessions_attended?: number
          updated_at?: string
          wins?: number
        }
        Update: {
          games_played?: number
          player_id?: string
          sessions_attended?: number
          updated_at?: string
          wins?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          gender: string | null
          id: string
          is_active: boolean
          is_guest: boolean
          level: number | null
          name_slug: string
          nickname: string | null
          role: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          gender?: string | null
          id: string
          is_active?: boolean
          is_guest?: boolean
          level?: number | null
          name_slug: string
          nickname?: string | null
          role?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean
          is_guest?: boolean
          level?: number | null
          name_slug?: string
          nickname?: string | null
          role?: string
        }
        Relationships: []
      }
      session_invitations: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          max_players: number | null
          session_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_players?: number | null
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_players?: number | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_invitations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_photos: {
        Row: {
          by_admin: boolean
          caption: string | null
          created_at: string
          height: number | null
          id: string
          player_id: string
          ready: boolean
          session_id: string
          updated_at: string
          version: number
          width: number | null
        }
        Insert: {
          caption?: string | null
          id?: string
          player_id: string
          session_id: string
        }
        Update: {
          caption?: string | null
          height?: number | null
          ready?: boolean
          version?: number
          width?: number | null
        }
        Relationships: []
      }
      session_registrations: {
        Row: {
          gender: string | null
          id: string
          level: number | null
          paid: boolean
          payment_exempt: boolean
          player_id: string
          registered_at: string
          session_id: string
          source: string
        }
        Insert: {
          gender?: string | null
          id?: string
          level?: number | null
          paid?: boolean
          payment_exempt?: boolean
          player_id: string
          registered_at?: string
          session_id: string
          source?: string
        }
        Update: {
          gender?: string | null
          id?: string
          level?: number | null
          paid?: boolean
          payment_exempt?: boolean
          player_id?: string
          registered_at?: string
          session_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_registrations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_receipts: {
        Row: {
          dismissed_at: string | null
          dismissed_by: string | null
          id: string
          note: string | null
          player_id: string
          registration_id: string
          session_id: string
          storage_path: string
          uploaded_at: string
        }
        Insert: {
          dismissed_at?: string | null
          dismissed_by?: string | null
          id?: string
          note?: string | null
          player_id: string
          registration_id: string
          session_id: string
          storage_path: string
          uploaded_at?: string
        }
        Update: {
          dismissed_at?: string | null
          dismissed_by?: string | null
          id?: string
          note?: string | null
          player_id?: string
          registration_id?: string
          session_id?: string
          storage_path?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_receipts_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "session_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_receipts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          completed_at: string | null
          closed_at: string | null
          court_1_label: string
          court_2_label: string
          court_count: number
          court_cost: number | null
          created_at: string
          created_by: string
          date: string
          duration: string | null
          generator_settings: Json | null
          id: string
          name: string
          open_play: boolean
          personal_share_override: number | null
          price: number | null
          registration_opens_at: string | null
          session_notes: string | null
          shuttle_allocation_mode: Database["public"]["Enums"]["shuttle_allocation_mode"]
          split_match_scoring: boolean
          sub_picks: string[]
          status: Database["public"]["Enums"]["session_status"]
          time: string | null
          venue: string | null
          venue_id: string | null
        }
        Insert: {
          completed_at?: string | null
          closed_at?: string | null
          court_1_label?: string
          court_2_label?: string
          court_count?: number
          court_cost?: number | null
          created_at?: string
          created_by: string
          date: string
          duration?: string | null
          generator_settings?: Json | null
          id?: string
          name: string
          open_play?: boolean
          personal_share_override?: number | null
          price?: number | null
          registration_opens_at?: string | null
          session_notes?: string | null
          shuttle_allocation_mode?: Database["public"]["Enums"]["shuttle_allocation_mode"]
          split_match_scoring?: boolean
          sub_picks?: string[]
          status?: Database["public"]["Enums"]["session_status"]
          time?: string | null
          venue?: string | null
          venue_id?: string | null
        }
        Update: {
          completed_at?: string | null
          closed_at?: string | null
          court_1_label?: string
          court_2_label?: string
          court_count?: number
          court_cost?: number | null
          created_at?: string
          created_by?: string
          date?: string
          duration?: string | null
          generator_settings?: Json | null
          id?: string
          name?: string
          open_play?: boolean
          personal_share_override?: number | null
          price?: number | null
          registration_opens_at?: string | null
          session_notes?: string | null
          shuttle_allocation_mode?: Database["public"]["Enums"]["shuttle_allocation_mode"]
          split_match_scoring?: boolean
          sub_picks?: string[]
          status?: Database["public"]["Enums"]["session_status"]
          time?: string | null
          venue?: string | null
          venue_id?: string | null
        }
        Relationships: []
      }
        shuttle_batches: {
            Row: {
              brand: string
              cost_per_tube: number
              created_at: string
              created_by: string
              id: string
              is_archived: boolean
              notes: string | null
              purchased_at: string
              shuttles_per_tube: number
              tube_count: number
            }
            Insert: {
              brand: string
              cost_per_tube: number
              created_at?: string
              created_by: string
              id?: string
              is_archived?: boolean
              notes?: string | null
              purchased_at?: string
              shuttles_per_tube?: number
              tube_count: number
            }
            Update: {
              brand?: string
              cost_per_tube?: number
              created_at?: string
              created_by?: string
              id?: string
              is_archived?: boolean
              notes?: string | null
              purchased_at?: string
              shuttles_per_tube?: number
              tube_count?: number
            }
        Relationships: []
      }
      shuttle_usage: {
        Row: {
          batch_id: string
          id: string
          recorded_at: string
          recorded_by: string
          session_id: string
          shuttles_used: number
        }
        Insert: {
          batch_id: string
          id?: string
          recorded_at?: string
          recorded_by: string
          session_id: string
          shuttles_used: number
        }
        Update: {
          batch_id?: string
          id?: string
          recorded_at?: string
          recorded_by?: string
          session_id?: string
          shuttles_used?: number
        }
        Relationships: [
          {
            foreignKeyName: "shuttle_usage_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "shuttle_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shuttle_usage_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      // Migration 111: the player's email switch. No row means on.
      email_preferences: {
        Row: { enabled: boolean; updated_at: string; user_id: string }
        Insert: { enabled?: boolean; updated_at?: string; user_id: string }
        Update: { enabled?: boolean; updated_at?: string; user_id?: string }
        Relationships: []
      }
      // Migration 108. Rows are made only by join_waitlist; a player deletes their own row, an admin any row.
      session_waitlist: {
        Row: {
          created_at: string
          id: string
          player_id: string
          session_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_waitlist_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_waitlist_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      // Migration 107.
      // Migration 113. The app adds only `name`.
      venues: {
        Row: { created_at: string; id: string; name: string; sign: string }
        Insert: { created_at?: string; id?: string; name: string; sign?: string }
        Update: { created_at?: string; id?: string; name?: string; sign?: string }
        Relationships: []
      }
      warmup_exercises: {
        Row: {
          amount: number
          hold_seconds: number | null
          how_to: string | null
          id: string
          name: string
          per_side: string | null
          position: number
          routine: string
          sets: number
          unit: string
          updated_at: string
          updated_by: string | null
          video_url: string | null
        }
        Insert: {
          amount: number
          hold_seconds?: number | null
          how_to?: string | null
          id?: string
          name: string
          per_side?: string | null
          position: number
          routine?: string
          sets: number
          unit: string
          updated_at?: string
          updated_by?: string | null
          video_url?: string | null
        }
        Update: {
          amount?: number
          hold_seconds?: number | null
          how_to?: string | null
          id?: string
          name?: string
          per_side?: string | null
          position?: number
          routine?: string
          sets?: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
          video_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_session_finance: {
        Args: { p_session_id?: string | null }
        Returns: {
          court_cost: number | null
          date: string
          due_count: number
          effective_personal_share: number
          exempt_count: number
          fee_per_player: number
          name: string
          paid_count: number
          personal_share_override: number | null
          profit: number
          profit_after_personal_share: number
          revenue: number
          session_id: string
          shuttle_allocation_mode: Database["public"]["Enums"]["shuttle_allocation_mode"]
          shuttle_cost: number
          status: Database["public"]["Enums"]["session_status"]
          total_cost: number
          total_count: number
          total_shuttles_logged: number
        }[]
      }
      reverse_session_stats: { Args: { p_session_id: string }; Returns: string }
      unfinish_match: { Args: { p_match_id: string }; Returns: string }
      admin_set_match_result: { Args: { p_match_id: string; p_outcome: string }; Returns: undefined }
      // Migration 105: the gallery's view rule (admin, or a non-guest registered for a complete session).
      gallery_can_view: { Args: Record<string, never>; Returns: boolean }
      // Migration 108: join the waitlist (returns the place, 1 = first) / admin moves a waitlisted player in.
      join_waitlist: { Args: { p_session_id: string }; Returns: number }
      move_in_from_waitlist: { Args: { p_waitlist_id: string }; Returns: undefined }
      // Migration 111 (staff): queue "session changed" emails / delete a session and queue "cancelled" emails.
      // Both return the number of emails.
      queue_session_changed_email: {
        Args: { p_session_id: string; p_before: { date: string; time: string | null; venue: string | null } }
        Returns: number
      }
      // Migration 112 (staff): open sessions that players got no email about / queue one email for all of them.
      unannounced_sessions: { Args: Record<string, never>; Returns: { id: string; name: string; date: string }[] }
      email_new_sessions: { Args: Record<string, never>; Returns: number }
      delete_session_and_email: { Args: { p_session_id: string }; Returns: number }
      // Migration 107: set every warmup's position at once, in the order given (admin only).
      reorder_warmup_exercises: { Args: { p_ids: string[] }; Returns: undefined }
      // Migration 109: same, for one list ('warmup' or 'cooldown').
      reorder_exercises: { Args: { p_routine: string; p_ids: string[] }; Returns: undefined }
      // Migration 103: finish a game, record its result and start the next one, in one transaction.
      finish_match: { Args: { p_match_id: string; p_outcome: string; p_promote?: boolean }; Returns: Json }
      // Migration 101: levels, emails and paid status are not readable as columns by the app roles.
      admin_profiles: { Args: Record<string, never>; Returns: Database["public"]["Tables"]["profiles"]["Row"][] }
      admin_session_levels: {
        Args: { p_session_id: string }
        Returns: { registration_id: string; player_id: string; registration_level: number | null; profile_level: number | null }[]
      }
      staff_session_payments: {
        Args: { p_session_id: string }
        Returns: { registration_id: string; player_id: string; paid: boolean | null; payment_exempt: boolean | null }[]
      }
      my_registrations: {
        Args: { p_session_id?: string | null }
        Returns: { registration_id: string; session_id: string; paid: boolean | null; payment_exempt: boolean | null }[]
      }
      my_email: { Args: Record<string, never>; Returns: string | null }
    }
    Enums: {
      match_status: "queued" | "playing" | "complete"
      session_status:
        | "setup"
        | "registration_open"
        | "registration_closed"
        | "schedule_locked"
        | "in_progress"
        | "complete"
      shuttle_allocation_mode: "auto" | "manual"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      match_status: ["queued", "playing", "complete"],
      session_status: [
        "setup",
        "registration_open",
        "registration_closed",
        "schedule_locked",
        "in_progress",
        "complete",
      ],
      shuttle_allocation_mode: ["auto", "manual"],
    },
  },
} as const

