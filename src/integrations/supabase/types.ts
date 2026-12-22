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
      club_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Relationships: []
      }
      comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          emoji: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          emoji: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          emoji?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "match_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_events: {
        Row: {
          assist_player_id: number | null
          assist_type: string | null
          build_up_process: string | null
          goal_player_id: number | null
          goal_type: string | null
          id: number
          is_own_goal: boolean
          match_id: number
          quarter: number
          team_id: number
          video_timestamp: string | null
        }
        ComputedFields: never
        Insert: {
          assist_player_id?: number | null
          assist_type?: string | null
          build_up_process?: string | null
          goal_player_id?: number | null
          goal_type?: string | null
          id?: number
          is_own_goal?: boolean
          match_id: number
          quarter: number
          team_id: number
          video_timestamp?: string | null
        }
        Update: {
          assist_player_id?: number | null
          assist_type?: string | null
          build_up_process?: string | null
          goal_player_id?: number | null
          goal_type?: string | null
          id?: number
          is_own_goal?: boolean
          match_id?: number
          quarter?: number
          team_id?: number
          video_timestamp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "goal_events_assist_player_id_fkey"
            columns: ["assist_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_events_goal_player_id_fkey"
            columns: ["goal_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_events_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      match_attendance: {
        Row: {
          id: string
          match_id: number
          player_id: number
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          match_id: number
          player_id: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          match_id?: number
          player_id?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_attendance_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_attendance_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          is_pinned: boolean
          is_system: boolean
          match_id: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          is_system?: boolean
          match_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          is_system?: boolean
          match_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_comments_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_predictions: {
        Row: {
          created_at: string
          id: string
          match_id: number
          prediction: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: number
          prediction: string
          voter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: number
          prediction?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_predictions_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_quarters: {
        Row: {
          id: number
          lineup: Json | null
          match_id: number
          quarter: number
          score_against: number | null
          score_for: number | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          lineup?: Json | null
          match_id: number
          quarter: number
          score_against?: number | null
          score_for?: number | null
        }
        Update: {
          id?: number
          lineup?: Json | null
          match_id?: number
          quarter?: number
          score_against?: number | null
          score_for?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "match_quarters_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_rating_overrides: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          match_id: number
          note: string | null
          player_id: number
          rating: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          match_id: number
          note?: string | null
          player_id: number
          rating: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          match_id?: number
          note?: string | null
          player_id?: number
          rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_rating_overrides_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_rating_overrides_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          date: string
          has_detail_log: boolean
          id: number
          is_custom: boolean
          is_internal: boolean
          match_format: string
          match_type: string
          sub_venue: string | null
          venue_id: number | null
          youtube_link: string | null
        }
        ComputedFields: never
        Insert: {
          date: string
          has_detail_log?: boolean
          id?: number
          is_custom?: boolean
          is_internal?: boolean
          match_format?: string
          match_type?: string
          sub_venue?: string | null
          venue_id?: number | null
          youtube_link?: string | null
        }
        Update: {
          date?: string
          has_detail_log?: boolean
          id?: number
          is_custom?: boolean
          is_internal?: boolean
          match_format?: string
          match_type?: string
          sub_venue?: string | null
          venue_id?: number | null
          youtube_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      member_visits: {
        Row: {
          day: string
          last_seen_at: string
          opens: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          last_seen_at?: string
          opens?: number
          user_id: string
        }
        Update: {
          day?: string
          last_seen_at?: string
          opens?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mom_votes: {
        Row: {
          created_at: string
          id: string
          match_id: number
          voted_player_id: number
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: number
          voted_player_id: number
          voter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: number
          voted_player_id?: number
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mom_votes_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mom_votes_voted_player_id_fkey"
            columns: ["voted_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_dues: {
        Row: {
          amount: number
          id: string
          is_paid: boolean
          note: string | null
          player_id: number
          status: string
          updated_at: string
          updated_by: string | null
          year_month: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          id?: string
          is_paid?: boolean
          note?: string | null
          player_id: number
          status?: string
          updated_at?: string
          updated_by?: string | null
          year_month: string
        }
        Update: {
          amount?: number
          id?: string
          is_paid?: boolean
          note?: string | null
          player_id?: number
          status?: string
          updated_at?: string
          updated_by?: string | null
          year_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_dues_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          player_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          player_id: number
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          player_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_comments_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_fines: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          fine_type: string
          id: string
          is_paid: boolean
          is_waived: boolean
          match_date: string | null
          note: string | null
          player_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          fine_type: string
          id?: string
          is_paid?: boolean
          is_waived?: boolean
          match_date?: string | null
          note?: string | null
          player_id: number
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          fine_type?: string
          id?: string
          is_paid?: boolean
          is_waived?: boolean
          match_date?: string | null
          note?: string | null
          player_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_fines_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          age: number | null
          back_number: number | null
          birth_year: number | null
          id: number
          is_active: boolean
          is_guest: boolean
          is_member: boolean
          join_date: string
          name: string
          name_en: string | null
          note: string | null
          pref_positions: string | null
          profile_image_url: string | null
          sub_positions: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          back_number?: number | null
          birth_year?: number | null
          id: number
          is_active?: boolean
          is_guest?: boolean
          is_member?: boolean
          join_date: string
          name: string
          name_en?: string | null
          note?: string | null
          pref_positions?: string | null
          profile_image_url?: string | null
          sub_positions?: string | null
        }
        Update: {
          age?: number | null
          back_number?: number | null
          birth_year?: number | null
          id?: number
          is_active?: boolean
          is_guest?: boolean
          is_member?: boolean
          join_date?: string
          name?: string
          name_en?: string | null
          note?: string | null
          pref_positions?: string | null
          profile_image_url?: string | null
          sub_positions?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          equipped_title: string | null
          id: string
          nickname: string | null
          player_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          equipped_title?: string | null
          id: string
          nickname?: string | null
          player_id?: number | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          equipped_title?: string | null
          id?: string
          nickname?: string | null
          player_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      push_config: {
        Row: {
          created_at: string
          id: number
          vapid_private_jwk: NonNullable<Json>
          vapid_public: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          vapid_private_jwk: NonNullable<Json>
          vapid_public: string
        }
        Update: {
          created_at?: string
          id?: number
          vapid_private_jwk?: NonNullable<Json>
          vapid_public?: string
        }
        Relationships: []
      }
      push_log: {
        Row: {
          key: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          sent_at?: string
        }
        Update: {
          key?: string
          sent_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_seen_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_seen_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_seen_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      results: {
        Row: {
          id: number
          match_id: number
          result: string
          score_against: number | null
          score_for: number | null
          team_id: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          match_id: number
          result: string
          score_against?: number | null
          score_for?: number | null
          team_id: number
        }
        Update: {
          id?: number
          match_id?: number
          result?: string
          score_against?: number | null
          score_for?: number | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "results_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "results_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      rosters: {
        Row: {
          assists: number | null
          goals: number | null
          id: number
          match_id: number
          player_id: number
          team_id: number
        }
        ComputedFields: never
        Insert: {
          assists?: number | null
          goals?: number | null
          id?: number
          match_id: number
          player_id: number
          team_id: number
        }
        Update: {
          assists?: number | null
          goals?: number | null
          id?: number
          match_id?: number
          player_id?: number
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rosters_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rosters_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rosters_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      squad_depth: {
        Row: {
          created_at: string
          id: string
          player_id: number | null
          position_code: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id?: number | null
          position_code: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: number | null
          position_code?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "squad_depth_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      tactics: {
        Row: {
          created_at: string
          created_by: string | null
          formation: string | null
          id: string
          roles: Json | null
          sort_order: number | null
          steps: Json | null
          subtitle: string | null
          summary: string | null
          title: string
          updated_at: string
          warnings: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          formation?: string | null
          id?: string
          roles?: Json | null
          sort_order?: number | null
          steps?: Json | null
          subtitle?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          warnings?: Json | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          formation?: string | null
          id?: string
          roles?: Json | null
          sort_order?: number | null
          steps?: Json | null
          subtitle?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          warnings?: Json | null
        }
        Relationships: []
      }
      team_history: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          image_url: string | null
          sort_order: number | null
          title: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          sort_order?: number | null
          title: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          sort_order?: number | null
          title?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      teams: {
        Row: {
          age_category: string | null
          id: number
          is_ours: boolean
          match_id: number
          name: string
          original_age_desc: string | null
        }
        ComputedFields: never
        Insert: {
          age_category?: string | null
          id?: number
          is_ours?: boolean
          match_id: number
          name: string
          original_age_desc?: string | null
        }
        Update: {
          age_category?: string | null
          id?: number
          is_ours?: boolean
          match_id?: number
          name?: string
          original_age_desc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      treasury_entries: {
        Row: {
          amount: number
          counterparty: string | null
          created_at: string
          created_by: string | null
          direction: string
          entry_date: string
          id: string
          memo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          counterparty?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          entry_date?: string
          id?: string
          memo?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          counterparty?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          entry_date?: string
          id?: string
          memo?: string
          updated_at?: string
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
      venues: {
        Row: {
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          id: number
          name: string
        }
        Update: {
          id?: number
          name?: string
        }
        Relationships: []
      }
      worst_votes: {
        Row: {
          created_at: string
          id: string
          match_id: number
          voted_player_id: number
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: number
          voted_player_id: number
          voter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: number
          voted_player_id?: number
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worst_votes_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worst_votes_voted_player_id_fkey"
            columns: ["voted_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_admin_by_email: { Args: { admin_email: string }; Returns: string }
      club_core: { Args: Record<PropertyKey, never>; Returns: Json }
      club_rest: { Args: Record<PropertyKey, never>; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_club_member: { Args: { _user_id: string }; Returns: boolean }
      list_linkable_players: {
        Args: Record<PropertyKey, never>
        Returns: {
          back_number: number
          id: number
          is_active: boolean
          name: string
          name_en: string
        }[]
      }
      touch_visit: { Args: Record<PropertyKey, never>; Returns: undefined }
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
