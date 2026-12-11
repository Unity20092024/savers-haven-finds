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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      affiliate_conversion_reports: {
        Row: {
          commission: number;
          currency: string;
          external_id: string;
          id: string;
          imported_at: string;
          imported_by: string | null;
          network_id: string | null;
          occurred_on: string;
          program_id: string;
          source_reference: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          commission: number;
          currency: string;
          external_id: string;
          id?: string;
          imported_at?: string;
          imported_by?: string | null;
          network_id?: string | null;
          occurred_on: string;
          program_id: string;
          source_reference: string;
          status: string;
        };
        Update: {
          commission?: number;
          currency?: string;
          external_id?: string;
          id?: string;
          imported_at?: string;
          imported_by?: string | null;
          network_id?: string | null;
          occurred_on?: string;
          program_id?: string;
          source_reference?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "affiliate_conversion_reports_network_id_fkey";
            columns: ["network_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_networks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliate_conversion_reports_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_programs";
            referencedColumns: ["id"];
          },
        ];
      };
      affiliate_programs: {
        Row: {
          approval: string;
          commission_terms: string;
          cookie_duration_hours: number | null;
          created_at: string;
          dashboard_url: string | null;
          id: string;
          is_active: boolean;
          name: string;
          network_id: string | null;
          notes: string;
          retailer_id: string;
        };
        ComputedFields: never;
        Insert: {
          approval?: string;
          commission_terms?: string;
          cookie_duration_hours?: number | null;
          created_at?: string;
          dashboard_url?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          network_id?: string | null;
          notes?: string;
          retailer_id: string;
        };
        Update: {
          approval?: string;
          commission_terms?: string;
          cookie_duration_hours?: number | null;
          created_at?: string;
          dashboard_url?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          network_id?: string | null;
          notes?: string;
          retailer_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "affiliate_programs_network_id_fkey";
            columns: ["network_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_networks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliate_programs_retailer_id_fkey";
            columns: ["retailer_id"];
            isOneToOne: false;
            referencedRelation: "retailers";
            referencedColumns: ["id"];
          },
        ];
      };
      affiliate_networks: {
        Row: {
          approval: string;
          approval_source: string | null;
          created_at: string;
          dashboard_url: string | null;
          id: string;
          is_active: boolean;
          name: string;
          notes: string;
          website_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          approval?: string;
          approval_source?: string | null;
          created_at?: string;
          dashboard_url?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          notes?: string;
          website_url?: string | null;
        };
        Update: {
          approval?: string;
          approval_source?: string | null;
          created_at?: string;
          dashboard_url?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string;
          website_url?: string | null;
        };
        Relationships: [];
      };
      photo_discussion_audit: {
        Row: {
          action: string;
          created_at: string;
          id: number;
          moderator_id: string | null;
          report_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          id?: never;
          moderator_id?: string | null;
          report_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          id?: never;
          moderator_id?: string | null;
          report_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_discussion_audit_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "photo_reports";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_reports: {
        Row: {
          comment_id: string | null;
          created_at: string;
          id: string;
          reason: string;
          reporter_id: string;
          status: string;
          submission_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id?: string | null;
          created_at?: string;
          id?: string;
          reason: string;
          reporter_id: string;
          status?: string;
          submission_id: string;
        };
        Update: {
          comment_id?: string | null;
          created_at?: string;
          id?: string;
          reason?: string;
          reporter_id?: string;
          status?: string;
          submission_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_reports_comment_id_submission_id_fkey";
            columns: ["comment_id", "submission_id"];
            isOneToOne: false;
            referencedRelation: "photo_comments";
            referencedColumns: ["id", "submission_id"];
          },
          {
            foreignKeyName: "photo_reports_submission_id_fkey";
            columns: ["submission_id"];
            isOneToOne: false;
            referencedRelation: "photo_submissions";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_comments: {
        Row: {
          body: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          member_id: string;
          parent_id: string | null;
          status: string;
          submission_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          member_id: string;
          parent_id?: string | null;
          status?: string;
          submission_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          member_id?: string;
          parent_id?: string | null;
          status?: string;
          submission_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_comments_parent_id_submission_id_fkey";
            columns: ["parent_id", "submission_id"];
            isOneToOne: false;
            referencedRelation: "photo_comments";
            referencedColumns: ["id", "submission_id"];
          },
          {
            foreignKeyName: "photo_comments_submission_id_fkey";
            columns: ["submission_id"];
            isOneToOne: false;
            referencedRelation: "photo_submissions";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_submissions: {
        Row: {
          caption: string;
          category_id: string | null;
          created_at: string;
          featured: boolean;
          id: string;
          member_id: string;
          object_path: string;
          published_at: string | null;
          reason: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          caption: string;
          category_id?: string | null;
          created_at?: string;
          featured?: boolean;
          id: string;
          member_id: string;
          object_path: string;
          published_at?: string | null;
          reason?: string | null;
          status?: string;
        };
        Update: {
          caption?: string;
          category_id?: string | null;
          created_at?: string;
          featured?: boolean;
          id?: string;
          member_id?: string;
          object_path?: string;
          published_at?: string | null;
          reason?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_submissions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_submission_terms: {
        Row: {
          body: string;
          created_at: string;
          published_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          published_by?: string | null;
          version: number;
        };
        Update: {
          body?: string;
          created_at?: string;
          published_by?: string | null;
          version?: number;
        };
        Relationships: [];
      };
      photo_submission_consent: {
        Row: {
          accepted_at: string;
          member_id: string;
          policy_version: number;
          submission_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string;
          member_id: string;
          policy_version: number;
          submission_id: string;
        };
        Update: {
          accepted_at?: string;
          member_id?: string;
          policy_version?: number;
          submission_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_submission_consent_policy_version_fkey";
            columns: ["policy_version"];
            isOneToOne: false;
            referencedRelation: "photo_submission_terms";
            referencedColumns: ["version"];
          },
          {
            foreignKeyName: "photo_submission_consent_submission_id_member_id_fkey";
            columns: ["submission_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "photo_submissions";
            referencedColumns: ["id", "member_id"];
          },
        ];
      };
      photo_moderation_log: {
        Row: {
          action: string;
          id: number;
          reason: string | null;
          reviewed_at: string;
          reviewer_id: string | null;
          submission_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          id?: never;
          reason?: string | null;
          reviewed_at?: string;
          reviewer_id?: string | null;
          submission_id: string;
        };
        Update: {
          action?: string;
          id?: never;
          reason?: string | null;
          reviewed_at?: string;
          reviewer_id?: string | null;
          submission_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_moderation_log_submission_id_fkey";
            columns: ["submission_id"];
            isOneToOne: false;
            referencedRelation: "photo_submissions";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_likes: {
        Row: {
          created_at: string;
          member_id: string;
          submission_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          member_id: string;
          submission_id: string;
        };
        Update: {
          created_at?: string;
          member_id?: string;
          submission_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_likes_submission_id_fkey";
            columns: ["submission_id"];
            isOneToOne: false;
            referencedRelation: "photo_submissions";
            referencedColumns: ["id"];
          },
        ];
      };
      product_retailer_offers: {
        Row: {
          affiliate_program_id: string | null;
          affiliate_url: string;
          created_at: string;
          id: string;
          is_active: boolean;
          price_display: string;
          product_id: string;
          retailer_id: string;
        };
        ComputedFields: never;
        Insert: {
          affiliate_program_id?: string | null;
          affiliate_url: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          price_display?: string;
          product_id: string;
          retailer_id: string;
        };
        Update: {
          affiliate_program_id?: string | null;
          affiliate_url?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          price_display?: string;
          product_id?: string;
          retailer_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "offers_affiliate_program_retailer_fkey";
            columns: ["affiliate_program_id", "retailer_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_programs";
            referencedColumns: ["id", "retailer_id"];
          },
          {
            foreignKeyName: "product_retailer_offers_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_retailer_offers_retailer_id_fkey";
            columns: ["retailer_id"];
            isOneToOne: false;
            referencedRelation: "retailers";
            referencedColumns: ["id"];
          },
        ];
      };
      community_ranking_preferences: {
        Row: {
          member_id: string
          opted_in: boolean
        }
        ComputedFields: never
        Insert: {
          member_id?: string
          opted_in?: boolean
        }
        Update: {
          member_id?: string
          opted_in?: boolean
        }
        Relationships: []
      }
      community_entries: {
        Row: {
          activity_id: string
          choice: number | null
          created_at: string
          id: string
          member_id: string
          points: number
          response: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          choice?: number | null
          created_at?: string
          id?: string
          member_id: string
          points?: number
          response?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status: string
        }
        Update: {
          activity_id?: string
          choice?: number | null
          created_at?: string
          id?: string
          member_id?: string
          points?: number
          response?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_entries_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "community_activities"
            referencedColumns: ["id"]
          }
        ]
      }
      community_activities: {
        Row: {
          closes_at: string | null
          created_at: string
          id: string
          kind: string
          option_images: string[]
          poll_format: string | null
          options: string[]
          prompt: string
          published: boolean
          seo_slug: string | null
          seo_slug_locked: boolean
          social_metadata: NonNullable<Json>
          title: string
          trivia_questions: Json | null
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          id?: string
          kind: string
          option_images?: string[]
          poll_format?: string | null
          options?: string[]
          prompt: string
          published?: boolean
          seo_slug?: string | null
          seo_slug_locked?: boolean
          social_metadata?: NonNullable<Json>
          title: string
          trivia_questions?: Json | null
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          option_images?: string[]
          poll_format?: string | null
          options?: string[]
          prompt?: string
          published?: boolean
          seo_slug?: string | null
          seo_slug_locked?: boolean
          social_metadata?: NonNullable<Json>
          title?: string
          trivia_questions?: Json | null
        }
        Relationships: []
      }
      historical_engagement_entries: {
        Row: {
          created_at: string
          created_by: string
          evidence: string
          id: string
          metric: string
          reason: string
          subject_id: string
          subject_kind: string
          subject_title: string
          supersedes_id: string | null
          total: number
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          evidence: string
          id?: string
          metric: string
          reason: string
          subject_id: string
          subject_kind: string
          subject_title?: string
          supersedes_id?: string | null
          total: number
          window_end: string
          window_start: string
        }
        Update: {
          created_at?: string
          created_by?: string
          evidence?: string
          id?: string
          metric?: string
          reason?: string
          subject_id?: string
          subject_kind?: string
          subject_title?: string
          supersedes_id?: string | null
          total?: number
          window_end?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "historical_engagement_entries_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: true
            referencedRelation: "historical_engagement_entries"
            referencedColumns: ["id"]
          }
        ]
      }
      member_saved_articles: {
        Row: {
          article_id: string
          created_at: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          member_id?: string
        }
        Update: {
          article_id?: string
          created_at?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_saved_articles_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          }
        ]
      }
      articles: {
        Row: {
          appearance: NonNullable<Json>
          author_avatar_url: string
          author_name: string
          blocks: NonNullable<Json>
          created_at: string
          excerpt: string
          first_published_at: string | null
          id: string
          image_alt: string
          image_url: string
          published_at: string | null
          slug: string
          title: string
          topic: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          appearance?: NonNullable<Json>
          author_avatar_url?: string
          author_name: string
          blocks?: NonNullable<Json>
          created_at?: string
          excerpt?: string
          first_published_at?: string | null
          id?: string
          image_alt?: string
          image_url?: string
          published_at?: string | null
          slug: string
          title: string
          topic?: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          appearance?: NonNullable<Json>
          author_avatar_url?: string
          author_name?: string
          blocks?: NonNullable<Json>
          created_at?: string
          excerpt?: string
          first_published_at?: string | null
          id?: string
          image_alt?: string
          image_url?: string
          published_at?: string | null
          slug?: string
          title?: string
          topic?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: []
      }
      comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          member_id: string
          reaction: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          member_id?: string
          reaction: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          member_id?: string
          reaction?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "product_comments"
            referencedColumns: ["id"]
          }
        ]
      }
      comment_reports: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          reason: string
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          reason: string
          reporter_id?: string
          status?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "product_comments"
            referencedColumns: ["id"]
          }
        ]
      }
      deal_submissions: {
        Row: {
          created_at: string
          id: string
          member_id: string
          note: string
          status: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id?: string
          note?: string
          status?: string
          title: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          note?: string
          status?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      member_collections: {
        Row: {
          created_at: string
          id: string
          member_id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          name?: string
        }
        Relationships: []
      }
      member_moderators: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      member_profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          display_name: string
          id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          display_name: string
          id: string
          username: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          id?: string
          username?: string
        }
        Relationships: []
      }
      member_saved_products: {
        Row: {
          collection_id: string | null
          created_at: string
          id: string
          member_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id?: string | null
          created_at?: string
          id?: string
          member_id?: string
          product_id: string
        }
        Update: {
          collection_id?: string | null
          created_at?: string
          id?: string
          member_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_saved_products_collection_id_member_id_fkey"
            columns: ["collection_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_collections"
            referencedColumns: ["id", "member_id"]
          },
          {
            foreignKeyName: "member_saved_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          }
        ]
      }
      product_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          edited_at: string | null
          id: string
          parent_id: string | null
          product_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          parent_id?: string | null
          product_id: string
          status?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          parent_id?: string | null
          product_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "member_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_comments_parent_id_product_id_fkey"
            columns: ["parent_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_comments"
            referencedColumns: ["id", "product_id"]
          },
          {
            foreignKeyName: "product_comments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          }
        ]
      }
      product_member_reactions: {
        Row: {
          created_at: string
          member_id: string
          product_id: string
          reaction: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          member_id?: string
          product_id: string
          reaction: string
        }
        Update: {
          created_at?: string
          member_id?: string
          product_id?: string
          reaction?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_member_reactions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          }
        ]
      }
      categories: {
        Row: {
          card_style: string
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
          tagline: string
        }
        Insert: {
          card_style?: string
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
          tagline?: string
        }
        Update: {
          card_style?: string
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          tagline?: string
        }
        Relationships: []
      }
      homepage_sections: {
        Row: {
          created_at: string
          id: string
          is_visible: boolean
          section_key: string
          sort_order: number
          subtitle: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_visible?: boolean
          section_key: string
          sort_order?: number
          subtitle?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_visible?: boolean
          section_key?: string
          sort_order?: number
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_clicks: {
        Row: {
          affiliate_network_id: string | null;
          affiliate_program_id: string | null;
          clicked_at: string;
          id: string;
          offer_id: string | null;
          product_id: string;
          referrer: string | null;
          retailer_id: string | null;
          source_tag: string | null;
          voter_key: string | null;
        };
        ComputedFields: never;
        Insert: {
          affiliate_network_id?: string | null;
          affiliate_program_id?: string | null;
          clicked_at?: string;
          id?: string;
          offer_id?: string | null;
          product_id: string;
          referrer?: string | null;
          retailer_id?: string | null;
          source_tag?: string | null;
          voter_key?: string | null;
        };
        Update: {
          affiliate_network_id?: string | null;
          affiliate_program_id?: string | null;
          clicked_at?: string;
          id?: string;
          offer_id?: string | null;
          product_id?: string;
          referrer?: string | null;
          retailer_id?: string | null;
          source_tag?: string | null;
          voter_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "product_clicks_affiliate_network_id_fkey";
            columns: ["affiliate_network_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_networks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_clicks_affiliate_program_id_fkey";
            columns: ["affiliate_program_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_programs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_clicks_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_retailer_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_clicks_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_clicks_retailer_id_fkey";
            columns: ["retailer_id"];
            isOneToOne: false;
            referencedRelation: "retailers";
            referencedColumns: ["id"];
          },
        ];
      };
      product_price_history: {
        Row: {
          id: string
          original_price_display: string | null
          price_cents: number | null
          price_display: string
          product_id: string
          recorded_at: string
        }
        Insert: {
          id?: string
          original_price_display?: string | null
          price_cents?: number | null
          price_display: string
          product_id: string
          recorded_at?: string
        }
        Update: {
          id?: string
          original_price_display?: string | null
          price_cents?: number | null
          price_display?: string
          product_id?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_views: {
        Row: {
          id: string
          product_id: string
          referrer: string | null
          source_tag: string | null
          viewed_at: string
          voter_key: string
        }
        Insert: {
          id?: string
          product_id: string
          referrer?: string | null
          source_tag?: string | null
          viewed_at?: string
          voter_key: string
        }
        Update: {
          id?: string
          product_id?: string
          referrer?: string | null
          source_tag?: string | null
          viewed_at?: string
          voter_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_views_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_votes: {
        Row: {
          created_at: string
          id: string
          product_id: string
          vote_type: string
          voter_key: string
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          vote_type: string
          voter_key: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          vote_type?: string
          voter_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_votes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          affiliate_program_id: string | null;
          affiliate_url: string;
          badge_text: string | null;
          category_id: string;
          click_count: number;
          created_at: string;
          full_description: string;
          gallery_images: string[];
          id: string;
          is_editors_pick: boolean;
          is_featured: boolean;
          is_published: boolean;
          is_trending: boolean;
          merchant_name: string;
          original_price_display: string | null;
          price_display: string;
          primary_image_url: string;
          promo_ends_at: string | null;
          promo_starts_at: string | null;
          retailer_id: string | null;
          seo_slug_locked: boolean;
          short_description: string;
          slug: string;
          sort_order: number;
          thumbs_down: number;
          thumbs_up: number;
          title: string;
          updated_at: string;
          view_count: number;
        };
        ComputedFields: never;
        Insert: {
          affiliate_program_id?: string | null;
          affiliate_url: string;
          badge_text?: string | null;
          category_id: string;
          click_count?: number;
          created_at?: string;
          full_description: string;
          gallery_images?: string[];
          id?: string;
          is_editors_pick?: boolean;
          is_featured?: boolean;
          is_published?: boolean;
          is_trending?: boolean;
          merchant_name?: string;
          original_price_display?: string | null;
          price_display: string;
          primary_image_url: string;
          promo_ends_at?: string | null;
          promo_starts_at?: string | null;
          retailer_id?: string | null;
          seo_slug_locked?: boolean;
          short_description: string;
          slug: string;
          sort_order?: number;
          thumbs_down?: number;
          thumbs_up?: number;
          title: string;
          updated_at?: string;
          view_count?: number;
        };
        Update: {
          affiliate_program_id?: string | null;
          affiliate_url?: string;
          badge_text?: string | null;
          category_id?: string;
          click_count?: number;
          created_at?: string;
          full_description?: string;
          gallery_images?: string[];
          id?: string;
          is_editors_pick?: boolean;
          is_featured?: boolean;
          is_published?: boolean;
          is_trending?: boolean;
          merchant_name?: string;
          original_price_display?: string | null;
          price_display?: string;
          primary_image_url?: string;
          promo_ends_at?: string | null;
          promo_starts_at?: string | null;
          retailer_id?: string | null;
          seo_slug_locked?: boolean;
          short_description?: string;
          slug?: string;
          sort_order?: number;
          thumbs_down?: number;
          thumbs_up?: number;
          title?: string;
          updated_at?: string;
          view_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "products_affiliate_program_retailer_fkey";
            columns: ["affiliate_program_id", "retailer_id"];
            isOneToOne: false;
            referencedRelation: "affiliate_programs";
            referencedColumns: ["id", "retailer_id"];
          },
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_retailer_id_fkey";
            columns: ["retailer_id"];
            isOneToOne: false;
            referencedRelation: "retailers";
            referencedColumns: ["id"];
          },
        ];
      };
      retailers: {
        Row: {
          affiliate_program: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string
          slug: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          affiliate_program?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string
          slug: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          affiliate_program?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string
          slug?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      admin_seo_catalog: {
        Args: {
          p_category: string; p_kind: string; p_page: number; p_quality: string;
          p_search: string; p_size: number; p_sort: string; p_status: string;
        };
        Returns: Json;
      };
      admin_save_product_seo: {
        Args: {
          p_expected_slug: string; p_expected_social: Json; p_id: string;
          p_slug: string; p_social: Json;
        };
        Returns: undefined;
      };
      import_affiliate_conversions: {
        Args: {
          p_admin: string;
          p_program: string;
          p_rows: Json;
          p_source: string;
        };
        Returns: number;
      };
      get_affiliate_click_totals: {
        Args: { p_group: string; p_since: string; p_until: string };
        Returns: {
          clicks: number;
          group_id: string;
        }[];
      };
      get_photo_discussion_counts: {
        Args: { p_submissions: string[] };
        Returns: {
          comment_count: number;
          submission_id: string;
        }[];
      };
      write_photo_comment: {
        Args: {
          p_body: string;
          p_member: string;
          p_parent?: string;
          p_photo: string;
        };
        Returns: string;
      };
      resolve_photo_report: {
        Args: { p_action: string; p_moderator: string; p_report: string };
        Returns: boolean;
      };
      report_photo_content: {
        Args: {
          p_comment?: string;
          p_member: string;
          p_photo: string;
          p_reason: string;
        };
        Returns: string;
      };
      publish_photo_terms: {
        Args: { p_admin: string; p_body: string };
        Returns: number;
      };
      change_photo_comment: {
        Args: { p_body?: string; p_comment: string; p_member: string };
        Returns: boolean;
      };
      save_community_matchup: {
        Args: {
          p_closes_at?: string
          p_format: string
          p_id?: string
          p_images: string[]
          p_options: string[]
          p_prompt: string
          p_title: string
        }
        Returns: string
      }
      read_community_trivia_keys: {
        Args: { p_activity: string }
        Returns: Json
      }
      read_community_trivia_result: {
        Args: { p_activity: string; p_member: string }
        Returns: Json
      }
      save_community_trivia: {
        Args: { p_title: string; p_prompt: string; p_questions: Json; p_closes_at?: string; p_id?: string }
        Returns: string
      }
      submit_community_trivia: {
        Args: { p_activity: string; p_member: string; p_answers: number[] }
        Returns: undefined
      }
      set_photo_like: {
        Args: { p_id: string; p_liked: boolean; p_member: string };
        Returns: number;
      };
      review_photo_submission: {
        Args: {
          p_action: string;
          p_id: string;
          p_reason: string;
          p_reviewer: string;
        };
        Returns: boolean;
      };
      register_photo_submission: {
        Args: {
          p_caption: string;
          p_category: string | null;
          p_id: string;
          p_member: string;
          p_policy: number;
        };
        Returns: string;
      };
      record_product_offer_click: {
        Args: { p_offer: string; p_referrer?: string; p_slug: string; p_source_tag?: string }
        Returns: {
          affiliate_url: string
        }[]
      }
      affiliate_click_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          alternate_clicks: number
          clicks: number
          retailer_id: string
        }[]
      }
      community_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          points: number
          username: string
        }[]
      }
      community_activity_rollup: {
        Args: Record<PropertyKey, never>
        Returns: {
          activity_id: string
          choice: number
          display_name: string
          response: string
          votes: number
        }[]
      }
      review_community_entry: {
        Args: { p_approve: boolean; p_entry: string; p_reviewer: string }
        Returns: boolean
      }
      enter_community_activity: {
        Args: {
          p_activity: string
          p_choice?: number
          p_member: string
          p_response?: string
        }
        Returns: string
      }
      create_community_activity: {
        Args: {
          p_closes_at?: string
          p_correct_option?: number
          p_kind: string
          p_options: string[]
          p_prompt: string
          p_title: string
        }
        Returns: string
      }
      get_recorded_product_engagement: {
        Args: Record<PropertyKey, never>
        Returns: {
          comments: number
          downvotes: number
          product_id: string
          saves: number
          upvotes: number
          views: number
        }[]
      }
      record_article_view: {
        Args: { p_article_id: string; p_visitor_hash: string }
        Returns: number
      }
      can_moderate_community: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cast_legacy_product_vote: {
        Args: { p_product_id: string; p_vote_type: string; p_voter_key: string }
        Returns: {
          thumbs_down: number
          thumbs_up: number
          user_vote: string
        }[]
      }
      delete_member_comment: {
        Args: { comment_id: string }
        Returns: undefined
      }
      cast_guest_storefront_vote: {
        Args: {
          p_network_key?: string
          p_product_id: string
          p_vote_type: string
          p_voter_key: string
        }
        Returns: {
          thumbs_down: number
          thumbs_up: number
          user_vote: string
        }[]
      }
      get_recent_product_engagement: {
        Args: { p_days: number }
        Returns: {
          comments: number
          downvotes: number
          product_id: string
          saves: number
          upvotes: number
          views: number
        }[]
      }
      cast_member_product_vote: {
        Args: { p_product_id: string; p_vote_type: string }
        Returns: {
          thumbs_down: number
          thumbs_up: number
          user_vote: string
        }[]
      }
      community_comment_counts: {
        Args: { p_product_ids: string[] }
        Returns: {
          product_id: string
          total: number
        }[]
      }
      community_reaction_counts: {
        Args: { p_product_id: string }
        Returns: {
          comment_id: string
          reaction: string
          total: number
        }[]
      }
      member_vote_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          product_id: string
          vote_type: string
        }[]
      }
      moderate_community: {
        Args: { decision: string; target_id: string; target_kind: string }
        Returns: undefined
      }
      cast_recorded_product_vote: {
        Args: { p_product_id: string; p_vote_type: string; p_voter_key: string }
        Returns: {
          thumbs_down: number
          thumbs_up: number
          user_vote: string
        }[]
      }
      cast_product_vote: {
        Args: { p_product_id: string; p_vote_type: string; p_voter_key: string }
        Returns: {
          thumbs_down: number
          thumbs_up: number
          user_vote: string
        }[]
      }
      get_recorded_product_vote_counts: {
        Args: { p_product_id?: string }
        Returns: {
          product_id: string
          thumbs_down: number
          thumbs_up: number
        }[]
      }
      get_voter_votes: {
        Args: { p_voter_key: string }
        Returns: {
          product_id: string
          vote_type: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      record_product_click: {
        Args: {
          p_referrer?: string
          p_slug: string
          p_source_tag?: string
          p_voter_key?: string
        }
        Returns: {
          affiliate_url: string
          product_id: string
        }[]
      }
      record_product_view: {
        Args: {
          p_product_id: string
          p_referrer?: string
          p_source_tag?: string
          p_voter_key: string
        }
        Returns: number
      }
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
