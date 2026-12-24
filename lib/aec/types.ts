import type { PublicAecCourse } from "./schema";
export type AecCase = {
  id: string;
  enrollment_id: string;
  community: string;
  revision: number;
  reflection: string;
  criteria: Record<string, boolean>;
  status: "pending" | "reviewed" | "changes_requested";
  review: string | null;
  reviewed_at: string | null;
  submitted_at: string;
};
export type AecState = {
  userId: string;
  role: "root" | "coordinator" | "reviewer" | null;
  available: { enabled: boolean; sourceReady: boolean; version: string | null };
  course: PublicAecCourse | null;
  enrollment: {
    id: string;
    user_id: string;
    release_id: string;
    primary_community: string | null;
    selected: string[];
    started_at: string;
    completed_at: string | null;
  } | null;
  mastered: string[];
  cases: AecCase[];
  history: Array<{
    id: string;
    item_id: string;
    understood: boolean;
    created_at: string;
  }>;
};
export type AecAdmin = {
  userId: string;
  role: string;
  available: AecState["available"];
  participants: Array<
    NonNullable<AecState["enrollment"]> & {
      display_name: string;
      common_complete: boolean;
      specializations: Array<{
        community: string;
        understood: number;
        complete: boolean;
      }> | null;
      mastered_count: number;
    }
  >;
  cases: AecCase[];
};
