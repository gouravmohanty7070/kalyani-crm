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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          count: number
          daily_log_id: string
          id: string
          notes: string | null
          worker_type: string
        }
        Insert: {
          count: number
          daily_log_id: string
          id?: string
          notes?: string | null
          worker_type: string
        }
        Update: {
          count?: number
          daily_log_id?: string
          id?: string
          notes?: string | null
          worker_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          created_at: string
          id: string
          name: string
          progress_pct: number
          project_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          progress_pct?: number
          project_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          progress_pct?: number
          project_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          description: string | null
          id: string
          marked_at: string | null
          marked_by: string | null
          milestone_id: string
          sort_order: number
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          description?: string | null
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          milestone_id: string
          sort_order?: number
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          description?: string | null
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          milestone_id?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_tasks_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_tasks_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_tasks_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_log_events: {
        Row: {
          actor_id: string | null
          created_at: string
          daily_log_id: string
          from_status: Database["public"]["Enums"]["daily_log_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["daily_log_status"]
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          daily_log_id: string
          from_status?: Database["public"]["Enums"]["daily_log_status"] | null
          id?: string
          note?: string | null
          to_status: Database["public"]["Enums"]["daily_log_status"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          daily_log_id?: string
          from_status?: Database["public"]["Enums"]["daily_log_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["daily_log_status"]
        }
        Relationships: [
          {
            foreignKeyName: "daily_log_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_log_events_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_log_photos: {
        Row: {
          caption: string | null
          created_at: string
          daily_log_id: string
          id: string
          storage_path: string
          uploaded_by: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          daily_log_id: string
          id?: string
          storage_path: string
          uploaded_by: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          daily_log_id?: string
          id?: string
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_log_photos_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_log_photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          log_date: string
          project_id: string
          status: Database["public"]["Enums"]["daily_log_status"]
          submitted_at: string | null
          submitted_by: string
          summary: string | null
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          weather: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          log_date: string
          project_id: string
          status?: Database["public"]["Enums"]["daily_log_status"]
          submitted_at?: string | null
          submitted_by: string
          summary?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          weather?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          log_date?: string
          project_id?: string
          status?: Database["public"]["Enums"]["daily_log_status"]
          submitted_at?: string | null
          submitted_by?: string
          summary?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          weather?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_logs_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_logs_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_work_entries: {
        Row: {
          block_id: string | null
          created_at: string
          daily_log_id: string
          description: string
          id: string
          milestone_id: string | null
          photo_paths: string[]
        }
        Insert: {
          block_id?: string | null
          created_at?: string
          daily_log_id: string
          description: string
          id?: string
          milestone_id?: string | null
          photo_paths?: string[]
        }
        Update: {
          block_id?: string | null
          created_at?: string
          daily_log_id?: string
          description?: string
          id?: string
          milestone_id?: string | null
          photo_paths?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "daily_work_entries_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_work_entries_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_work_entries_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
        ]
      }
      material_transactions: {
        Row: {
          block_id: string | null
          created_at: string
          id: string
          logged_by: string
          milestone_id: string | null
          notes: string | null
          photo_path: string | null
          project_inventory_id: string
          quantity: number
          type: Database["public"]["Enums"]["transaction_type"]
        }
        Insert: {
          block_id?: string | null
          created_at?: string
          id?: string
          logged_by: string
          milestone_id?: string | null
          notes?: string | null
          photo_path?: string | null
          project_inventory_id: string
          quantity: number
          type: Database["public"]["Enums"]["transaction_type"]
        }
        Update: {
          block_id?: string | null
          created_at?: string
          id?: string
          logged_by?: string
          milestone_id?: string | null
          notes?: string | null
          photo_path?: string | null
          project_inventory_id?: string
          quantity?: number
          type?: Database["public"]["Enums"]["transaction_type"]
        }
        Relationships: [
          {
            foreignKeyName: "material_transactions_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_logged_by_fkey"
            columns: ["logged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_project_inventory_id_fkey"
            columns: ["project_inventory_id"]
            isOneToOne: false
            referencedRelation: "project_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          category: Database["public"]["Enums"]["material_category"]
          created_at: string
          id: string
          name: string
          reorder_threshold: number | null
          unit: string
        }
        Insert: {
          category?: Database["public"]["Enums"]["material_category"]
          created_at?: string
          id?: string
          name: string
          reorder_threshold?: number | null
          unit: string
        }
        Update: {
          category?: Database["public"]["Enums"]["material_category"]
          created_at?: string
          id?: string
          name?: string
          reorder_threshold?: number | null
          unit?: string
        }
        Relationships: []
      }
      milestones: {
        Row: {
          actual_end: string | null
          actual_start: string | null
          block_id: string
          created_at: string
          id: string
          name: string
          planned_end: string | null
          planned_start: string | null
          progress_pct: number
          sort_order: number
          status: Database["public"]["Enums"]["milestone_status"]
          updated_at: string
        }
        Insert: {
          actual_end?: string | null
          actual_start?: string | null
          block_id: string
          created_at?: string
          id?: string
          name: string
          planned_end?: string | null
          planned_start?: string | null
          progress_pct?: number
          sort_order?: number
          status?: Database["public"]["Enums"]["milestone_status"]
          updated_at?: string
        }
        Update: {
          actual_end?: string | null
          actual_start?: string | null
          block_id?: string
          created_at?: string
          id?: string
          name?: string
          planned_end?: string | null
          planned_start?: string | null
          progress_pct?: number
          sort_order?: number
          status?: Database["public"]["Enums"]["milestone_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at: string | null
          id: string
          is_read: boolean | null
          metadata: Json | null
          project_id: string | null
          recipient_id: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Insert: {
          body: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          metadata?: Json | null
          project_id?: string | null
          recipient_id: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          body?: string
          category?: Database["public"]["Enums"]["notification_category"]
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          metadata?: Json | null
          project_id?: string | null
          recipient_id?: string
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      project_documents: {
        Row: {
          created_at: string
          description: string | null
          id: string
          mime_type: string | null
          name: string
          project_id: string
          size_bytes: number | null
          storage_path: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          mime_type?: string | null
          name: string
          project_id: string
          size_bytes?: number | null
          storage_path: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          mime_type?: string | null
          name?: string
          project_id?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_inventory: {
        Row: {
          available_qty: number
          id: string
          material_id: string
          project_id: string
          used_qty: number
        }
        Insert: {
          available_qty?: number
          id?: string
          material_id: string
          project_id: string
          used_qty?: number
        }
        Update: {
          available_qty?: number
          id?: string
          material_id?: string
          project_id?: string
          used_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_inventory_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_inventory_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          created_at: string
          id: string
          project_id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          budget: number | null
          client_name: string | null
          created_at: string
          created_by: string
          expected_end_date: string | null
          id: string
          location: string | null
          name: string
          progress_pct: number
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          updated_at: string
        }
        Insert: {
          budget?: number | null
          client_name?: string | null
          created_at?: string
          created_by: string
          expected_end_date?: string | null
          id?: string
          location?: string | null
          name: string
          progress_pct?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
        }
        Update: {
          budget?: number | null
          client_name?: string | null
          created_at?: string
          created_by?: string
          expected_end_date?: string | null
          id?: string
          location?: string | null
          name?: string
          progress_pct?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_requests: {
        Row: {
          approved_by: string | null
          created_at: string
          id: string
          material_id: string
          notes: string | null
          project_id: string
          quantity: number
          requested_by: string
          status: Database["public"]["Enums"]["purchase_status"]
          updated_at: string
          urgency: Database["public"]["Enums"]["purchase_urgency"]
        }
        Insert: {
          approved_by?: string | null
          created_at?: string
          id?: string
          material_id: string
          notes?: string | null
          project_id: string
          quantity: number
          requested_by: string
          status?: Database["public"]["Enums"]["purchase_status"]
          updated_at?: string
          urgency?: Database["public"]["Enums"]["purchase_urgency"]
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          id?: string
          material_id?: string
          notes?: string | null
          project_id?: string
          quantity?: number
          requested_by?: string
          status?: Database["public"]["Enums"]["purchase_status"]
          updated_at?: string
          urgency?: Database["public"]["Enums"]["purchase_urgency"]
        }
        Relationships: [
          {
            foreignKeyName: "purchase_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          storage_path: string
          task_id: string
          uploaded_by: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          storage_path: string
          task_id: string
          uploaded_by: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          storage_path?: string
          task_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_photos_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "checklist_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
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
      create_block_with_defaults: {
        Args: {
          p_block_name: string
          p_project_id: string
          p_sort_order?: number
        }
        Returns: string
      }
      get_current_user_role: { Args: never; Returns: string }
      get_task_actor_role: { Args: { p_task_id: string }; Returns: string }
      get_user_role_in_project: {
        Args: { p_project_id: string }
        Returns: string
      }
      notify_project_members: {
        Args: {
          p_body: string
          p_category: Database["public"]["Enums"]["notification_category"]
          p_metadata?: Json
          p_project_id: string
          p_roles: string[]
          p_title: string
          p_type: Database["public"]["Enums"]["notification_type"]
        }
        Returns: undefined
      }
      qa_storage_policies: {
        Args: never
        Returns: {
          cmd: string
          policyname: string
          qual: string
          roles: string
          with_check: string
        }[]
      }
      shares_project_with_current_user: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
    }
    Enums: {
      daily_log_status: "draft" | "submitted" | "verified" | "approved"
      material_category: "running" | "reusable"
      milestone_status: "pending" | "ongoing" | "completed"
      notification_category:
        | "progress"
        | "delays"
        | "materials"
        | "attendance"
        | "reports"
        | "achievements"
        | "requests"
        | "documents"
      notification_type:
        | "task_completed"
        | "milestone_completed"
        | "block_progress"
        | "photo_uploaded"
        | "delay_detected"
        | "project_delayed"
        | "low_stock"
        | "material_issued"
        | "purchase_request"
        | "attendance_submitted"
        | "daily_summary"
        | "weekly_report"
        | "project_achievement"
        | "project_completed"
        | "task_verified"
        | "document_uploaded"
        | "log_verified"
        | "log_approved"
        | "task_in_progress"
      project_status: "planning" | "active" | "on_hold" | "completed"
      purchase_status: "pending" | "approved" | "rejected"
      purchase_urgency: "low" | "medium" | "high"
      task_status: "pending" | "ongoing" | "completed"
      transaction_type: "received" | "issued" | "returned" | "adjusted"
      user_role:
        | "owner"
        | "project_manager"
        | "site_engineer"
        | "site_incharge"
        | "supervisor"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      daily_log_status: ["draft", "submitted", "verified", "approved"],
      material_category: ["running", "reusable"],
      milestone_status: ["pending", "ongoing", "completed"],
      notification_category: [
        "progress",
        "delays",
        "materials",
        "attendance",
        "reports",
        "achievements",
        "requests",
        "documents",
      ],
      notification_type: [
        "task_completed",
        "milestone_completed",
        "block_progress",
        "photo_uploaded",
        "delay_detected",
        "project_delayed",
        "low_stock",
        "material_issued",
        "purchase_request",
        "attendance_submitted",
        "daily_summary",
        "weekly_report",
        "project_achievement",
        "project_completed",
        "task_verified",
        "document_uploaded",
        "log_verified",
        "log_approved",
        "task_in_progress",
      ],
      project_status: ["planning", "active", "on_hold", "completed"],
      purchase_status: ["pending", "approved", "rejected"],
      purchase_urgency: ["low", "medium", "high"],
      task_status: ["pending", "ongoing", "completed"],
      transaction_type: ["received", "issued", "returned", "adjusted"],
      user_role: [
        "owner",
        "project_manager",
        "site_engineer",
        "site_incharge",
        "supervisor",
      ],
    },
  },
} as const

export type InsertTables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Insert"]
export type UpdateTables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Update"]
