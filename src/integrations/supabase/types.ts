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
      admin_2fa: {
        Row: {
          backup_codes: string[] | null
          created_at: string
          enabled: boolean
          last_used_at: string | null
          secret: string
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_session_id: string | null
        }
        ComputedFields: never
        Insert: {
          backup_codes?: string[] | null
          created_at?: string
          enabled?: boolean
          last_used_at?: string | null
          secret: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_session_id?: string | null
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string
          enabled?: boolean
          last_used_at?: string | null
          secret?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_session_id?: string | null
        }
        Relationships: []
      }
      admin_activity_logs: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      admin_ip_allowlist: {
        Row: {
          cidr: string
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          label: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cidr: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          label?: string | null
          updated_at?: string
        }
        Update: {
          cidr?: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          label?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      affiliate_settings: {
        Row: {
          cookie_days: number
          default_percent: number
          enabled: boolean
          id: string
          min_transfer: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cookie_days?: number
          default_percent?: number
          enabled?: boolean
          id?: string
          min_transfer?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cookie_days?: number
          default_percent?: number
          enabled?: boolean
          id?: string
          min_transfer?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      affiliate_wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          direction: string
          id: string
          order_id: string | null
          product_snapshot: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction?: string
          id?: string
          order_id?: string | null
          product_snapshot?: Json | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction?: string
          id?: string
          order_id?: string | null
          product_snapshot?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      affiliate_wallets: {
        Row: {
          balance: number
          created_at: string
          id: string
          total_earned: number
          total_transferred: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          total_earned?: number
          total_transferred?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          total_earned?: number
          total_transferred?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
          type?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
          type?: string
        }
        Relationships: []
      }
      billing_package_items: {
        Row: {
          created_at: string
          hsn_code: string | null
          id: string
          line_total: number
          package_id: string
          product_name: string
          quantity: number
          sort_order: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hsn_code?: string | null
          id?: string
          line_total?: number
          package_id: string
          product_name: string
          quantity?: number
          sort_order?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          hsn_code?: string | null
          id?: string
          line_total?: number
          package_id?: string
          product_name?: string
          quantity?: number
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "billing_package_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "billing_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_packages: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          description: string | null
          gst_percent: number
          id: string
          name: string
          sort_order: number
          target_total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          gst_percent?: number
          id?: string
          name: string
          sort_order?: number
          target_total?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          gst_percent?: number
          id?: string
          name?: string
          sort_order?: number
          target_total?: number
          updated_at?: string
        }
        Relationships: []
      }
      binary_pv_history: {
        Row: {
          cf_left_after: number
          cf_right_after: number
          created_at: string
          event_type: string
          id: string
          left_after: number
          left_before: number
          matched_pv: number
          member_id: string
          note: string | null
          package: string | null
          pairs: number
          plus_out_left_pv: number
          plus_out_right_pv: number
          pv_added: number
          right_after: number
          right_before: number
          side: string
          source_member_id: string | null
          source_user_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cf_left_after?: number
          cf_right_after?: number
          created_at?: string
          event_type?: string
          id?: string
          left_after?: number
          left_before?: number
          matched_pv?: number
          member_id: string
          note?: string | null
          package?: string | null
          pairs?: number
          plus_out_left_pv?: number
          plus_out_right_pv?: number
          pv_added: number
          right_after?: number
          right_before?: number
          side: string
          source_member_id?: string | null
          source_user_id?: string | null
          user_id: string
        }
        Update: {
          cf_left_after?: number
          cf_right_after?: number
          created_at?: string
          event_type?: string
          id?: string
          left_after?: number
          left_before?: number
          matched_pv?: number
          member_id?: string
          note?: string | null
          package?: string | null
          pairs?: number
          plus_out_left_pv?: number
          plus_out_right_pv?: number
          pv_added?: number
          right_after?: number
          right_before?: number
          side?: string
          source_member_id?: string | null
          source_user_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      business_reset_backups: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          snapshot: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          snapshot?: NonNullable<Json>
        }
        Relationships: []
      }
      business_reset_logs: {
        Row: {
          admin_code: string | null
          admin_id: string | null
          admin_name: string | null
          backup_id: string | null
          created_at: string
          error_message: string | null
          id: string
          records_reset: NonNullable<Json>
          reset_orders: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_code?: string | null
          admin_id?: string | null
          admin_name?: string | null
          backup_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          records_reset?: NonNullable<Json>
          reset_orders?: boolean
          status?: string
        }
        Update: {
          admin_code?: string | null
          admin_id?: string | null
          admin_name?: string | null
          backup_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          records_reset?: NonNullable<Json>
          reset_orders?: boolean
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_reset_logs_backup_id_fkey"
            columns: ["backup_id"]
            isOneToOne: false
            referencedRelation: "business_reset_backups"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          admin_number: string
          catalogue_link: string | null
          company_address: string | null
          company_name: string
          gstin: string | null
          id: string
          invoice_gst_percent: number | null
          logo_url: string | null
          training_link: string | null
          updated_at: string
          upi_id: string | null
          welcome_template: string | null
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          admin_number?: string
          catalogue_link?: string | null
          company_address?: string | null
          company_name?: string
          gstin?: string | null
          id?: string
          invoice_gst_percent?: number | null
          logo_url?: string | null
          training_link?: string | null
          updated_at?: string
          upi_id?: string | null
          welcome_template?: string | null
          whatsapp_number?: string
        }
        Update: {
          admin_number?: string
          catalogue_link?: string | null
          company_address?: string | null
          company_name?: string
          gstin?: string | null
          id?: string
          invoice_gst_percent?: number | null
          logo_url?: string | null
          training_link?: string | null
          updated_at?: string
          upi_id?: string | null
          welcome_template?: string | null
          whatsapp_number?: string
        }
        Relationships: []
      }
      complaints: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          notes: string | null
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          notes?: string | null
          status?: string
          type?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          notes?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaints_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_care"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_documents: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          expiry_date: string | null
          file_name: string | null
          file_path: string
          folder: string
          id: string
          notes: string | null
          status: string
          title: string
          updated_at: string
          uploaded_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          expiry_date?: string | null
          file_name?: string | null
          file_path: string
          folder: string
          id?: string
          notes?: string | null
          status?: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          expiry_date?: string | null
          file_name?: string | null
          file_path?: string
          folder?: string
          id?: string
          notes?: string | null
          status?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
        }
        Relationships: []
      }
      compliance_officers: {
        Row: {
          address: string | null
          appointment_date: string | null
          appointment_letter_path: string | null
          created_at: string
          designation: string | null
          effective_date: string | null
          email: string | null
          id: string
          mobile: string | null
          name: string
          officer_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          appointment_date?: string | null
          appointment_letter_path?: string | null
          created_at?: string
          designation?: string | null
          effective_date?: string | null
          email?: string | null
          id?: string
          mobile?: string | null
          name: string
          officer_type: string
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          appointment_date?: string | null
          appointment_letter_path?: string | null
          created_at?: string
          designation?: string | null
          effective_date?: string | null
          email?: string | null
          id?: string
          mobile?: string | null
          name?: string
          officer_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_lead_activities: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          payload: Json | null
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          payload?: Json | null
          type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          payload?: Json | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_leads: {
        Row: {
          assigned_to: string | null
          city: string | null
          converted_user_id: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          interest: string
          last_contacted_at: string | null
          mobile: string | null
          name: string
          next_followup_at: string | null
          notes: string | null
          raw_payload: Json | null
          score: number
          source: string
          state: string | null
          status: string
          updated_at: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          city?: string | null
          converted_user_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          interest?: string
          last_contacted_at?: string | null
          mobile?: string | null
          name: string
          next_followup_at?: string | null
          notes?: string | null
          raw_payload?: Json | null
          score?: number
          source?: string
          state?: string | null
          status?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          assigned_to?: string | null
          city?: string | null
          converted_user_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          interest?: string
          last_contacted_at?: string | null
          mobile?: string | null
          name?: string
          next_followup_at?: string | null
          notes?: string | null
          raw_payload?: Json | null
          score?: number
          source?: string
          state?: string | null
          status?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      customer_care: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          issue: string | null
          mobile: string
          name: string
          product: string | null
          purchase_date: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          issue?: string | null
          mobile: string
          name: string
          product?: string | null
          purchase_date?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          issue?: string | null
          mobile?: string
          name?: string
          product?: string | null
          purchase_date?: string | null
          status?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          created_by: string | null
          customer_code: string
          email: string | null
          gstin: string | null
          id: string
          mobile: string | null
          name: string
          pincode: string | null
          state: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_code: string
          email?: string | null
          gstin?: string | null
          id?: string
          mobile?: string | null
          name: string
          pincode?: string | null
          state?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_code?: string
          email?: string | null
          gstin?: string | null
          id?: string
          mobile?: string | null
          name?: string
          pincode?: string | null
          state?: string
        }
        Relationships: []
      }
      daily_quotes: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          language: string
          quote_text: string
          quote_text_ta: string | null
          sort_order: number
          tag: string
          tag_ta: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          language?: string
          quote_text: string
          quote_text_ta?: string | null
          sort_order?: number
          tag?: string
          tag_ta?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          language?: string
          quote_text?: string
          quote_text_ta?: string | null
          sort_order?: number
          tag?: string
          tag_ta?: string | null
        }
        Relationships: []
      }
      direct_referral_package_overrides: {
        Row: {
          enabled: boolean
          id: string
          mode: string
          package_code: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: string
          mode?: string
          package_code: string
          updated_at?: string
          value?: number
        }
        Update: {
          enabled?: boolean
          id?: string
          mode?: string
          package_code?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      direct_referral_settings: {
        Row: {
          credit_on_activation: boolean
          credit_on_order: boolean
          enabled: boolean
          global_mode: string
          global_value: number
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          credit_on_activation?: boolean
          credit_on_order?: boolean
          enabled?: boolean
          global_mode?: string
          global_value?: number
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          credit_on_activation?: boolean
          credit_on_order?: boolean
          enabled?: boolean
          global_mode?: string
          global_value?: number
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      direct_seller_onboarding: {
        Row: {
          admin_approved_at: string | null
          admin_approved_by: string | null
          created_at: string
          final_submitted_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_approved_at?: string | null
          admin_approved_by?: string | null
          created_at?: string
          final_submitted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_approved_at?: string | null
          admin_approved_by?: string | null
          created_at?: string
          final_submitted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      direct_wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          direction: string
          event_type: string
          id: string
          package_type: string | null
          referred_user_id: string | null
          source_ref_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction?: string
          event_type: string
          id?: string
          package_type?: string | null
          referred_user_id?: string | null
          source_ref_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction?: string
          event_type?: string
          id?: string
          package_type?: string | null
          referred_user_id?: string | null
          source_ref_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      direct_wallets: {
        Row: {
          balance: number
          created_at: string
          id: string
          total_earned: number
          total_transferred: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          total_earned?: number
          total_transferred?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          total_earned?: number
          total_transferred?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      distributor_leads: {
        Row: {
          city: string | null
          created_at: string
          full_name: string
          id: string
          interest: string | null
          interested_products: string | null
          mobile: string
          notes: string | null
          source: string | null
          state: string
          status: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          full_name: string
          id?: string
          interest?: string | null
          interested_products?: string | null
          mobile: string
          notes?: string | null
          source?: string | null
          state?: string
          status?: string
          whatsapp_number?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          full_name?: string
          id?: string
          interest?: string | null
          interested_products?: string | null
          mobile?: string
          notes?: string | null
          source?: string | null
          state?: string
          status?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          account_number: string | null
          bank_name: string | null
          basic_salary: number
          created_at: string
          created_by: string | null
          designation: string | null
          email: string | null
          employee_code: string
          id: string
          ifsc_code: string | null
          mobile: string | null
          name: string
          pan_number: string | null
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          bank_name?: string | null
          basic_salary?: number
          created_at?: string
          created_by?: string | null
          designation?: string | null
          email?: string | null
          employee_code: string
          id?: string
          ifsc_code?: string | null
          mobile?: string | null
          name: string
          pan_number?: string | null
        }
        Update: {
          account_number?: string | null
          bank_name?: string | null
          basic_salary?: number
          created_at?: string
          created_by?: string | null
          designation?: string | null
          email?: string | null
          employee_code?: string
          id?: string
          ifsc_code?: string | null
          mobile?: string | null
          name?: string
          pan_number?: string | null
        }
        Relationships: []
      }
      epin_transaction_log: {
        Row: {
          action: string
          created_at: string
          epin_id: string | null
          from_entity: string | null
          id: string
          notes: string | null
          performed_by: string | null
          to_entity: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          epin_id?: string | null
          from_entity?: string | null
          id?: string
          notes?: string | null
          performed_by?: string | null
          to_entity?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          epin_id?: string | null
          from_entity?: string | null
          id?: string
          notes?: string | null
          performed_by?: string | null
          to_entity?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "epin_transaction_log_epin_id_fkey"
            columns: ["epin_id"]
            isOneToOne: false
            referencedRelation: "epins"
            referencedColumns: ["id"]
          },
        ]
      }
      epin_transfers: {
        Row: {
          created_at: string
          epin_count: number
          id: string
          notes: string | null
          package_type: string | null
          to_center_id: string | null
          to_user_id: string | null
          transferred_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          epin_count?: number
          id?: string
          notes?: string | null
          package_type?: string | null
          to_center_id?: string | null
          to_user_id?: string | null
          transferred_by?: string | null
        }
        Update: {
          created_at?: string
          epin_count?: number
          id?: string
          notes?: string | null
          package_type?: string | null
          to_center_id?: string | null
          to_user_id?: string | null
          transferred_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "epin_transfers_to_center_id_fkey"
            columns: ["to_center_id"]
            isOneToOne: false
            referencedRelation: "service_centers"
            referencedColumns: ["id"]
          },
        ]
      }
      epins: {
        Row: {
          assigned_to_center: string | null
          assigned_to_user: string | null
          batch_id: string | null
          created_at: string
          generated_by: string | null
          id: string
          locked: boolean
          package_amount: number
          package_id: string | null
          package_pv: number
          package_type: string
          pin_code: string
          status: string
          transferred_at: string | null
          used_at: string | null
          used_by_user: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to_center?: string | null
          assigned_to_user?: string | null
          batch_id?: string | null
          created_at?: string
          generated_by?: string | null
          id?: string
          locked?: boolean
          package_amount?: number
          package_id?: string | null
          package_pv?: number
          package_type: string
          pin_code: string
          status?: string
          transferred_at?: string | null
          used_at?: string | null
          used_by_user?: string | null
        }
        Update: {
          assigned_to_center?: string | null
          assigned_to_user?: string | null
          batch_id?: string | null
          created_at?: string
          generated_by?: string | null
          id?: string
          locked?: boolean
          package_amount?: number
          package_id?: string | null
          package_pv?: number
          package_type?: string
          pin_code?: string
          status?: string
          transferred_at?: string | null
          used_at?: string | null
          used_by_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "epins_assigned_to_center_fkey"
            columns: ["assigned_to_center"]
            isOneToOne: false
            referencedRelation: "service_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "epins_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      festival_greetings: {
        Row: {
          active: boolean
          countdown_days: number
          created_at: string
          created_by: string | null
          cta_link: string | null
          cta_text: string | null
          cta_text_ta: string | null
          end_date: string
          greeting_message: string
          greeting_message_ta: string | null
          greeting_title: string
          greeting_title_ta: string | null
          icon: string | null
          id: string
          name: string
          start_date: string
          theme: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          countdown_days?: number
          created_at?: string
          created_by?: string | null
          cta_link?: string | null
          cta_text?: string | null
          cta_text_ta?: string | null
          end_date: string
          greeting_message: string
          greeting_message_ta?: string | null
          greeting_title: string
          greeting_title_ta?: string | null
          icon?: string | null
          id?: string
          name: string
          start_date: string
          theme?: string
        }
        Update: {
          active?: boolean
          countdown_days?: number
          created_at?: string
          created_by?: string | null
          cta_link?: string | null
          cta_text?: string | null
          cta_text_ta?: string | null
          end_date?: string
          greeting_message?: string
          greeting_message_ta?: string | null
          greeting_title?: string
          greeting_title_ta?: string | null
          icon?: string | null
          id?: string
          name?: string
          start_date?: string
          theme?: string
        }
        Relationships: []
      }
      financial_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_kind: string
          amount: number | null
          created_at: string
          id: string
          new_balance: number | null
          new_status: string | null
          old_status: string | null
          previous_balance: number | null
          reason: string | null
          reference_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_kind?: string
          amount?: number | null
          created_at?: string
          id?: string
          new_balance?: number | null
          new_status?: string | null
          old_status?: string | null
          previous_balance?: number | null
          reason?: string | null
          reference_id?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_kind?: string
          amount?: number | null
          created_at?: string
          id?: string
          new_balance?: number | null
          new_status?: string | null
          old_status?: string | null
          previous_balance?: number | null
          reason?: string | null
          reference_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      follow_ups: {
        Row: {
          completed_date: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          follow_up_number: number
          id: string
          notes: string | null
          prospect_id: string | null
          scheduled_date: string
          type: string
        }
        ComputedFields: never
        Insert: {
          completed_date?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          follow_up_number?: number
          id?: string
          notes?: string | null
          prospect_id?: string | null
          scheduled_date: string
          type?: string
        }
        Update: {
          completed_date?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          follow_up_number?: number
          id?: string
          notes?: string | null
          prospect_id?: string | null
          scheduled_date?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_care"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      fraud_flags: {
        Row: {
          flagged_at: string
          flagged_by: string | null
          id: string
          is_blocked: boolean
          notes: string | null
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          flagged_at?: string
          flagged_by?: string | null
          id?: string
          is_blocked?: boolean
          notes?: string | null
          reason?: string | null
          user_id: string
        }
        Update: {
          flagged_at?: string
          flagged_by?: string | null
          id?: string
          is_blocked?: boolean
          notes?: string | null
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      gallery_items: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          image_url: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url: string
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      grievance_ticket_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          from_status: string | null
          id: string
          remarks: string | null
          ticket_id: string
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          remarks?: string | null
          ticket_id: string
          to_status?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          remarks?: string | null
          ticket_id?: string
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grievance_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "grievance_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      grievance_tickets: {
        Row: {
          assigned_officer_id: string | null
          category: string
          created_at: string
          description: string
          email: string | null
          id: string
          member_code: string | null
          mobile: string
          name: string
          priority: string
          resolution_remarks: string | null
          resolved_at: string | null
          response_at: string | null
          status: string
          ticket_no: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_officer_id?: string | null
          category: string
          created_at?: string
          description: string
          email?: string | null
          id?: string
          member_code?: string | null
          mobile: string
          name: string
          priority?: string
          resolution_remarks?: string | null
          resolved_at?: string | null
          response_at?: string | null
          status?: string
          ticket_no: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          assigned_officer_id?: string | null
          category?: string
          created_at?: string
          description?: string
          email?: string | null
          id?: string
          member_code?: string | null
          mobile?: string
          name?: string
          priority?: string
          resolution_remarks?: string | null
          resolved_at?: string | null
          response_at?: string | null
          status?: string
          ticket_no?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grievance_tickets_assigned_officer_id_fkey"
            columns: ["assigned_officer_id"]
            isOneToOne: false
            referencedRelation: "compliance_officers"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          description: string
          gst_percent: number
          hsn_code: string | null
          id: string
          invoice_id: string
          price: number
          product_id: string | null
          quantity: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          description: string
          gst_percent?: number
          hsn_code?: string | null
          id?: string
          invoice_id: string
          price?: number
          product_id?: string | null
          quantity?: number
        }
        Update: {
          amount?: number
          description?: string
          gst_percent?: number
          hsn_code?: string | null
          id?: string
          invoice_id?: string
          price?: number
          product_id?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          cgst: number
          company_state: string
          created_at: string
          created_by: string | null
          customer_id: string
          due_date: string | null
          id: string
          igst: number
          invoice_date: string
          invoice_number: string
          is_igst: boolean
          notes: string | null
          sgst: number
          subtotal: number
          total: number
          upi_id: string | null
        }
        ComputedFields: never
        Insert: {
          cgst?: number
          company_state?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          due_date?: string | null
          id?: string
          igst?: number
          invoice_date?: string
          invoice_number: string
          is_igst?: boolean
          notes?: string | null
          sgst?: number
          subtotal?: number
          total?: number
          upi_id?: string | null
        }
        Update: {
          cgst?: number
          company_state?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          due_date?: string | null
          id?: string
          igst?: number
          invoice_date?: string
          invoice_number?: string
          is_igst?: boolean
          notes?: string | null
          sgst?: number
          subtotal?: number
          total?: number
          upi_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          id: string
          member_code: string | null
          page_slug: string
          status: string
          user_id: string
          version: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          member_code?: string | null
          page_slug: string
          status?: string
          user_id: string
          version: number
          version_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          member_code?: string | null
          page_slug?: string
          status?: string
          user_id?: string
          version?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_acceptances_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "legal_page_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_page_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          change_note: string | null
          content: string
          created_at: string
          created_by: string | null
          id: string
          page_id: string
          published_at: string | null
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          change_note?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          page_id: string
          published_at?: string | null
          status?: string
          updated_at?: string
          version: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          change_note?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          page_id?: string
          published_at?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "legal_page_versions_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "legal_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_pages: {
        Row: {
          created_at: string
          id: string
          published_at: string | null
          published_content: string | null
          published_version: number | null
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          published_at?: string | null
          published_content?: string | null
          published_version?: number | null
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          published_at?: string | null
          published_content?: string | null
          published_version?: number | null
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      managed_distributors: {
        Row: {
          city: string | null
          coaching_notes: string | null
          created_at: string
          created_by: string | null
          id: string
          join_date: string
          last_activity: string | null
          mobile: string
          name: string
          prospect_id: string | null
          rank: string | null
          sponsor_name: string | null
          starter_package: string | null
          status: string
          team_count: number
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          coaching_notes?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          join_date?: string
          last_activity?: string | null
          mobile: string
          name: string
          prospect_id?: string | null
          rank?: string | null
          sponsor_name?: string | null
          starter_package?: string | null
          status?: string
          team_count?: number
        }
        Update: {
          city?: string | null
          coaching_notes?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          join_date?: string
          last_activity?: string | null
          mobile?: string
          name?: string
          prospect_id?: string | null
          rank?: string | null
          sponsor_name?: string | null
          starter_package?: string | null
          status?: string
          team_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "managed_distributors_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          location: string | null
          meeting_link: string | null
          mode: string
          notes: string | null
          prospect_id: string
          scheduled_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          meeting_link?: string | null
          mode?: string
          notes?: string | null
          prospect_id: string
          scheduled_at: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          meeting_link?: string | null
          mode?: string
          notes?: string | null
          prospect_id?: string
          scheduled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      mlm_commission_settings: {
        Row: {
          admin_charge_percent: number
          binary_capping_type: string
          binary_ceiling_pair: number
          daily_cap_amount: number
          delivery_charge: number
          id: string
          min_withdrawal: number
          monthly_cap_amount: number
          repurchase_deduct_percent: number
          tds_percent: number
          updated_at: string
          updated_by: string | null
          weekly_cap_amount: number
        }
        ComputedFields: never
        Insert: {
          admin_charge_percent?: number
          binary_capping_type?: string
          binary_ceiling_pair?: number
          daily_cap_amount?: number
          delivery_charge?: number
          id?: string
          min_withdrawal?: number
          monthly_cap_amount?: number
          repurchase_deduct_percent?: number
          tds_percent?: number
          updated_at?: string
          updated_by?: string | null
          weekly_cap_amount?: number
        }
        Update: {
          admin_charge_percent?: number
          binary_capping_type?: string
          binary_ceiling_pair?: number
          daily_cap_amount?: number
          delivery_charge?: number
          id?: string
          min_withdrawal?: number
          monthly_cap_amount?: number
          repurchase_deduct_percent?: number
          tds_percent?: number
          updated_at?: string
          updated_by?: string | null
          weekly_cap_amount?: number
        }
        Relationships: []
      }
      mlm_income: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          from_order_id: string | null
          from_user_id: string | null
          id: string
          status: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          description?: string | null
          from_order_id?: string | null
          from_user_id?: string | null
          id?: string
          status?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          from_order_id?: string | null
          from_user_id?: string | null
          id?: string
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      mlm_matching_income_logs: {
        Row: {
          admin_charge: number
          created_at: string
          description: string | null
          gross_amount: number
          id: string
          matching_pv: number
          net_amount: number
          pairs_matched: number
          repurchase_amount: number
          slab_id: string | null
          tds_amount: number
          user_id: string
          week_tag: string | null
        }
        ComputedFields: never
        Insert: {
          admin_charge?: number
          created_at?: string
          description?: string | null
          gross_amount?: number
          id?: string
          matching_pv?: number
          net_amount?: number
          pairs_matched?: number
          repurchase_amount?: number
          slab_id?: string | null
          tds_amount?: number
          user_id: string
          week_tag?: string | null
        }
        Update: {
          admin_charge?: number
          created_at?: string
          description?: string | null
          gross_amount?: number
          id?: string
          matching_pv?: number
          net_amount?: number
          pairs_matched?: number
          repurchase_amount?: number
          slab_id?: string | null
          tds_amount?: number
          user_id?: string
          week_tag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mlm_matching_income_logs_slab_id_fkey"
            columns: ["slab_id"]
            isOneToOne: false
            referencedRelation: "mlm_pair_matching_slabs"
            referencedColumns: ["id"]
          },
        ]
      }
      mlm_members: {
        Row: {
          admin_notes: string | null
          carry_forward_left_bv: number
          carry_forward_right_bv: number
          cf_left_count: number
          cf_left_pv: number
          cf_repurchase_left_pv: number
          cf_repurchase_right_pv: number
          cf_right_count: number
          cf_right_pv: number
          created_at: string
          daily_income: number
          eligible_rank: string | null
          id: string
          join_package: string | null
          last_income_date: string | null
          last_income_week: string | null
          last_pair_date: string | null
          last_pv_date: string | null
          last_pv_month: string | null
          last_pv_week: string | null
          last_repurchase_income_date: string | null
          last_repurchase_income_week: string | null
          left_active_count: number
          left_bv: number
          lifetime_pv: number
          matched_pv_total: number
          member_code: string | null
          month_pv: number
          paid_commission: number
          payment_method: string | null
          payment_screenshot_url: string | null
          pending_commission: number
          placement_parent_id: string | null
          position: string | null
          rank: string
          rank_admin_note: string | null
          rank_note_visible: boolean
          rank_status: string
          rank_updated_at: string | null
          registration_status: string
          repurchase_daily_income: number
          repurchase_left_pv: number
          repurchase_right_pv: number
          repurchase_weekly_income: number
          right_active_count: number
          right_bv: number
          self_pv: number
          sponsor_id: string | null
          status: string
          today_matched_pairs: number
          today_pair_commission: number
          today_pairs: number
          today_pv: number
          today_repurchase_pairs: number
          total_left_bv: number
          total_left_pv: number
          total_matched_pairs: number
          total_pair_commission: number
          total_pairs: number
          total_repurchase_pairs: number
          total_right_bv: number
          total_right_pv: number
          updated_at: string
          user_id: string
          week_pv: number
          weekly_income: number
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          carry_forward_left_bv?: number
          carry_forward_right_bv?: number
          cf_left_count?: number
          cf_left_pv?: number
          cf_repurchase_left_pv?: number
          cf_repurchase_right_pv?: number
          cf_right_count?: number
          cf_right_pv?: number
          created_at?: string
          daily_income?: number
          eligible_rank?: string | null
          id?: string
          join_package?: string | null
          last_income_date?: string | null
          last_income_week?: string | null
          last_pair_date?: string | null
          last_pv_date?: string | null
          last_pv_month?: string | null
          last_pv_week?: string | null
          last_repurchase_income_date?: string | null
          last_repurchase_income_week?: string | null
          left_active_count?: number
          left_bv?: number
          lifetime_pv?: number
          matched_pv_total?: number
          member_code?: string | null
          month_pv?: number
          paid_commission?: number
          payment_method?: string | null
          payment_screenshot_url?: string | null
          pending_commission?: number
          placement_parent_id?: string | null
          position?: string | null
          rank?: string
          rank_admin_note?: string | null
          rank_note_visible?: boolean
          rank_status?: string
          rank_updated_at?: string | null
          registration_status?: string
          repurchase_daily_income?: number
          repurchase_left_pv?: number
          repurchase_right_pv?: number
          repurchase_weekly_income?: number
          right_active_count?: number
          right_bv?: number
          self_pv?: number
          sponsor_id?: string | null
          status?: string
          today_matched_pairs?: number
          today_pair_commission?: number
          today_pairs?: number
          today_pv?: number
          today_repurchase_pairs?: number
          total_left_bv?: number
          total_left_pv?: number
          total_matched_pairs?: number
          total_pair_commission?: number
          total_pairs?: number
          total_repurchase_pairs?: number
          total_right_bv?: number
          total_right_pv?: number
          updated_at?: string
          user_id: string
          week_pv?: number
          weekly_income?: number
        }
        Update: {
          admin_notes?: string | null
          carry_forward_left_bv?: number
          carry_forward_right_bv?: number
          cf_left_count?: number
          cf_left_pv?: number
          cf_repurchase_left_pv?: number
          cf_repurchase_right_pv?: number
          cf_right_count?: number
          cf_right_pv?: number
          created_at?: string
          daily_income?: number
          eligible_rank?: string | null
          id?: string
          join_package?: string | null
          last_income_date?: string | null
          last_income_week?: string | null
          last_pair_date?: string | null
          last_pv_date?: string | null
          last_pv_month?: string | null
          last_pv_week?: string | null
          last_repurchase_income_date?: string | null
          last_repurchase_income_week?: string | null
          left_active_count?: number
          left_bv?: number
          lifetime_pv?: number
          matched_pv_total?: number
          member_code?: string | null
          month_pv?: number
          paid_commission?: number
          payment_method?: string | null
          payment_screenshot_url?: string | null
          pending_commission?: number
          placement_parent_id?: string | null
          position?: string | null
          rank?: string
          rank_admin_note?: string | null
          rank_note_visible?: boolean
          rank_status?: string
          rank_updated_at?: string | null
          registration_status?: string
          repurchase_daily_income?: number
          repurchase_left_pv?: number
          repurchase_right_pv?: number
          repurchase_weekly_income?: number
          right_active_count?: number
          right_bv?: number
          self_pv?: number
          sponsor_id?: string | null
          status?: string
          today_matched_pairs?: number
          today_pair_commission?: number
          today_pairs?: number
          today_pv?: number
          today_repurchase_pairs?: number
          total_left_bv?: number
          total_left_pv?: number
          total_matched_pairs?: number
          total_pair_commission?: number
          total_pairs?: number
          total_repurchase_pairs?: number
          total_right_bv?: number
          total_right_pv?: number
          updated_at?: string
          user_id?: string
          week_pv?: number
          weekly_income?: number
        }
        Relationships: [
          {
            foreignKeyName: "mlm_members_placement_parent_id_fkey"
            columns: ["placement_parent_id"]
            isOneToOne: false
            referencedRelation: "mlm_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mlm_members_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "mlm_members"
            referencedColumns: ["id"]
          },
        ]
      }
      mlm_package_products: {
        Row: {
          created_at: string
          id: string
          package_id: string
          product_id: string | null
          product_name: string
          quantity: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          package_id: string
          product_id?: string | null
          product_name: string
          quantity?: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          package_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "mlm_package_products_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "mlm_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      mlm_package_purchases: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          package_id: string | null
          package_name: string
          payment_method: string | null
          payment_status: string
          pv: number
          reference_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          package_id?: string | null
          package_name: string
          payment_method?: string | null
          payment_status?: string
          pv?: number
          reference_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          package_id?: string | null
          package_name?: string
          payment_method?: string | null
          payment_status?: string
          pv?: number
          reference_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mlm_package_purchases_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "mlm_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      mlm_packages: {
        Row: {
          active: boolean
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          image_url: string | null
          name: string
          pv: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          name: string
          pv?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          pv?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      mlm_pair_matching_slabs: {
        Row: {
          active: boolean
          created_at: string
          id: string
          matching_pv: number
          pair_income: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          matching_pv: number
          pair_income: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          matching_pv?: number
          pair_income?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      mlm_position_history: {
        Row: {
          from_position: string | null
          id: string
          notes: string | null
          pair_count: number
          reward_paid: number
          to_position: string
          upgraded_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          from_position?: string | null
          id?: string
          notes?: string | null
          pair_count?: number
          reward_paid?: number
          to_position: string
          upgraded_at?: string
          user_id: string
        }
        Update: {
          from_position?: string | null
          id?: string
          notes?: string | null
          pair_count?: number
          reward_paid?: number
          to_position?: string
          upgraded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mlm_positions: {
        Row: {
          active: boolean
          created_at: string
          id: string
          is_top_position: boolean
          name: string
          pair_count: number
          required_self_pv: number
          required_team_pv: number
          reward: number
          reward_description: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          is_top_position?: boolean
          name: string
          pair_count?: number
          required_self_pv?: number
          required_team_pv?: number
          reward?: number
          reward_description?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          is_top_position?: boolean
          name?: string
          pair_count?: number
          required_self_pv?: number
          required_team_pv?: number
          reward?: number
          reward_description?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      mlm_settings: {
        Row: {
          description: string | null
          id: string
          setting_key: string
          setting_value: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          setting_key: string
          setting_value: string
          updated_at?: string
        }
        Update: {
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      mlm_withdrawal_settings: {
        Row: {
          allowed_days: string
          id: string
          is_enabled: boolean
          max_amount: number
          min_amount: number
          processing_days: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_days?: string
          id?: string
          is_enabled?: boolean
          max_amount?: number
          min_amount?: number
          processing_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allowed_days?: string
          id?: string
          is_enabled?: boolean
          max_amount?: number
          min_amount?: number
          processing_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      notification_events: {
        Row: {
          created_at: string
          email: string
          email_attempts: number
          email_error: string | null
          email_sent_at: string | null
          email_status: string
          event_key: string
          id: string
          member_code: string
          member_name: string
          member_status: string
          mobile: string
          registration_date: string
          sponsor_id: string | null
          updated_at: string
          user_id: string | null
          whatsapp_sent_at: string | null
          whatsapp_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          email_attempts?: number
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: string
          event_key: string
          id?: string
          member_code: string
          member_name: string
          member_status?: string
          mobile: string
          registration_date?: string
          sponsor_id?: string | null
          updated_at?: string
          user_id?: string | null
          whatsapp_sent_at?: string | null
          whatsapp_status?: string
        }
        Update: {
          created_at?: string
          email?: string
          email_attempts?: number
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: string
          event_key?: string
          id?: string
          member_code?: string
          member_name?: string
          member_status?: string
          mobile?: string
          registration_date?: string
          sponsor_id?: string | null
          updated_at?: string
          user_id?: string | null
          whatsapp_sent_at?: string | null
          whatsapp_status?: string
        }
        Relationships: []
      }
      notification_settings: {
        Row: {
          email_body: string
          email_enabled: boolean
          email_subject: string
          id: boolean
          updated_at: string
          whatsapp_enabled: boolean
          whatsapp_template: string
        }
        ComputedFields: never
        Insert: {
          email_body?: string
          email_enabled?: boolean
          email_subject?: string
          id?: boolean
          updated_at?: string
          whatsapp_enabled?: boolean
          whatsapp_template?: string
        }
        Update: {
          email_body?: string
          email_enabled?: boolean
          email_subject?: string
          id?: boolean
          updated_at?: string
          whatsapp_enabled?: boolean
          whatsapp_template?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          order_id: string
          product_id: string | null
          product_image: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total?: number
          order_id: string
          product_id?: string | null
          product_image?: string | null
          product_name: string
          quantity?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_image?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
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
          affiliate_commission: number
          affiliate_member_code: string | null
          affiliate_user_id: string | null
          courier_name: string | null
          created_at: string
          guest_email: string | null
          guest_mobile: string | null
          guest_name: string | null
          id: string
          is_repurchase: boolean
          notes: string | null
          order_number: string
          order_status: string
          payment_method: string | null
          payment_status: string
          pv_credited: boolean
          razorpay_amount: number
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          razorpay_signature: string | null
          repurchase_used: number
          shipping_address: string
          shipping_address_line2: string | null
          shipping_charge: number
          shipping_city: string
          shipping_country: string | null
          shipping_pincode: string
          shipping_state: string
          status_history: NonNullable<Json>
          subtotal: number
          total: number
          total_pv: number
          tracking_number: string | null
          tracking_url: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_commission?: number
          affiliate_member_code?: string | null
          affiliate_user_id?: string | null
          courier_name?: string | null
          created_at?: string
          guest_email?: string | null
          guest_mobile?: string | null
          guest_name?: string | null
          id?: string
          is_repurchase?: boolean
          notes?: string | null
          order_number?: string
          order_status?: string
          payment_method?: string | null
          payment_status?: string
          pv_credited?: boolean
          razorpay_amount?: number
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_signature?: string | null
          repurchase_used?: number
          shipping_address: string
          shipping_address_line2?: string | null
          shipping_charge?: number
          shipping_city: string
          shipping_country?: string | null
          shipping_pincode: string
          shipping_state: string
          status_history?: NonNullable<Json>
          subtotal?: number
          total?: number
          total_pv?: number
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          affiliate_commission?: number
          affiliate_member_code?: string | null
          affiliate_user_id?: string | null
          courier_name?: string | null
          created_at?: string
          guest_email?: string | null
          guest_mobile?: string | null
          guest_name?: string | null
          id?: string
          is_repurchase?: boolean
          notes?: string | null
          order_number?: string
          order_status?: string
          payment_method?: string | null
          payment_status?: string
          pv_credited?: boolean
          razorpay_amount?: number
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_signature?: string | null
          repurchase_used?: number
          shipping_address?: string
          shipping_address_line2?: string | null
          shipping_charge?: number
          shipping_city?: string
          shipping_country?: string | null
          shipping_pincode?: string
          shipping_state?: string
          status_history?: NonNullable<Json>
          subtotal?: number
          total?: number
          total_pv?: number
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      package_items: {
        Row: {
          created_at: string
          gst_amount: number
          gst_percent: number
          hsn_code: string | null
          id: string
          line_total: number
          package_id: string
          product_id: string | null
          product_name: string
          quantity: number
          sort_order: number
          unit_dp: number
          unit_mrp: number
          unit_pv: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gst_amount?: number
          gst_percent: number
          hsn_code?: string | null
          id?: string
          line_total?: number
          package_id: string
          product_id?: string | null
          product_name: string
          quantity?: number
          sort_order?: number
          unit_dp?: number
          unit_mrp?: number
          unit_pv?: number
        }
        Update: {
          created_at?: string
          gst_amount?: number
          gst_percent?: number
          hsn_code?: string | null
          id?: string
          line_total?: number
          package_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          sort_order?: number
          unit_dp?: number
          unit_mrp?: number
          unit_pv?: number
        }
        Relationships: [
          {
            foreignKeyName: "package_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      package_items_backup_20261109: {
        Row: {
          created_at: string | null
          gst_amount: number | null
          gst_percent: number | null
          hsn_code: string | null
          id: string | null
          line_total: number | null
          package_id: string | null
          product_id: string | null
          product_name: string | null
          quantity: number | null
          sort_order: number | null
          unit_dp: number | null
          unit_mrp: number | null
          unit_pv: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          gst_amount?: number | null
          gst_percent?: number | null
          hsn_code?: string | null
          id?: string | null
          line_total?: number | null
          package_id?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          sort_order?: number | null
          unit_dp?: number | null
          unit_mrp?: number | null
          unit_pv?: number | null
        }
        Update: {
          created_at?: string | null
          gst_amount?: number | null
          gst_percent?: number | null
          hsn_code?: string | null
          id?: string | null
          line_total?: number | null
          package_id?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          sort_order?: number | null
          unit_dp?: number | null
          unit_mrp?: number | null
          unit_pv?: number | null
        }
        Relationships: []
      }
      packages: {
        Row: {
          active: boolean
          category: Database["public"]["Enums"]["package_category"]
          created_at: string
          created_by: string | null
          description: string | null
          gst_amount: number
          gst_percent: number
          id: string
          image_url: string | null
          invoice_amount: number
          legacy_mlm_package_id: string | null
          name: string
          pv_override: number | null
          sort_order: number
          total_dp: number
          total_mrp: number
          total_pv: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: Database["public"]["Enums"]["package_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          gst_amount?: number
          gst_percent?: number
          id?: string
          image_url?: string | null
          invoice_amount?: number
          legacy_mlm_package_id?: string | null
          name: string
          pv_override?: number | null
          sort_order?: number
          total_dp?: number
          total_mrp?: number
          total_pv?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: Database["public"]["Enums"]["package_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          gst_amount?: number
          gst_percent?: number
          id?: string
          image_url?: string | null
          invoice_amount?: number
          legacy_mlm_package_id?: string | null
          name?: string
          pv_override?: number | null
          sort_order?: number
          total_dp?: number
          total_mrp?: number
          total_pv?: number
          updated_at?: string
        }
        Relationships: []
      }
      packages_backup_20261109: {
        Row: {
          active: boolean | null
          category: Database["public"]["Enums"]["package_category"] | null
          created_at: string | null
          created_by: string | null
          description: string | null
          gst_amount: number | null
          gst_percent: number | null
          id: string | null
          image_url: string | null
          invoice_amount: number | null
          legacy_mlm_package_id: string | null
          name: string | null
          pv_override: number | null
          sort_order: number | null
          total_dp: number | null
          total_mrp: number | null
          total_pv: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          category?: Database["public"]["Enums"]["package_category"] | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          gst_amount?: number | null
          gst_percent?: number | null
          id?: string | null
          image_url?: string | null
          invoice_amount?: number | null
          legacy_mlm_package_id?: string | null
          name?: string | null
          pv_override?: number | null
          sort_order?: number | null
          total_dp?: number | null
          total_mrp?: number | null
          total_pv?: number | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          category?: Database["public"]["Enums"]["package_category"] | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          gst_amount?: number | null
          gst_percent?: number | null
          id?: string | null
          image_url?: string | null
          invoice_amount?: number | null
          legacy_mlm_package_id?: string | null
          name?: string | null
          pv_override?: number | null
          sort_order?: number | null
          total_dp?: number | null
          total_mrp?: number | null
          total_pv?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      pair_match_records: {
        Row: {
          commission_amount: number
          commission_status: string
          created_at: string
          id: string
          income_log_id: string | null
          left_count_consumed: number
          left_pv_consumed: number
          matching_ratio: string
          member_id: string
          net_amount: number
          pair_number: number
          processed_at: string
          right_count_consumed: number
          right_pv_consumed: number
          source_member_id: string | null
          strong_side: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commission_amount?: number
          commission_status?: string
          created_at?: string
          id?: string
          income_log_id?: string | null
          left_count_consumed?: number
          left_pv_consumed?: number
          matching_ratio: string
          member_id: string
          net_amount?: number
          pair_number: number
          processed_at?: string
          right_count_consumed?: number
          right_pv_consumed?: number
          source_member_id?: string | null
          strong_side?: string | null
          user_id: string
        }
        Update: {
          commission_amount?: number
          commission_status?: string
          created_at?: string
          id?: string
          income_log_id?: string | null
          left_count_consumed?: number
          left_pv_consumed?: number
          matching_ratio?: string
          member_id?: string
          net_amount?: number
          pair_number?: number
          processed_at?: string
          right_count_consumed?: number
          right_pv_consumed?: number
          source_member_id?: string | null
          strong_side?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payout_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          from_status: string | null
          id: string
          payout_request_id: string
          performed_by: string | null
          to_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          from_status?: string | null
          id?: string
          payout_request_id: string
          performed_by?: string | null
          to_status?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          from_status?: string | null
          id?: string
          payout_request_id?: string
          performed_by?: string | null
          to_status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_logs_payout_request_id_fkey"
            columns: ["payout_request_id"]
            isOneToOne: false
            referencedRelation: "payout_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_requests: {
        Row: {
          account_holder_name: string | null
          account_number: string | null
          admin_notes: string | null
          amount: number
          bank_name: string | null
          created_at: string
          failure_reason: string | null
          id: string
          ifsc_code: string | null
          is_auto: boolean
          paid_at: string | null
          payout_count_at_creation: number
          processed_at: string | null
          razorpay_fund_account_id: string | null
          razorpay_payout_id: string | null
          receipt_path: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          transaction_id: string | null
          updated_at: string
          upi_id: string | null
          user_id: string
          wallet_refunded: boolean
          week_tag: string
        }
        ComputedFields: never
        Insert: {
          account_holder_name?: string | null
          account_number?: string | null
          admin_notes?: string | null
          amount: number
          bank_name?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          ifsc_code?: string | null
          is_auto?: boolean
          paid_at?: string | null
          payout_count_at_creation?: number
          processed_at?: string | null
          razorpay_fund_account_id?: string | null
          razorpay_payout_id?: string | null
          receipt_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          upi_id?: string | null
          user_id: string
          wallet_refunded?: boolean
          week_tag: string
        }
        Update: {
          account_holder_name?: string | null
          account_number?: string | null
          admin_notes?: string | null
          amount?: number
          bank_name?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          ifsc_code?: string | null
          is_auto?: boolean
          paid_at?: string | null
          payout_count_at_creation?: number
          processed_at?: string | null
          razorpay_fund_account_id?: string | null
          razorpay_payout_id?: string | null
          receipt_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          upi_id?: string | null
          user_id?: string
          wallet_refunded?: boolean
          week_tag?: string
        }
        Relationships: []
      }
      payout_settings: {
        Row: {
          auto_payout_enabled: boolean
          id: string
          manual_review_threshold: number
          min_payout_amount: number
          notify_email: boolean
          notify_whatsapp: boolean
          payout_day_of_week: number
          payout_mode: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_payout_enabled?: boolean
          id?: string
          manual_review_threshold?: number
          min_payout_amount?: number
          notify_email?: boolean
          notify_whatsapp?: boolean
          payout_day_of_week?: number
          payout_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auto_payout_enabled?: boolean
          id?: string
          manual_review_threshold?: number
          min_payout_amount?: number
          notify_email?: boolean
          notify_whatsapp?: boolean
          payout_day_of_week?: number
          payout_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payslips: {
        Row: {
          basic: number
          bonus: number
          created_at: string
          created_by: string | null
          deductions: number
          employee_id: string
          hra: number
          id: string
          incentives: number
          month: number
          net_salary: number
          notes: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          basic?: number
          bonus?: number
          created_at?: string
          created_by?: string | null
          deductions?: number
          employee_id: string
          hra?: number
          id?: string
          incentives?: number
          month: number
          net_salary?: number
          notes?: string | null
          year: number
        }
        Update: {
          basic?: number
          bonus?: number
          created_at?: string
          created_by?: string | null
          deductions?: number
          employee_id?: string
          hra?: number
          id?: string
          incentives?: number
          month?: number
          net_salary?: number
          notes?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "payslips_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      popup_analytics: {
        Row: {
          created_at: string
          event_type: string
          id: string
          language: string | null
          popup_id: string | null
          popup_type: string
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          language?: string | null
          popup_id?: string | null
          popup_type: string
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          language?: string | null
          popup_id?: string | null
          popup_type?: string
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          affiliate_enabled: boolean
          affiliate_percent: number
          brand: string | null
          category: string
          created_at: string
          created_by: string | null
          customer_price: number
          description: string | null
          discount_price: number
          distributor_price: number
          gst_percent: number
          hsn_code: string | null
          id: string
          image_url: string | null
          is_repurchase: boolean
          mrp: number
          name: string
          price: number
          pv: number
          repurchase_pv: number
          sku: string | null
          stock_quantity: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          affiliate_enabled?: boolean
          affiliate_percent?: number
          brand?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          customer_price?: number
          description?: string | null
          discount_price?: number
          distributor_price?: number
          gst_percent?: number
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_repurchase?: boolean
          mrp?: number
          name: string
          price?: number
          pv?: number
          repurchase_pv?: number
          sku?: string | null
          stock_quantity?: number
          unit?: string
        }
        Update: {
          active?: boolean
          affiliate_enabled?: boolean
          affiliate_percent?: number
          brand?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          customer_price?: number
          description?: string | null
          discount_price?: number
          distributor_price?: number
          gst_percent?: number
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_repurchase?: boolean
          mrp?: number
          name?: string
          price?: number
          pv?: number
          repurchase_pv?: number
          sku?: string | null
          stock_quantity?: number
          unit?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          created_at: string
          date_of_birth: string | null
          delete_reason: string | null
          deleted_at: string | null
          deleted_by: string | null
          full_name: string
          id: string
          is_service_center: boolean
          language: string | null
          last_login_ip: string | null
          mobile: string | null
          photo_url: string | null
          suspended_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          full_name: string
          id?: string
          is_service_center?: boolean
          language?: string | null
          last_login_ip?: string | null
          mobile?: string | null
          photo_url?: string | null
          suspended_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          full_name?: string
          id?: string
          is_service_center?: boolean
          language?: string | null
          last_login_ip?: string | null
          mobile?: string | null
          photo_url?: string | null
          suspended_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prospects: {
        Row: {
          city: string | null
          converted: boolean
          created_at: string
          created_by: string | null
          id: string
          interest_level: string
          mobile: string
          name: string
          notes: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          converted?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          interest_level?: string
          mobile: string
          name: string
          notes?: string | null
          source?: string
          status?: string
        }
        Update: {
          city?: string | null
          converted?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          interest_level?: string
          mobile?: string
          name?: string
          notes?: string | null
          source?: string
          status?: string
        }
        Relationships: []
      }
      quiz_questions: {
        Row: {
          correct_index: number
          id: string
          options: NonNullable<Json>
          question: string
          quiz_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          correct_index: number
          id?: string
          options: NonNullable<Json>
          question: string
          quiz_id: string
          sort_order?: number
        }
        Update: {
          correct_index?: number
          id?: string
          options?: NonNullable<Json>
          question?: string
          quiz_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_results: {
        Row: {
          completed_at: string
          id: string
          quiz_id: string
          score: number
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          quiz_id: string
          score: number
          total: number
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          quiz_id?: string
          score?: number
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_results_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          category: Database["public"]["Enums"]["training_category"]
          created_at: string
          created_by: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["training_category"]
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
        }
        Update: {
          category?: Database["public"]["Enums"]["training_category"]
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
        }
        Relationships: []
      }
      ranks: {
        Row: {
          active: boolean
          badge_color: string | null
          created_at: string
          description: string | null
          id: string
          level: number
          min_direct_referrals: number
          min_left_bv: number
          min_right_bv: number
          name: string
          reward: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          badge_color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          level?: number
          min_direct_referrals?: number
          min_left_bv?: number
          min_right_bv?: number
          name: string
          reward?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          badge_color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          level?: number
          min_direct_referrals?: number
          min_left_bv?: number
          min_right_bv?: number
          name?: string
          reward?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      registration_audit_logs: {
        Row: {
          attempted_aadhaar: string | null
          attempted_at: string
          attempted_by: string | null
          attempted_email: string | null
          attempted_mobile: string | null
          attempted_pan: string | null
          attempted_value_masked: string | null
          duplicate_field: string
          id: string
          ip_address: string | null
          message: string | null
          metadata: NonNullable<Json>
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          attempted_aadhaar?: string | null
          attempted_at?: string
          attempted_by?: string | null
          attempted_email?: string | null
          attempted_mobile?: string | null
          attempted_pan?: string | null
          attempted_value_masked?: string | null
          duplicate_field: string
          id?: string
          ip_address?: string | null
          message?: string | null
          metadata?: NonNullable<Json>
          user_agent?: string | null
        }
        Update: {
          attempted_aadhaar?: string | null
          attempted_at?: string
          attempted_by?: string | null
          attempted_email?: string | null
          attempted_mobile?: string | null
          attempted_pan?: string | null
          attempted_value_masked?: string | null
          duplicate_field?: string
          id?: string
          ip_address?: string | null
          message?: string | null
          metadata?: NonNullable<Json>
          user_agent?: string | null
        }
        Relationships: []
      }
      registration_policy: {
        Row: {
          allow_duplicate_aadhaar: boolean
          allow_duplicate_email: boolean
          allow_duplicate_mobile: boolean
          allow_duplicate_pan: boolean
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allow_duplicate_aadhaar?: boolean
          allow_duplicate_email?: boolean
          allow_duplicate_mobile?: boolean
          allow_duplicate_pan?: boolean
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_duplicate_aadhaar?: boolean
          allow_duplicate_email?: boolean
          allow_duplicate_mobile?: boolean
          allow_duplicate_pan?: boolean
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      repurchase_commission_settings: {
        Row: {
          admin_charge_percent: number
          binary_capping_type: string
          daily_cap_amount: number
          enabled: boolean
          id: string
          monthly_cap_amount: number
          tds_percent: number
          updated_at: string
          updated_by: string | null
          weekly_cap_amount: number
        }
        ComputedFields: never
        Insert: {
          admin_charge_percent?: number
          binary_capping_type?: string
          daily_cap_amount?: number
          enabled?: boolean
          id?: string
          monthly_cap_amount?: number
          tds_percent?: number
          updated_at?: string
          updated_by?: string | null
          weekly_cap_amount?: number
        }
        Update: {
          admin_charge_percent?: number
          binary_capping_type?: string
          daily_cap_amount?: number
          enabled?: boolean
          id?: string
          monthly_cap_amount?: number
          tds_percent?: number
          updated_at?: string
          updated_by?: string | null
          weekly_cap_amount?: number
        }
        Relationships: []
      }
      repurchase_matching_income_logs: {
        Row: {
          admin_charge: number
          created_at: string
          description: string | null
          gross_amount: number
          id: string
          matching_pv: number
          net_amount: number
          pairs_matched: number
          slab_id: string | null
          tds_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_charge?: number
          created_at?: string
          description?: string | null
          gross_amount?: number
          id?: string
          matching_pv?: number
          net_amount?: number
          pairs_matched?: number
          slab_id?: string | null
          tds_amount?: number
          user_id: string
        }
        Update: {
          admin_charge?: number
          created_at?: string
          description?: string | null
          gross_amount?: number
          id?: string
          matching_pv?: number
          net_amount?: number
          pairs_matched?: number
          slab_id?: string | null
          tds_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      repurchase_matching_slabs: {
        Row: {
          active: boolean
          created_at: string
          id: string
          matching_pv: number
          pair_income: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          matching_pv: number
          pair_income: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          matching_pv?: number
          pair_income?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      repurchase_settings: {
        Row: {
          auto_credit_percent: number
          enabled: boolean
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_credit_percent?: number
          enabled?: boolean
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auto_credit_percent?: number
          enabled?: boolean
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      repurchase_wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          direction: string
          id: string
          reference_id: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction: string
          id?: string
          reference_id?: string | null
          source: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction?: string
          id?: string
          reference_id?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      repurchase_wallets: {
        Row: {
          balance: number
          created_at: string
          id: string
          total_credited: number
          total_spent: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          total_credited?: number
          total_spent?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          total_credited?: number
          total_spent?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      service_center_bank_details: {
        Row: {
          account_holder: string
          account_number: string
          bank_name: string
          center_id: string
          created_at: string
          id: string
          ifsc_code: string
          updated_at: string
          upi_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder: string
          account_number: string
          bank_name: string
          center_id: string
          created_at?: string
          id?: string
          ifsc_code: string
          updated_at?: string
          upi_id?: string | null
        }
        Update: {
          account_holder?: string
          account_number?: string
          bank_name?: string
          center_id?: string
          created_at?: string
          id?: string
          ifsc_code?: string
          updated_at?: string
          upi_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_center_bank_details_center_id_fkey"
            columns: ["center_id"]
            isOneToOne: true
            referencedRelation: "service_centers"
            referencedColumns: ["id"]
          },
        ]
      }
      service_center_settings: {
        Row: {
          commission_per_epin: number
          created_at: string
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          commission_per_epin?: number
          created_at?: string
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          commission_per_epin?: number
          created_at?: string
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      service_center_wallet_transactions: {
        Row: {
          amount: number
          center_id: string
          created_at: string
          description: string | null
          direction: string
          epin_id: string | null
          id: string
          related_member_code: string | null
          related_package: string | null
          related_user_id: string | null
          related_user_name: string | null
          source: string
          withdrawal_request_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          center_id: string
          created_at?: string
          description?: string | null
          direction: string
          epin_id?: string | null
          id?: string
          related_member_code?: string | null
          related_package?: string | null
          related_user_id?: string | null
          related_user_name?: string | null
          source: string
          withdrawal_request_id?: string | null
        }
        Update: {
          amount?: number
          center_id?: string
          created_at?: string
          description?: string | null
          direction?: string
          epin_id?: string | null
          id?: string
          related_member_code?: string | null
          related_package?: string | null
          related_user_id?: string | null
          related_user_name?: string | null
          source?: string
          withdrawal_request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_center_wallet_transactions_center_id_fkey"
            columns: ["center_id"]
            isOneToOne: false
            referencedRelation: "service_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_center_wallet_transactions_epin_id_fkey"
            columns: ["epin_id"]
            isOneToOne: false
            referencedRelation: "epins"
            referencedColumns: ["id"]
          },
        ]
      }
      service_center_wallets: {
        Row: {
          balance: number
          center_id: string
          created_at: string
          id: string
          locked_amount: number
          total_earned: number
          total_epins_used: number
          total_withdrawn: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          center_id: string
          created_at?: string
          id?: string
          locked_amount?: number
          total_earned?: number
          total_epins_used?: number
          total_withdrawn?: number
          updated_at?: string
        }
        Update: {
          balance?: number
          center_id?: string
          created_at?: string
          id?: string
          locked_amount?: number
          total_earned?: number
          total_epins_used?: number
          total_withdrawn?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_center_wallets_center_id_fkey"
            columns: ["center_id"]
            isOneToOne: true
            referencedRelation: "service_centers"
            referencedColumns: ["id"]
          },
        ]
      }
      service_center_withdrawal_requests: {
        Row: {
          admin_notes: string | null
          amount: number
          bank_snapshot: Json | null
          center_id: string
          created_at: string
          id: string
          processed_at: string | null
          processed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount: number
          bank_snapshot?: Json | null
          center_id: string
          created_at?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          bank_snapshot?: Json | null
          center_id?: string
          created_at?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_center_withdrawal_requests_center_id_fkey"
            columns: ["center_id"]
            isOneToOne: false
            referencedRelation: "service_centers"
            referencedColumns: ["id"]
          },
        ]
      }
      service_centers: {
        Row: {
          address: string | null
          center_code: string
          contact_number: string | null
          contact_person: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          district: string | null
          email: string | null
          id: string
          login_email: string | null
          login_user_id: string | null
          name: string
          pincode: string | null
          state: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          center_code: string
          contact_number?: string | null
          contact_person?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          id?: string
          login_email?: string | null
          login_user_id?: string | null
          name: string
          pincode?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          center_code?: string
          contact_number?: string | null
          contact_person?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          id?: string
          login_email?: string | null
          login_user_id?: string | null
          name?: string
          pincode?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      site_content: {
        Row: {
          content: NonNullable<Json>
          id: string
          page: string
          section: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          id?: string
          page: string
          section: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          id?: string
          page?: string
          section?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      star_bonus_status: {
        Row: {
          id: string
          join_at: string
          left_star_member_id: string | null
          member_id: string
          right_star_member_id: string | null
          rising_admin: number | null
          rising_amount: number
          rising_credited_at: string | null
          rising_net: number | null
          rising_qualified_at: string | null
          rising_status: string
          rising_tds: number | null
          rising_txn_id: string | null
          shining_admin: number | null
          shining_amount: number
          shining_credited_at: string | null
          shining_net: number | null
          shining_qualified_at: string | null
          shining_status: string
          shining_tds: number | null
          shining_txn_id: string | null
          updated_at: string
          user_id: string
          week1_close: string
          week2_close: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          join_at: string
          left_star_member_id?: string | null
          member_id: string
          right_star_member_id?: string | null
          rising_admin?: number | null
          rising_amount?: number
          rising_credited_at?: string | null
          rising_net?: number | null
          rising_qualified_at?: string | null
          rising_status?: string
          rising_tds?: number | null
          rising_txn_id?: string | null
          shining_admin?: number | null
          shining_amount?: number
          shining_credited_at?: string | null
          shining_net?: number | null
          shining_qualified_at?: string | null
          shining_status?: string
          shining_tds?: number | null
          shining_txn_id?: string | null
          updated_at?: string
          user_id: string
          week1_close: string
          week2_close: string
        }
        Update: {
          id?: string
          join_at?: string
          left_star_member_id?: string | null
          member_id?: string
          right_star_member_id?: string | null
          rising_admin?: number | null
          rising_amount?: number
          rising_credited_at?: string | null
          rising_net?: number | null
          rising_qualified_at?: string | null
          rising_status?: string
          rising_tds?: number | null
          rising_txn_id?: string | null
          shining_admin?: number | null
          shining_amount?: number
          shining_credited_at?: string | null
          shining_net?: number | null
          shining_qualified_at?: string | null
          shining_status?: string
          shining_tds?: number | null
          shining_txn_id?: string | null
          updated_at?: string
          user_id?: string
          week1_close?: string
          week2_close?: string
        }
        Relationships: []
      }
      statement_settings: {
        Row: {
          auto_email_monthly: boolean
          auto_email_weekly: boolean
          created_at: string
          footer_note: string
          id: string
          last_monthly_run_at: string | null
          last_weekly_run_at: string | null
          monthly_enabled: boolean
          show_bank_details: boolean
          show_member_photo: boolean
          updated_at: string
          watermark_text: string
          weekly_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          auto_email_monthly?: boolean
          auto_email_weekly?: boolean
          created_at?: string
          footer_note?: string
          id?: string
          last_monthly_run_at?: string | null
          last_weekly_run_at?: string | null
          monthly_enabled?: boolean
          show_bank_details?: boolean
          show_member_photo?: boolean
          updated_at?: string
          watermark_text?: string
          weekly_enabled?: boolean
        }
        Update: {
          auto_email_monthly?: boolean
          auto_email_weekly?: boolean
          created_at?: string
          footer_note?: string
          id?: string
          last_monthly_run_at?: string | null
          last_weekly_run_at?: string | null
          monthly_enabled?: boolean
          show_bank_details?: boolean
          show_member_photo?: boolean
          updated_at?: string
          watermark_text?: string
          weekly_enabled?: boolean
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      testimonial_videos: {
        Row: {
          city: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          review_text: string | null
          sort_order: number
          thumbnail_url: string | null
          video_type: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          review_text?: string | null
          sort_order?: number
          thumbnail_url?: string | null
          video_type?: string
          video_url?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          review_text?: string | null
          sort_order?: number
          thumbnail_url?: string | null
          video_type?: string
          video_url?: string | null
        }
        Relationships: []
      }
      training_materials: {
        Row: {
          category: Database["public"]["Enums"]["training_category"]
          created_at: string
          created_by: string | null
          description: string | null
          file_type: string
          file_url: string
          id: string
          storage_path: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["training_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          file_type: string
          file_url: string
          id?: string
          storage_path?: string | null
          title: string
        }
        Update: {
          category?: Database["public"]["Enums"]["training_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          file_type?: string
          file_url?: string
          id?: string
          storage_path?: string | null
          title?: string
        }
        Relationships: []
      }
      training_videos: {
        Row: {
          category: Database["public"]["Enums"]["training_category"]
          created_at: string
          created_by: string | null
          description: string | null
          duration: string | null
          id: string
          storage_path: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["training_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          storage_path?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["training_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: []
      }
      user_bank_details: {
        Row: {
          account_holder_name: string
          account_number: string
          bank_name: string
          created_at: string
          id: string
          ifsc_code: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string
          updated_at: string
          upi_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_holder_name: string
          account_number: string
          bank_name: string
          created_at?: string
          id?: string
          ifsc_code: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          upi_id?: string | null
          user_id: string
        }
        Update: {
          account_holder_name?: string
          account_number?: string
          bank_name?: string
          created_at?: string
          id?: string
          ifsc_code?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          upi_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_documents: {
        Row: {
          created_at: string
          document_number: string | null
          document_type: string
          file_path: string
          file_url: string | null
          id: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_number?: string | null
          document_type: string
          file_path: string
          file_url?: string | null
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          document_number?: string | null
          document_type?: string
          file_path?: string
          file_url?: string | null
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      user_kyc: {
        Row: {
          aadhar_back_url: string | null
          aadhar_front_url: string | null
          aadhar_number: string | null
          created_at: string
          id: string
          pan_number: string | null
          pan_url: string | null
          photo_url: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aadhar_back_url?: string | null
          aadhar_front_url?: string | null
          aadhar_number?: string | null
          created_at?: string
          id?: string
          pan_number?: string | null
          pan_url?: string | null
          photo_url?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          aadhar_back_url?: string | null
          aadhar_front_url?: string | null
          aadhar_number?: string | null
          created_at?: string
          id?: string
          pan_number?: string | null
          pan_url?: string | null
          photo_url?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_login_logs: {
        Row: {
          created_at: string
          event: string
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_order_items: {
        Row: {
          amount: number
          bv: number
          id: string
          order_id: string
          price: number
          product_id: string | null
          product_name: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bv?: number
          id?: string
          order_id: string
          price?: number
          product_id?: string | null
          product_name: string
          quantity?: number
        }
        Update: {
          amount?: number
          bv?: number
          id?: string
          order_id?: string
          price?: number
          product_id?: string | null
          product_name?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "user_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_orders: {
        Row: {
          created_at: string
          gst_amount: number
          id: string
          notes: string | null
          order_number: string
          payment_method: string | null
          payment_status: string
          shipping_address: string | null
          shipping_charge: number
          shipping_city: string | null
          shipping_mobile: string | null
          shipping_name: string | null
          shipping_pincode: string | null
          shipping_state: string | null
          status: string
          subtotal: number
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gst_amount?: number
          id?: string
          notes?: string | null
          order_number: string
          payment_method?: string | null
          payment_status?: string
          shipping_address?: string | null
          shipping_charge?: number
          shipping_city?: string | null
          shipping_mobile?: string | null
          shipping_name?: string | null
          shipping_pincode?: string | null
          shipping_state?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          gst_amount?: number
          id?: string
          notes?: string | null
          order_number?: string
          payment_method?: string | null
          payment_status?: string
          shipping_address?: string | null
          shipping_charge?: number
          shipping_city?: string | null
          shipping_mobile?: string | null
          shipping_name?: string | null
          shipping_pincode?: string | null
          shipping_state?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string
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
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          id: string
          popup_language: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          popup_language?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          popup_language?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      verification_status_audit: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          new_rejection_reason: string | null
          new_status: string | null
          old_rejection_reason: string | null
          old_status: string | null
          target_row_id: string
          target_table: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_rejection_reason?: string | null
          new_status?: string | null
          old_rejection_reason?: string | null
          old_status?: string | null
          target_row_id: string
          target_table: string
          target_user_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_rejection_reason?: string | null
          new_status?: string | null
          old_rejection_reason?: string | null
          old_status?: string | null
          target_row_id?: string
          target_table?: string
          target_user_id?: string
        }
        Relationships: []
      }
      video_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          id: string
          updated_at: string
          user_id: string
          video_id: string
          watched_percent: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
          video_id: string
          watched_percent?: number
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          video_id?: string
          watched_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "training_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_ledger: {
        Row: {
          admin_id: string | null
          amount: number
          created_at: string
          id: string
          new_balance: number
          note: string | null
          previous_balance: number
          reference: string | null
          status: string
          transaction_type: string
          user_id: string
          withdrawal_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount: number
          created_at?: string
          id?: string
          new_balance?: number
          note?: string | null
          previous_balance?: number
          reference?: string | null
          status?: string
          transaction_type: string
          user_id: string
          withdrawal_id?: string | null
        }
        Update: {
          admin_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          new_balance?: number
          note?: string | null
          previous_balance?: number
          reference?: string | null
          status?: string
          transaction_type?: string
          user_id?: string
          withdrawal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_ledger_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: false
            referencedRelation: "withdrawal_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          id: string
          total_earned: number
          total_withdrawn: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          id?: string
          total_earned?: number
          total_withdrawn?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          id?: string
          total_earned?: number
          total_withdrawn?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webinar_registrations: {
        Row: {
          attended: boolean
          attended_at: string | null
          city: string | null
          created_at: string
          email: string | null
          feedback: string | null
          full_name: string
          id: string
          interest: string | null
          mobile: string
          profession: string | null
          rating: number | null
          source: string | null
          user_id: string | null
          webinar_id: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          attended?: boolean
          attended_at?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          feedback?: string | null
          full_name: string
          id?: string
          interest?: string | null
          mobile: string
          profession?: string | null
          rating?: number | null
          source?: string | null
          user_id?: string | null
          webinar_id: string
          whatsapp_number?: string | null
        }
        Update: {
          attended?: boolean
          attended_at?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          feedback?: string | null
          full_name?: string
          id?: string
          interest?: string | null
          mobile?: string
          profession?: string | null
          rating?: number | null
          source?: string | null
          user_id?: string | null
          webinar_id?: string
          whatsapp_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webinar_registrations_webinar_id_fkey"
            columns: ["webinar_id"]
            isOneToOne: false
            referencedRelation: "webinars"
            referencedColumns: ["id"]
          },
        ]
      }
      webinars: {
        Row: {
          banner_url: string | null
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          duration_minutes: number
          id: string
          is_published: boolean
          max_attendees: number | null
          meeting_link: string | null
          replay_url: string | null
          scheduled_at: string
          speaker: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          id?: string
          is_published?: boolean
          max_attendees?: number | null
          meeting_link?: string | null
          replay_url?: string | null
          scheduled_at: string
          speaker?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          id?: string
          is_published?: boolean
          max_attendees?: number | null
          meeting_link?: string | null
          replay_url?: string | null
          scheduled_at?: string
          speaker?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      weekly_rank_levels: {
        Row: {
          active: boolean
          created_at: string
          id: string
          level: number
          max_pairs: number | null
          min_pairs: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          level: number
          max_pairs?: number | null
          min_pairs: number
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          level?: number
          max_pairs?: number | null
          min_pairs?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      weekly_rank_override_audit: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          new_rank: string | null
          old_rank: string | null
          reason: string | null
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          new_rank?: string | null
          old_rank?: string | null
          reason?: string | null
          user_id: string
          week_start: string
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          new_rank?: string | null
          old_rank?: string | null
          reason?: string | null
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      weekly_rank_results: {
        Row: {
          achieved_at: string | null
          auto_level: number | null
          auto_rank: string | null
          calculated_at: string
          id: string
          override_at: string | null
          override_by: string | null
          override_level: number | null
          override_rank: string | null
          override_reason: string | null
          previous_rank: string | null
          upgraded: boolean
          user_id: string
          week_end: string
          week_start: string
          weekly_pairs: number
        }
        ComputedFields: never
        Insert: {
          achieved_at?: string | null
          auto_level?: number | null
          auto_rank?: string | null
          calculated_at?: string
          id?: string
          override_at?: string | null
          override_by?: string | null
          override_level?: number | null
          override_rank?: string | null
          override_reason?: string | null
          previous_rank?: string | null
          upgraded?: boolean
          user_id: string
          week_end: string
          week_start: string
          weekly_pairs?: number
        }
        Update: {
          achieved_at?: string | null
          auto_level?: number | null
          auto_rank?: string | null
          calculated_at?: string
          id?: string
          override_at?: string | null
          override_by?: string | null
          override_level?: number | null
          override_rank?: string | null
          override_reason?: string | null
          previous_rank?: string | null
          upgraded?: boolean
          user_id?: string
          week_end?: string
          week_start?: string
          weekly_pairs?: number
        }
        Relationships: []
      }
      weekly_report_snapshots: {
        Row: {
          data: NonNullable<Json>
          excel_path: string | null
          generated_at: string
          id: string
          pdf_path: string | null
          scope: string
          user_id: string | null
          week_end: string
          week_start: string
          week_tag: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          excel_path?: string | null
          generated_at?: string
          id?: string
          pdf_path?: string | null
          scope: string
          user_id?: string | null
          week_end: string
          week_start: string
          week_tag: string
        }
        Update: {
          data?: NonNullable<Json>
          excel_path?: string | null
          generated_at?: string
          id?: string
          pdf_path?: string | null
          scope?: string
          user_id?: string | null
          week_end?: string
          week_start?: string
          week_tag?: string
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          account_number: string | null
          admin_notes: string | null
          amount: number
          approved_at: string | null
          bank_name: string | null
          created_at: string
          failure_reason: string | null
          id: string
          ifsc_code: string | null
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          payout_request_id: string | null
          processed_at: string | null
          processed_by: string | null
          status: string
          upi_id: string | null
          user_id: string
          wallet_deducted: boolean
          wallet_released: boolean
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          admin_notes?: string | null
          amount: number
          approved_at?: string | null
          bank_name?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          ifsc_code?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payout_request_id?: string | null
          processed_at?: string | null
          processed_by?: string | null
          status?: string
          upi_id?: string | null
          user_id: string
          wallet_deducted?: boolean
          wallet_released?: boolean
        }
        Update: {
          account_number?: string | null
          admin_notes?: string | null
          amount?: number
          approved_at?: string | null
          bank_name?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          ifsc_code?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payout_request_id?: string | null
          processed_at?: string | null
          processed_by?: string | null
          status?: string
          upi_id?: string | null
          user_id?: string
          wallet_deducted?: boolean
          wallet_released?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "withdrawal_requests_payout_request_id_fkey"
            columns: ["payout_request_id"]
            isOneToOne: false
            referencedRelation: "payout_requests"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      company_settings_public: {
        Row: {
          catalogue_link: string | null
          company_address: string | null
          company_name: string | null
          id: string | null
          logo_url: string | null
          training_link: string | null
          updated_at: string | null
          upi_id: string | null
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          catalogue_link?: string | null
          company_address?: string | null
          company_name?: string | null
          id?: string | null
          logo_url?: string | null
          training_link?: string | null
          updated_at?: string | null
          upi_id?: string | null
          whatsapp_number?: string | null
        }
        Update: {
          catalogue_link?: string | null
          company_address?: string | null
          company_name?: string | null
          id?: string | null
          logo_url?: string | null
          training_link?: string | null
          updated_at?: string | null
          upi_id?: string | null
          whatsapp_number?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      _upsert_weekly_rank: {
        Args: { _uid: string; _ws: string }
        Returns: undefined
      }
      accept_direct_seller_terms: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      add_bv_to_tree: {
        Args: { p_bv: number; p_member_id: string }
        Returns: undefined
      }
      add_repurchase_pv_to_tree: {
        Args: { p_member_id: string; p_pv: number }
        Returns: undefined
      }
      admin_2fa_satisfied: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      admin_adjust_affiliate_wallet: {
        Args: { p_amount: number; p_note: string; p_user_id: string }
        Returns: Json
      }
      admin_adjust_direct_wallet: {
        Args: { p_amount: number; p_note: string; p_user_id: string }
        Returns: Json
      }
      admin_adjust_pv: {
        Args: { p_note?: string; p_pv: number; p_user_id: string }
        Returns: Json
      }
      admin_adjust_repurchase_wallet: {
        Args: { p_amount: number; p_note: string; p_user_id: string }
        Returns: Json
      }
      admin_approve_direct_seller: {
        Args: { p_approve: boolean; p_user_id: string }
        Returns: undefined
      }
      admin_binary_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          cf_left: number
          cf_right: number
          full_name: string
          left_members: number
          matched_pairs: number
          member_code: string
          member_id: string
          package: string
          package_pv: number
          paid_commission: number
          pending_commission: number
          right_members: number
          today_commission: number
          today_pairs: number
          total_commission: number
          total_pairs: number
          user_id: string
        }[]
      }
      admin_binary_pv_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          admin_charge: number
          first_pair_done: boolean
          full_name: string
          gross_commission: number
          matched_pairs: number
          member_code: string
          member_id: string
          net_commission: number
          pending_left_pv: number
          pending_right_pv: number
          tds: number
          team_left_pv: number
          team_right_pv: number
          user_id: string
          wallet_balance: number
        }[]
      }
      admin_business_report: {
        Args: { p_end: string; p_start: string }
        Returns: Json
      }
      admin_commission_report: {
        Args: { p_end: string; p_start: string }
        Returns: Json
      }
      admin_delete_package: {
        Args: { p_confirm_name?: string; p_package_id: string }
        Returns: Json
      }
      admin_finance_reconciliation: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_compliance_officers: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string | null
          appointment_date: string | null
          appointment_letter_path: string | null
          created_at: string
          designation: string | null
          effective_date: string | null
          email: string | null
          id: string
          mobile: string | null
          name: string
          officer_type: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "compliance_officers"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_payments_report: {
        Args: { p_end: string; p_start: string }
        Returns: Json
      }
      admin_process_withdrawal: {
        Args: { p_notes?: string; p_request_id: string; p_status: string }
        Returns: Json
      }
      admin_pv_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_recalc_all_main_wallets: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_recredit_order_pv: { Args: { p_order_id: string }; Returns: Json }
      admin_release_withdrawal_hold: {
        Args: { p_reason?: string; p_request_id: string }
        Returns: Json
      }
      admin_reset_business_volume: {
        Args: { p_notes?: string; p_reset_orders?: boolean }
        Returns: Json
      }
      admin_set_rank_override: {
        Args: {
          _level: number
          _reason: string
          _user_id: string
          _week_start: string
        }
        Returns: undefined
      }
      admin_star_bonus_report: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          join_at: string
          left_star_code: string
          left_star_status: string
          member_code: string
          right_star_code: string
          right_star_status: string
          rising_amount: number
          rising_credited_at: string
          rising_qualified_at: string
          rising_status: string
          rising_txn_id: string
          shining_amount: number
          shining_credited_at: string
          shining_qualified_at: string
          shining_status: string
          shining_txn_id: string
          total_bonus: number
        }[]
      }
      admin_weekly_voucher_list: {
        Args: { p_week_start: string }
        Returns: {
          full_name: string
          member_code: string
          net_amount: number
        }[]
      }
      admin_withdrawal_report: {
        Args: { p_end: string; p_start: string }
        Returns: Json
      }
      apply_repurchase_to_order: {
        Args: { p_amount: number; p_order_id: string }
        Returns: Json
      }
      auto_place_member:
        | {
            Args: { p_package: string; p_sponsor_id: string; p_user_id: string }
            Returns: string
          }
        | {
            Args: {
              p_package: string
              p_preferred_position?: string
              p_sponsor_id: string
              p_user_id: string
            }
            Returns: string
          }
      auto_upgrade_position: {
        Args: { p_pair_count: number; p_user_id: string }
        Returns: Json
      }
      business_week_end: { Args: { p_day: string }; Returns: string }
      business_week_start: { Args: { p_day: string }; Returns: string }
      business_week_tag: { Args: { p_day: string }; Returns: string }
      check_position_available: {
        Args: { p_position: string; p_sponsor_member_id: string }
        Returns: boolean
      }
      check_registration_duplicates: {
        Args: {
          p_aadhaar?: string
          p_email?: string
          p_exclude_user_id?: string
          p_mobile?: string
          p_pan?: string
        }
        Returns: Json
      }
      complete_epin_member_registration: {
        Args: {
          p_caller_id: string
          p_email: string
          p_epin_id: string
          p_full_name: string
          p_package_id: string
          p_preferred_position: string
          p_sponsor_member_id: string
          p_user_id: string
        }
        Returns: Json
      }
      compute_weekly_ranks: { Args: { _week_start?: string }; Returns: number }
      credit_direct_referral: {
        Args: {
          p_basis_amount?: number
          p_event_type: string
          p_package_code: string
          p_referred_user_id: string
          p_source_ref_id: string
        }
        Returns: Json
      }
      credit_order_affiliate: { Args: { p_order_id: string }; Returns: Json }
      credit_order_pv: { Args: { p_order_id: string }; Returns: Json }
      credit_order_repurchase_pv: {
        Args: { p_order_id: string }
        Returns: Json
      }
      credit_pv_to_tree: {
        Args: { p_package?: string; p_pv: number; p_source_member_id: string }
        Returns: Json
      }
      credit_service_center_commission: {
        Args: {
          p_center_id: string
          p_epin_id: string
          p_member_code: string
          p_package: string
          p_user_id: string
          p_user_name: string
        }
        Returns: Json
      }
      current_week_tag: { Args: Record<PropertyKey, never>; Returns: string }
      ensure_affiliate_wallet: { Args: { p_user_id: string }; Returns: string }
      ensure_direct_wallet: { Args: { p_user_id: string }; Returns: string }
      ensure_repurchase_wallet: { Args: { p_user_id: string }; Returns: string }
      ensure_service_center_wallet: {
        Args: { p_center_id: string }
        Returns: string
      }
      evaluate_star_bonus: { Args: { p_member_id: string }; Returns: Json }
      evaluate_star_bonus_upline: {
        Args: { p_member_id: string }
        Returns: undefined
      }
      fire_pair_matching_for_new_member: {
        Args: { p_member_id: string }
        Returns: Json
      }
      generate_center_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_customer_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_employee_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_order_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_admin_root_member: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          member_code: string
          user_id: string
        }[]
      }
      get_downlines: {
        Args: {
          p_from?: string
          p_kyc?: string
          p_limit?: number
          p_member_id?: string
          p_offset?: number
          p_package?: string
          p_referrer?: string
          p_search?: string
          p_side?: string
          p_status?: string
          p_to?: string
          p_week?: number
          p_year?: number
        }
        Returns: {
          full_name: string
          joined_at: string
          kyc_status: string
          member_code: string
          mobile: string
          package: string
          placement: string
          pv: number
          referrer_code: string
          referrer_name: string
          status: string
          total: number
        }[]
      }
      get_member_dashboard_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_mlm_profiles_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          mobile: string
          user_id: string
        }[]
      }
      get_mlm_tree_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          join_package: string
          member_code: string
          placement_parent_id: string
          position: string
          rank: string
          sponsor_id: string
          status: string
          user_id: string
        }[]
      }
      get_my_direct_referrals: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_status: string
          full_name: string
          joining_date: string
          member_code: string
          package: string
        }[]
      }
      get_my_star_bonus: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_weekly_rank: { Args: Record<PropertyKey, never>; Returns: Json }
      get_order_tracking: {
        Args: { p_order_number: string }
        Returns: {
          courier_name: string
          created_at: string
          customer_name: string
          order_number: string
          order_status: string
          payment_method: string
          payment_status: string
          shipping_city: string
          shipping_state: string
          status_history: Json
          total: number
          tracking_number: string
          tracking_url: string
        }[]
      }
      get_package_pv: { Args: { p_package: string }; Returns: number }
      get_pair_pv_size: { Args: Record<PropertyKey, never>; Returns: number }
      get_quiz_questions: {
        Args: { p_quiz_id: string }
        Returns: {
          id: string
          options: Json
          question: string
          quiz_id: string
          sort_order: number
        }[]
      }
      get_sponsor_tree_preview: {
        Args: { p_sponsor_member_id: string }
        Returns: Json
      }
      get_team_business_summary: {
        Args: { p_end: string; p_member_id: string; p_start: string }
        Returns: Json
      }
      get_user_income_summary: {
        Args: { p_end: string; p_start: string; p_user_id: string }
        Returns: Json
      }
      get_user_pv_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      get_weekly_team_joinings: {
        Args: { p_end: string; p_member_id: string; p_start: string }
        Returns: Json
      }
      get_weekly_voucher: {
        Args: { p_member_code?: string; p_week_start: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_live_user: { Args: { p_user_id: string }; Returns: boolean }
      is_registered_email: { Args: { p_email: string }; Returns: boolean }
      log_admin_action: {
        Args: {
          p_action: string
          p_meta?: Json
          p_target_id?: string
          p_target_type?: string
        }
        Returns: string
      }
      lookup_sponsor: {
        Args: { p_token: string }
        Returns: {
          id: string
          member_code: string
          status: string
          user_id: string
        }[]
      }
      member_delete_check: { Args: { p_user_id: string }; Returns: Json }
      member_delete_group_check: { Args: { p_user_id: string }; Returns: Json }
      member_delete_tables: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      member_package_info: {
        Args: { p_join_package: string; p_user_id: string }
        Returns: {
          amount: number
          name: string
          purchased_at: string
          pv: number
        }[]
      }
      norm_alnum: { Args: { t: string }; Returns: string }
      norm_mobile: { Args: { t: string }; Returns: string }
      package_pv_configured: { Args: { p_package: string }; Returns: boolean }
      parse_pair_ratio: {
        Args: { p_default: string; p_key: string }
        Returns: number[]
      }
      plan_pv_pairs: {
        Args: {
          p_first_strong?: number
          p_first_weak?: number
          p_left: number
          p_pair_pv: number
          p_prior_pairs: number
          p_right: number
        }
        Returns: {
          cf_left: number
          cf_right: number
          pairs: number
        }[]
      }
      process_binary_matching: { Args: { p_member_id: string }; Returns: Json }
      process_pair_matching_v2: {
        Args: { p_member_id: string; p_trigger_pv?: number }
        Returns: Json
      }
      process_pv_matching: {
        Args: {
          p_member_id: string
          p_package?: string
          p_pv_added?: number
          p_side?: string
          p_source_member_id?: string
          p_source_user_id?: string
        }
        Returns: Json
      }
      process_repurchase_matching: {
        Args: { p_member_id: string }
        Returns: Json
      }
      process_service_center_withdrawal: {
        Args: { p_action: string; p_notes?: string; p_request_id: string }
        Returns: Json
      }
      publish_legal_version: {
        Args: { p_version_id: string }
        Returns: undefined
      }
      purge_member_group: {
        Args: {
          p_admin_id: string
          p_confirm: string
          p_group_token: string
          p_reason?: string
          p_user_id: string
        }
        Returns: Json
      }
      purge_member_records: {
        Args: {
          p_admin_id: string
          p_confirm: string
          p_reason?: string
          p_user_id: string
        }
        Returns: Json
      }
      rank_week_start: { Args: { _ts?: string }; Returns: string }
      rebuild_all_pair_matching: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      rebuild_all_pv_matching: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      recalc_main_wallet: { Args: { p_user_id: string }; Returns: Json }
      recent_password_sign_in: { Args: { p_window?: string }; Returns: boolean }
      request_service_center_withdrawal: {
        Args: { p_amount: number }
        Returns: Json
      }
      resolve_login_identifier: {
        Args: { p_identifier: string }
        Returns: string
      }
      star_setting: {
        Args: { p_default: string; p_key: string }
        Returns: string
      }
      star_week_close: { Args: { p_at: string }; Returns: string }
      submit_grievance: {
        Args: {
          p_category: string
          p_description: string
          p_email: string
          p_member_code: string
          p_mobile: string
          p_name: string
        }
        Returns: string
      }
      submit_quiz_attempt: {
        Args: { p_answers: Json; p_quiz_id: string }
        Returns: Json
      }
      track_grievance: {
        Args: { p_mobile: string; p_ticket_no: string }
        Returns: {
          category: string
          created_at: string
          resolution_remarks: string
          resolved_at: string
          status: string
          ticket_no: string
        }[]
      }
      transfer_affiliate_to_main: { Args: { p_amount: number }; Returns: Json }
      transfer_direct_to_main: { Args: { p_amount: number }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user" | "staff" | "super_admin"
      package_category:
        | "health_care"
        | "personal_care"
        | "garments"
        | "grocery"
        | "wellness"
        | "beauty"
        | "other"
      training_category:
        | "beginner"
        | "product"
        | "business"
        | "leadership"
        | "meeting"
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
      app_role: ["admin", "user", "staff", "super_admin"],
      package_category: [
        "health_care",
        "personal_care",
        "garments",
        "grocery",
        "wellness",
        "beauty",
        "other",
      ],
      training_category: [
        "beginner",
        "product",
        "business",
        "leadership",
        "meeting",
      ],
    },
  },
} as const
