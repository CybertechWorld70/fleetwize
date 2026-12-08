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
      attachments: {
        Row: {
          content_type: string
          created_at: string
          entity_id: string
          entity_type: Database["public"]["Enums"]["attachment_entity"]
          facility_id: string
          file_name: string
          id: string
          size_bytes: number
          storage_path: string
          uploaded_by: string | null
          uploaded_by_name: string
        }
        ComputedFields: never
        Insert: {
          content_type: string
          created_at?: string
          entity_id: string
          entity_type: Database["public"]["Enums"]["attachment_entity"]
          facility_id: string
          file_name: string
          id?: string
          size_bytes: number
          storage_path: string
          uploaded_by?: string | null
          uploaded_by_name: string
        }
        Update: {
          content_type?: string
          created_at?: string
          entity_id?: string
          entity_type?: Database["public"]["Enums"]["attachment_entity"]
          facility_id?: string
          file_name?: string
          id?: string
          size_bytes?: number
          storage_path?: string
          uploaded_by?: string | null
          uploaded_by_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "attachments_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          after_data: Json | null
          before_data: Json | null
          created_at: string
          entity_id: string | null
          entity_label: string | null
          entity_type: string
          facility_id: string | null
          id: string
          metadata: NonNullable<Json>
          outcome: Database["public"]["Enums"]["audit_outcome"]
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_label?: string | null
          entity_type: string
          facility_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          outcome?: Database["public"]["Enums"]["audit_outcome"]
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_label?: string | null
          entity_type?: string
          facility_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          outcome?: Database["public"]["Enums"]["audit_outcome"]
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      facilities: {
        Row: {
          active: boolean
          address: string | null
          archived_at: string | null
          capacity: number | null
          code: string
          created_at: string
          id: string
          location: string | null
          name: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          archived_at?: string | null
          capacity?: number | null
          code: string
          created_at?: string
          id?: string
          location?: string | null
          name: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          archived_at?: string | null
          capacity?: number | null
          code?: string
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      maintenance_events: {
        Row: {
          actor_id: string | null
          actor_name: string
          created_at: string
          from_status: Database["public"]["Enums"]["maintenance_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["maintenance_status"] | null
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_name: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["maintenance_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["maintenance_status"] | null
          work_order_id: string
        }
        Update: {
          actor_id?: string | null
          actor_name?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["maintenance_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["maintenance_status"] | null
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_events_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "maintenance_work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_work_orders: {
        Row: {
          actual_cost: number | null
          assignee_name: string | null
          blocks_availability: boolean
          cancelled_reason: string | null
          category: string
          closed_at: string | null
          completed_at: string | null
          completed_by_name: string | null
          completion_notes: string | null
          created_at: string
          currency: string
          description: string | null
          due_date: string | null
          estimated_cost: number | null
          facility_id: string
          id: string
          odometer_km: number | null
          priority: Database["public"]["Enums"]["maintenance_priority"]
          ref: string
          reported_at: string
          reported_by_id: string | null
          reported_by_name: string
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["maintenance_status"]
          title: string
          updated_at: string
          vehicle_id: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          actual_cost?: number | null
          assignee_name?: string | null
          blocks_availability?: boolean
          cancelled_reason?: string | null
          category?: string
          closed_at?: string | null
          completed_at?: string | null
          completed_by_name?: string | null
          completion_notes?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          facility_id: string
          id?: string
          odometer_km?: number | null
          priority?: Database["public"]["Enums"]["maintenance_priority"]
          ref?: string
          reported_at?: string
          reported_by_id?: string | null
          reported_by_name: string
          scheduled_for?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["maintenance_status"]
          title: string
          updated_at?: string
          vehicle_id: string
          vendor?: string | null
        }
        Update: {
          actual_cost?: number | null
          assignee_name?: string | null
          blocks_availability?: boolean
          cancelled_reason?: string | null
          category?: string
          closed_at?: string | null
          completed_at?: string | null
          completed_by_name?: string | null
          completion_notes?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          facility_id?: string
          id?: string
          odometer_km?: number | null
          priority?: Database["public"]["Enums"]["maintenance_priority"]
          ref?: string
          reported_at?: string
          reported_by_id?: string | null
          reported_by_name?: string
          scheduled_for?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["maintenance_status"]
          title?: string
          updated_at?: string
          vehicle_id?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_work_orders_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_work_orders_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      movements: {
        Row: {
          actor_id: string | null
          actor_name: string
          after_state: Json | null
          before_state: Json | null
          client_txn_id: string | null
          condition_note: string | null
          custodian_name: string | null
          custodian_phone: string | null
          destination_facility_id: string | null
          effective_date: string | null
          expected_return_at: string | null
          facility_id: string
          from_label: string
          id: string
          movement_type: Database["public"]["Enums"]["movement_type"]
          new_owner: string | null
          occurred_at: string
          odometer_km: number | null
          previous_owner: string | null
          reason: string | null
          recorded_at: string
          ref: string
          related_movement_id: string | null
          source: Database["public"]["Enums"]["movement_source"]
          to_label: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_name: string
          after_state?: Json | null
          before_state?: Json | null
          client_txn_id?: string | null
          condition_note?: string | null
          custodian_name?: string | null
          custodian_phone?: string | null
          destination_facility_id?: string | null
          effective_date?: string | null
          expected_return_at?: string | null
          facility_id: string
          from_label: string
          id?: string
          movement_type: Database["public"]["Enums"]["movement_type"]
          new_owner?: string | null
          occurred_at?: string
          odometer_km?: number | null
          previous_owner?: string | null
          reason?: string | null
          recorded_at?: string
          ref?: string
          related_movement_id?: string | null
          source?: Database["public"]["Enums"]["movement_source"]
          to_label: string
          vehicle_id: string
        }
        Update: {
          actor_id?: string | null
          actor_name?: string
          after_state?: Json | null
          before_state?: Json | null
          client_txn_id?: string | null
          condition_note?: string | null
          custodian_name?: string | null
          custodian_phone?: string | null
          destination_facility_id?: string | null
          effective_date?: string | null
          expected_return_at?: string | null
          facility_id?: string
          from_label?: string
          id?: string
          movement_type?: Database["public"]["Enums"]["movement_type"]
          new_owner?: string | null
          occurred_at?: string
          odometer_km?: number | null
          previous_owner?: string | null
          reason?: string | null
          recorded_at?: string
          ref?: string
          related_movement_id?: string | null
          source?: Database["public"]["Enums"]["movement_source"]
          to_label?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "movements_destination_facility_id_fkey"
            columns: ["destination_facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movements_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movements_related_movement_id_fkey"
            columns: ["related_movement_id"]
            isOneToOne: false
            referencedRelation: "movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movements_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          last_seen_at: string | null
          phone: string | null
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          id: string
          last_seen_at?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          last_seen_at?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Relationships: []
      }
      user_facilities: {
        Row: {
          active: boolean
          created_at: string
          facility_id: string
          granted_by: string | null
          id: string
          role: Database["public"]["Enums"]["facility_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          facility_id: string
          granted_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["facility_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          facility_id?: string
          granted_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["facility_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_facilities_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_facilities_user_id_fkey"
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
          granted_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          category: string | null
          classification: string | null
          colour: string | null
          created_at: string
          created_by: string | null
          current_custodian_name: string | null
          current_custodian_phone: string | null
          facility_id: string
          fuel_type: string | null
          id: string
          insurance_expiry: string | null
          internal_ref: string
          legal_owner: string
          make: string
          model: string
          notes: string | null
          odometer_km: number | null
          operational_status: Database["public"]["Enums"]["operational_status"]
          registration_expiry: string | null
          registration_number: string
          updated_at: string
          version: number
          vin: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          classification?: string | null
          colour?: string | null
          created_at?: string
          created_by?: string | null
          current_custodian_name?: string | null
          current_custodian_phone?: string | null
          facility_id: string
          fuel_type?: string | null
          id?: string
          insurance_expiry?: string | null
          internal_ref?: string
          legal_owner: string
          make: string
          model: string
          notes?: string | null
          odometer_km?: number | null
          operational_status?: Database["public"]["Enums"]["operational_status"]
          registration_expiry?: string | null
          registration_number: string
          updated_at?: string
          version?: number
          vin?: string | null
          year?: number | null
        }
        Update: {
          category?: string | null
          classification?: string | null
          colour?: string | null
          created_at?: string
          created_by?: string | null
          current_custodian_name?: string | null
          current_custodian_phone?: string | null
          facility_id?: string
          fuel_type?: string | null
          id?: string
          insurance_expiry?: string | null
          internal_ref?: string
          legal_owner?: string
          make?: string
          model?: string
          notes?: string | null
          odometer_km?: number | null
          operational_status?: Database["public"]["Enums"]["operational_status"]
          registration_expiry?: string | null
          registration_number?: string
          updated_at?: string
          version?: number
          vin?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      actor_name: { Args: { _uid: string }; Returns: string }
      admin_assert_can_manage_user: {
        Args: { _user: string }
        Returns: undefined
      }
      admin_assign_facility_role: {
        Args: {
          _facility: string
          _role: Database["public"]["Enums"]["facility_role"]
          _user: string
        }
        Returns: undefined
      }
      admin_check_invite: {
        Args: { _assignments: Json; _make_system_admin: boolean }
        Returns: undefined
      }
      admin_remove_facility_role: {
        Args: { _facility: string; _user: string }
        Returns: undefined
      }
      admin_set_account_status: {
        Args: { _active: boolean; _reason?: string; _user: string }
        Returns: Database["public"]["Enums"]["account_status"]
      }
      admin_set_system_admin: {
        Args: { _grant: boolean; _user: string }
        Returns: undefined
      }
      can_assign_facility_role: {
        Args: {
          _actor: string
          _facility: string
          _role: Database["public"]["Enums"]["facility_role"]
        }
        Returns: boolean
      }
      can_authorise_ownership_transfer: {
        Args: { _facility: string; _uid: string }
        Returns: boolean
      }
      can_edit_vehicles: {
        Args: { _facility: string; _uid: string }
        Returns: boolean
      }
      can_manage_user: {
        Args: { _actor: string; _target: string }
        Returns: boolean
      }
      can_record_movement: {
        Args: { _facility: string; _uid: string }
        Returns: boolean
      }
      can_reverse_movement: {
        Args: { _facility: string; _uid: string }
        Returns: boolean
      }
      can_transfer_facility: {
        Args: { _facility: string; _uid: string }
        Returns: boolean
      }
      can_view_user: {
        Args: { _target: string; _viewer: string }
        Returns: boolean
      }
      facility_role_of: {
        Args: { _facility: string; _uid: string }
        Returns: Database["public"]["Enums"]["facility_role"]
      }
      has_facility_access: {
        Args: { _facility: string; _uid: string }
        Returns: boolean
      }
      has_facility_role: {
        Args: {
          _facility: string
          _roles: Database["public"]["Enums"]["facility_role"][]
          _uid: string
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
      health_check: { Args: Record<PropertyKey, never>; Returns: Json }
      is_active_user: { Args: { _uid: string }; Returns: boolean }
      is_system_admin: { Args: { _uid: string }; Returns: boolean }
      maintenance_transition_allowed: {
        Args: {
          _from: Database["public"]["Enums"]["maintenance_status"]
          _to: Database["public"]["Enums"]["maintenance_status"]
        }
        Returns: boolean
      }
      movement_check_in: {
        Args: {
          _client_txn_id?: string
          _condition_note?: string
          _expected_version: number
          _odometer_km?: number
          _reason?: string
          _source?: Database["public"]["Enums"]["movement_source"]
          _vehicle: string
        }
        Returns: string
      }
      movement_destinations: {
        Args: { _source_facility: string }
        Returns: {
          code: string
          id: string
          name: string
        }[]
      }
      movement_facility_transfer: {
        Args: {
          _client_txn_id?: string
          _condition_note?: string
          _destination_facility: string
          _expected_version: number
          _odometer_km?: number
          _reason: string
          _source?: Database["public"]["Enums"]["movement_source"]
          _vehicle: string
        }
        Returns: string
      }
      movement_ownership_transfer: {
        Args: {
          _client_txn_id?: string
          _condition_note?: string
          _effective_date: string
          _expected_version: number
          _new_owner: string
          _odometer_km?: number
          _reason: string
          _source?: Database["public"]["Enums"]["movement_source"]
          _vehicle: string
        }
        Returns: string
      }
      movement_return: {
        Args: {
          _client_txn_id?: string
          _condition_note?: string
          _expected_version: number
          _odometer_km?: number
          _reason?: string
          _source?: Database["public"]["Enums"]["movement_source"]
          _vehicle: string
        }
        Returns: string
      }
      movement_reverse: {
        Args: {
          _client_txn_id?: string
          _expected_version: number
          _movement_id: string
          _reason: string
          _source?: Database["public"]["Enums"]["movement_source"]
        }
        Returns: string
      }
      movement_temporary_handover: {
        Args: {
          _client_txn_id?: string
          _condition_note?: string
          _custodian_name: string
          _custodian_phone: string
          _expected_return_at?: string
          _expected_version: number
          _odometer_km?: number
          _reason: string
          _source?: Database["public"]["Enums"]["movement_source"]
          _vehicle: string
        }
        Returns: string
      }
      movement_validate_odometer: {
        Args: { _odometer: number }
        Returns: undefined
      }
      normalize_registration: { Args: { _reg: string }; Returns: string }
      vehicle_assert_unique: {
        Args: { _exclude: string; _reg: string; _vin: string }
        Returns: undefined
      }
      vehicle_check_duplicates: {
        Args: { _exclude?: string; _registration: string; _vin: string }
        Returns: {
          facility_name: string
          field: string
          make: string
          model: string
          registration_number: string
          vehicle_id: string
          visible: boolean
        }[]
      }
      vehicle_has_blocking_maintenance: {
        Args: { _vehicle: string }
        Returns: boolean
      }
      vehicle_register: { Args: { _data: Json }; Returns: string }
      vehicle_update: {
        Args: {
          _changes: Json
          _expected_version: number
          _reason?: string
          _vehicle: string
        }
        Returns: number
      }
      vehicle_validate_fields: {
        Args: {
          _classification: string
          _make: string
          _model: string
          _odometer: number
          _reg: string
          _vin: string
          _year: number
        }
        Returns: undefined
      }
    }
    Enums: {
      account_status: "active" | "invited" | "deactivated"
      app_role: "system_admin"
      attachment_entity: "vehicle" | "movement" | "maintenance"
      audit_outcome: "success" | "denied" | "failed"
      facility_role: "vehicle_analyst" | "vehicle_admin" | "vehicle_manager"
      maintenance_priority: "low" | "medium" | "high" | "critical"
      maintenance_status:
        | "reported"
        | "scheduled"
        | "in_progress"
        | "completed"
        | "closed"
        | "cancelled"
      movement_source: "web" | "field" | "offline_sync" | "seed"
      movement_type:
        | "check_in"
        | "temporary_handover"
        | "return"
        | "ownership_transfer"
        | "facility_transfer"
        | "reversal"
      operational_status:
        | "registered"
        | "in_facility"
        | "in_custody"
        | "ownership_transferred"
        | "inactive"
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
      account_status: ["active", "invited", "deactivated"],
      app_role: ["system_admin"],
      attachment_entity: ["vehicle", "movement", "maintenance"],
      audit_outcome: ["success", "denied", "failed"],
      facility_role: ["vehicle_analyst", "vehicle_admin", "vehicle_manager"],
      maintenance_priority: ["low", "medium", "high", "critical"],
      maintenance_status: [
        "reported",
        "scheduled",
        "in_progress",
        "completed",
        "closed",
        "cancelled",
      ],
      movement_source: ["web", "field", "offline_sync", "seed"],
      movement_type: [
        "check_in",
        "temporary_handover",
        "return",
        "ownership_transfer",
        "facility_transfer",
        "reversal",
      ],
      operational_status: [
        "registered",
        "in_facility",
        "in_custody",
        "ownership_transferred",
        "inactive",
      ],
    },
  },
} as const
