export type Robot = {
  id: string;
  device_user_id: string;
  owner_id: string | null;
  name: string;
  pair_code: string | null;
  pair_code_expires_at: string | null;
  last_seen_at: string;
  created_at: string;
  mode: RobotMode;
  motion_alerts: boolean;
  health_alerts: boolean;
};

import type { CameraEvent } from "./camera-events.ts";
import type { RobotMode } from "./protocol.ts";
import type { PublicPoint, TripPoint, TripRow } from "./trips.ts";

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
          mode?: RobotMode;
          motion_alerts?: boolean;
          health_alerts?: boolean;
        };
        Relationships: [];
      };
      camera_events: {
        Row: CameraEvent & { robot_id: string; created_at: string };
        Insert: { robot_id: string; at: string; score: number; clip_id?: string | null; kind?: CameraEvent["kind"] };
        Update: never;
        Relationships: [];
      };
      trips: {
        Row: TripRow & { robot_id: string; created_at: string };
        Insert: never;
        Update: {
          is_public?: boolean;
          note?: string | null;
        };
        Relationships: [];
      };
      breakdown_guesses: {
        Row: { voter_id: string; km: number; created_at: string; updated_at: string };
        Insert: { voter_id: string; km: number; updated_at?: string };
        Update: { km?: number; updated_at?: string };
        Relationships: [];
      };
      trip_points: {
        Row: TripPoint & { trip_id: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      waitlist: {
        Row: {
          id: string;
          email: string;
          created_at: string;
          source: string | null;
          confirmed_at: string | null;
        };
        Insert: {
          email: string;
          source?: string | null;
          confirmed_at?: string | null;
        };
        Update: {
          email?: string;
          source?: string | null;
          confirmed_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      breakdown_guess_counts: {
        Args: Record<string, never>;
        Returns: { km: number; count: number }[];
      };
      camera_heartbeat: {
        Args: { p_battery: number | null; p_charging: boolean | null };
        Returns: undefined;
      };
      claim_health_alerts: {
        Args: { p_offline_seconds: number; p_unplugged_seconds: number };
        Returns: {
          robot_id: string;
          kind: string;
          name: string;
          owner_id: string;
          battery: number | null;
          heartbeat_at: string;
        }[];
      };
      claim_motion_alert: {
        Args: { p_robot_id: string; p_gap_seconds: number };
        Returns: boolean;
      };
      claim_tamper_alert: {
        Args: { p_robot_id: string; p_gap_seconds: number };
        Returns: boolean;
      };
      claim_robot: {
        Args: { p_code: string };
        Returns: string;
      };
      public_trip_route: {
        Args: { p_trip_id: string };
        Returns: PublicPoint[];
      };
      release_health_alert: {
        Args: { p_robot_id: string; p_kind: string };
        Returns: undefined;
      };
      release_motion_alert: {
        Args: { p_robot_id: string };
        Returns: undefined;
      };
      release_tamper_alert: {
        Args: { p_robot_id: string };
        Returns: undefined;
      };
      register_device: {
        Args: { p_name?: string; p_device_key?: string };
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
