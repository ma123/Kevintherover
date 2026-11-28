export type Robot = {
  id: string;
  device_user_id: string;
  owner_id: string | null;
  name: string;
  pair_code: string | null;
  pair_code_expires_at: string | null;
  last_seen_at: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      robots: {
        Row: Robot;
        Insert: {
          device_user_id: string;
          name?: string;
          owner_id?: string | null;
          pair_code?: string | null;
          pair_code_expires_at?: string | null;
          last_seen_at?: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      waitlist: {
        Row: {
          id: string;
          email: string;
          created_at: string;
          source: string | null;
        };
        Insert: {
          email: string;
          source?: string | null;
        };
        Update: {
          email?: string;
          source?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      claim_robot: {
        Args: { p_code: string };
        Returns: string;
      };
      register_device: {
        Args: { p_name?: string };
        Returns: {
          robot_id: string;
          pair_code: string | null;
          paired: boolean;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
