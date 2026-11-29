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
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          entity_id: string | null
          entity_type: string
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          sender_id: string
          sender_name: string
          sender_role: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          sender_id?: string
          sender_name?: string
          sender_role?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sender_id?: string
          sender_name?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_entries: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          client_name: string
          commission_amount: number
          commission_rate: number
          created_at: string
          deal_id: string
          deal_title: string
          eligible_amount: number
          id: string
          paid_at: string | null
          paid_by: string | null
          payment_id: string
          payout_reference: string
          staff_id: string
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          client_name?: string
          commission_amount: number
          commission_rate?: number
          created_at?: string
          deal_id: string
          deal_title?: string
          eligible_amount: number
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          payment_id: string
          payout_reference?: string
          staff_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          client_name?: string
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          deal_id?: string
          deal_title?: string
          eligible_amount?: number
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          payment_id?: string
          payout_reference?: string
          staff_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_entries_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_entries_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deal_financial_summary"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "commission_entries_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_entries_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_entries_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_entries_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          id: string
          setting_key: string
          setting_value: Json
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          setting_key: string
          setting_value?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          setting_key?: string
          setting_value?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deals: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          currency: string
          deal_value: number
          amount_paid: number
          description: string | null
          expected_close_date: string | null
          id: string
          live_client_id: string | null
          prospect_id: string | null
          status: string
          title: string
          updated_at: string
          won_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_value?: number
          amount_paid?: number
          description?: string | null
          expected_close_date?: string | null
          id?: string
          live_client_id?: string | null
          prospect_id?: string | null
          status?: string
          title: string
          updated_at?: string
          won_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_value?: number
          amount_paid?: number
          description?: string | null
          expected_close_date?: string | null
          id?: string
          live_client_id?: string | null
          prospect_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_live_client_id_fkey"
            columns: ["live_client_id"]
            isOneToOne: false
            referencedRelation: "live_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_financial_summary"
            referencedColumns: ["prospect_id"]
          },
          {
            foreignKeyName: "deals_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          currency: string
          expense_date: string
          id: string
          notes: string | null
          receipt_url: string | null
          recorded_by: string | null
          reference: string | null
          title: string
          updated_at: string
          vendor: string | null
        }
        Insert: {
          amount: number
          category?: string
          created_at?: string
          currency?: string
          expense_date?: string
          id?: string
          notes?: string | null
          receipt_url?: string | null
          recorded_by?: string | null
          reference?: string | null
          title: string
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          expense_date?: string
          id?: string
          notes?: string | null
          receipt_url?: string | null
          recorded_by?: string | null
          reference?: string | null
          title?: string
          updated_at?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_clients: {
        Row: {
          client_name: string
          contact_name: string | null
          created_at: string
          created_by: string
          email: string | null
          id: string
          is_active: boolean
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          client_name: string
          contact_name?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          client_name?: string
          contact_name?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          body: string
          created_at: string
          id: string
          owner_id: string
          owner_name: string
          pinned: boolean
          shared: boolean
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          owner_id?: string
          owner_name?: string
          pinned?: boolean
          shared?: boolean
          title?: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          owner_id?: string
          owner_name?: string
          pinned?: boolean
          shared?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_activities: {
        Row: {
          channel: string
          contact_name: string
          contacted_at: string
          created_at: string
          created_by: string | null
          direction: string
          email: string
          email_link: string
          id: string
          lead_name: string
          lead_status: string
          live_client_id: string | null
          message_summary: string | null
          next_follow_up_at: string | null
          outcome: string | null
          phone: string
          prefilled_message: string
          prospect_id: string | null
          source: string
          subject: string | null
          telegram_link: string
          whatsapp_link: string
        }
        Insert: {
          channel: string
          contact_name?: string
          contacted_at?: string
          created_at?: string
          created_by?: string | null
          direction?: string
          email?: string
          email_link?: string
          id?: string
          lead_name?: string
          lead_status?: string
          live_client_id?: string | null
          message_summary?: string | null
          next_follow_up_at?: string | null
          outcome?: string | null
          phone?: string
          prefilled_message?: string
          prospect_id?: string | null
          source?: string
          subject?: string | null
          telegram_link?: string
          whatsapp_link?: string
        }
        Update: {
          channel?: string
          contact_name?: string
          contacted_at?: string
          created_at?: string
          created_by?: string | null
          direction?: string
          email?: string
          email_link?: string
          id?: string
          lead_name?: string
          lead_status?: string
          live_client_id?: string | null
          message_summary?: string | null
          next_follow_up_at?: string | null
          outcome?: string | null
          phone?: string
          prefilled_message?: string
          prospect_id?: string | null
          source?: string
          subject?: string | null
          telegram_link?: string
          whatsapp_link?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_activities_live_client_id_fkey"
            columns: ["live_client_id"]
            isOneToOne: false
            referencedRelation: "live_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_activities_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_financial_summary"
            referencedColumns: ["prospect_id"]
          },
          {
            foreignKeyName: "outreach_activities_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          client_name: string
          created_at: string
          currency: string
          deal_id: string | null
          id: string
          notes: string | null
          paid_at: string | null
          payment_method: string
          payment_reference: string | null
          project_id: string | null
          prospect_id: string | null
          recorded_by: string | null
          status: string
          transaction_type: string
          updated_at: string
        }
        Insert: {
          amount: number
          client_name: string
          created_at?: string
          currency?: string
          deal_id?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string
          payment_reference?: string | null
          project_id?: string | null
          prospect_id?: string | null
          recorded_by?: string | null
          status?: string
          transaction_type?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          client_name?: string
          created_at?: string
          currency?: string
          deal_id?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string
          payment_reference?: string | null
          project_id?: string | null
          prospect_id?: string | null
          recorded_by?: string | null
          status?: string
          transaction_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deal_financial_summary"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "payments_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_financial_summary"
            referencedColumns: ["prospect_id"]
          },
          {
            foreignKeyName: "payments_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_recorded_by_fkey"
            columns: ["recorded_by"]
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
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          role: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          is_active?: boolean
          role?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          assigned_to: string | null
          client_name: string
          completed_at: string | null
          contract_value: number
          created_at: string
          created_by: string | null
          currency: string
          deal_id: string | null
          description: string | null
          due_date: string | null
          id: string
          live_client_id: string | null
          project_name: string
          prospect_id: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          client_name: string
          completed_at?: string | null
          contract_value?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          live_client_id?: string | null
          project_name: string
          prospect_id?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          client_name?: string
          completed_at?: string | null
          contract_value?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          live_client_id?: string | null
          project_name?: string
          prospect_id?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deal_financial_summary"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "projects_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_live_client_id_fkey"
            columns: ["live_client_id"]
            isOneToOne: false
            referencedRelation: "live_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_financial_summary"
            referencedColumns: ["prospect_id"]
          },
          {
            foreignKeyName: "projects_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          assigned_to: string | null
          company_name: string
          contact_name: string | null
          created_at: string
          created_by: string | null
          currency: string
          email: string | null
          email_link: string | null
          estimated_value: number
          id: string
          industry: string | null
          location: string | null
          next_follow_up_at: string | null
          notes: string | null
          phone: string | null
          prefilled_message: string | null
          source: string | null
          status: string
          telegram_link: string | null
          updated_at: string
          website_url: string | null
          whatsapp_link: string | null
        }
        Insert: {
          assigned_to?: string | null
          company_name: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          email?: string | null
          email_link?: string | null
          estimated_value?: number
          id?: string
          industry?: string | null
          location?: string | null
          next_follow_up_at?: string | null
          notes?: string | null
          phone?: string | null
          prefilled_message?: string | null
          source?: string | null
          status?: string
          telegram_link?: string | null
          updated_at?: string
          website_url?: string | null
          whatsapp_link?: string | null
        }
        Update: {
          assigned_to?: string | null
          company_name?: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          email?: string | null
          email_link?: string | null
          estimated_value?: number
          id?: string
          industry?: string | null
          location?: string | null
          next_follow_up_at?: string | null
          notes?: string | null
          phone?: string | null
          prefilled_message?: string | null
          source?: string | null
          status?: string
          telegram_link?: string | null
          updated_at?: string
          website_url?: string | null
          whatsapp_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prospects_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      realty_contacts: {
        Row: {
          contact_type: string
          created_at: string
          created_by: string
          email: string
          full_name: string
          id: string
          location: string
          notes: string
          phone: string
          status: string
          updated_at: string
        }
        Insert: {
          contact_type?: string
          created_at?: string
          created_by?: string
          email?: string
          full_name: string
          id?: string
          location?: string
          notes?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Update: {
          contact_type?: string
          created_at?: string
          created_by?: string
          email?: string
          full_name?: string
          id?: string
          location?: string
          notes?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "realty_contacts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      realty_deals: {
        Row: {
          commission_rate: number
          contact_id: string | null
          created_at: string
          created_by: string
          deal_type: string
          deal_value: number
          expected_close_date: string | null
          id: string
          notes: string
          property_id: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          commission_rate?: number
          contact_id?: string | null
          created_at?: string
          created_by?: string
          deal_type?: string
          deal_value?: number
          expected_close_date?: string | null
          id?: string
          notes?: string
          property_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          commission_rate?: number
          contact_id?: string | null
          created_at?: string
          created_by?: string
          deal_type?: string
          deal_value?: number
          expected_close_date?: string | null
          id?: string
          notes?: string
          property_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "realty_deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "realty_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "realty_deals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "realty_deals_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "realty_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      realty_enquiries: {
        Row: {
          created_at: string
          email: string
          enquiry_type: string
          full_name: string
          id: string
          message: string
          phone: string
          property_id: string | null
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string
          enquiry_type?: string
          full_name: string
          id?: string
          message?: string
          phone?: string
          property_id?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          enquiry_type?: string
          full_name?: string
          id?: string
          message?: string
          phone?: string
          property_id?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "realty_enquiries_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "realty_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      realty_partnerships: {
        Row: {
          contact_name: string
          created_at: string
          created_by: string
          email: string
          id: string
          location: string
          notes: string
          organization: string
          partner_type: string
          phone: string
          status: string
          updated_at: string
        }
        Insert: {
          contact_name?: string
          created_at?: string
          created_by?: string
          email?: string
          id?: string
          location?: string
          notes?: string
          organization: string
          partner_type?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Update: {
          contact_name?: string
          created_at?: string
          created_by?: string
          email?: string
          id?: string
          location?: string
          notes?: string
          organization?: string
          partner_type?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "realty_partnerships_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      realty_properties: {
        Row: {
          address: string
          bathrooms: number | null
          bedrooms: number | null
          city: string
          created_at: string
          created_by: string
          description: string
          id: string
          is_published: boolean
          land_size: string
          listing_type: string
          owner_contact_id: string | null
          price: number
          property_type: string
          state: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          address?: string
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          is_published?: boolean
          land_size?: string
          listing_type?: string
          owner_contact_id?: string | null
          price?: number
          property_type?: string
          state?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          address?: string
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          is_published?: boolean
          land_size?: string
          listing_type?: string
          owner_contact_id?: string | null
          price?: number
          property_type?: string
          state?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "realty_properties_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "realty_properties_owner_contact_fkey"
            columns: ["owner_contact_id"]
            isOneToOne: false
            referencedRelation: "realty_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      rejections: {
        Row: {
          category: string
          company_name: string
          contact_name: string | null
          created_at: string
          created_by: string | null
          currency: string
          deal_id: string | null
          follow_up_at: string | null
          follow_up_possible: boolean
          id: string
          potential_value: number
          prospect_id: string | null
          reason: string | null
          rejected_at: string
        }
        Insert: {
          category: string
          company_name: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_id?: string | null
          follow_up_at?: string | null
          follow_up_possible?: boolean
          id?: string
          potential_value?: number
          prospect_id?: string | null
          reason?: string | null
          rejected_at?: string
        }
        Update: {
          category?: string
          company_name?: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_id?: string | null
          follow_up_at?: string | null
          follow_up_possible?: boolean
          id?: string
          potential_value?: number
          prospect_id?: string | null
          reason?: string | null
          rejected_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rejections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rejections_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deal_financial_summary"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "rejections_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rejections_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_financial_summary"
            referencedColumns: ["prospect_id"]
          },
          {
            foreignKeyName: "rejections_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_applications: {
        Row: {
          admin_notes: string | null
          availability: string | null
          cover_letter: string | null
          created_at: string
          cv_url: string | null
          email: string
          employment_type: string
          experience_level: string | null
          full_name: string
          github_url: string | null
          id: string
          linkedin_url: string | null
          location: string | null
          phone: string
          portfolio_url: string | null
          position: string
          reviewed_at: string | null
          reviewed_by: string | null
          skills: string[]
          status: string
          updated_at: string
          whatsapp: string | null
          years_experience: number | null
        }
        Insert: {
          admin_notes?: string | null
          availability?: string | null
          cover_letter?: string | null
          created_at?: string
          cv_url?: string | null
          email: string
          employment_type?: string
          experience_level?: string | null
          full_name: string
          github_url?: string | null
          id?: string
          linkedin_url?: string | null
          location?: string | null
          phone: string
          portfolio_url?: string | null
          position: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          skills?: string[]
          status?: string
          updated_at?: string
          whatsapp?: string | null
          years_experience?: number | null
        }
        Update: {
          admin_notes?: string | null
          availability?: string | null
          cover_letter?: string | null
          created_at?: string
          cv_url?: string | null
          email?: string
          employment_type?: string
          experience_level?: string | null
          full_name?: string
          github_url?: string | null
          id?: string
          linkedin_url?: string | null
          location?: string | null
          phone?: string
          portfolio_url?: string | null
          position?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          skills?: string[]
          status?: string
          updated_at?: string
          whatsapp?: string | null
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          deal_id: string | null
          description: string | null
          due_at: string | null
          id: string
          live_client_id: string | null
          priority: string
          project_id: string | null
          prospect_id: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          live_client_id?: string | null
          priority?: string
          project_id?: string | null
          prospect_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          live_client_id?: string | null
          priority?: string
          project_id?: string | null
          prospect_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deal_financial_summary"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_live_client_id_fkey"
            columns: ["live_client_id"]
            isOneToOne: false
            referencedRelation: "live_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_financial_summary"
            referencedColumns: ["prospect_id"]
          },
          {
            foreignKeyName: "tasks_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      business_balance: {
        Row: {
          balance: number | null
          completed_project_value: number | null
          completed_projects: number | null
          currency: string | null
          month_earned: number | null
          month_expenses: number | null
          total_expenses: number | null
        }
        Relationships: []
      }
      deal_financial_summary: {
        Row: {
          currency: string | null
          deal_id: string | null
          deal_status: string | null
          deal_value: number | null
          net_received: number | null
          outstanding_balance: number | null
          title: string | null
        }
        Relationships: []
      }
      financial_overview: {
        Row: {
          currency: string | null
          current_month_expenses: number | null
          current_month_net_revenue: number | null
          net_operating_result: number | null
          outstanding_balance: number | null
          total_expenses: number | null
          total_net_revenue: number | null
        }
        Relationships: []
      }
      prospect_financial_summary: {
        Row: {
          company_name: string | null
          currency: string | null
          estimated_value: number | null
          net_received: number | null
          outstanding_balance: number | null
          prospect_id: string | null
        }
        Relationships: []
      }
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
