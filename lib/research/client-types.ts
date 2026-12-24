import type {
  InstrumentDefinition,
  ResearchConsent,
  ResearchCampaignDefinition,
  ResearchItem,
  PublicResearchInstrument,
  ResearchAnswers,
} from "@/lib/research/schema";
import type { ResearchAnalysis } from "@/lib/research/statistics";
export type ResearchRequest = <T = unknown>(
  path: string,
  init?: RequestInit,
) => Promise<T>;
export type ResearchCommand = (
  data: Record<string, unknown>,
) => Promise<Record<string, unknown>>;
export type ResearchVersion = {
  id: string;
  instrumentId: string;
  version: number;
  hash: string;
  reason: string;
  createdAt: string;
  definition: InstrumentDefinition;
  presentation: PublicResearchInstrument;
};
export type ResearchSnapshot = {
  role: "root" | "investigator" | "reviewer";
  userId: string;
  syntheticOnly: boolean;
  instruments: Array<{
    id: string;
    title: string;
    stage: string;
    area: string;
    updatedAt: string;
    canWrite: boolean;
    publicSlug: string | null;
  }>;
  instrument: {
    id: string;
    title: string;
    stage: string;
    lockVersion: number;
    canWrite: boolean;
    draft: InstrumentDefinition;
  } | null;
  versions: ResearchVersion[];
  bank: Array<{
    id: string;
    title: string;
    state: string;
    shared: boolean;
    ownerId: string;
    version: number;
    versionId: string;
    definition: ResearchItem;
  }>;
  collaborators: Array<{ userId: string; role: string; active: boolean }>;
  versionCatalog: Array<{
    id: string;
    instrumentId: string;
    name: string;
    version: number;
    items: number;
    estimatedMinutes: number | null;
  }>;
  consents: Array<{
    id: string;
    version: number;
    definition: ResearchConsent;
    created_at: string;
  }>;
  campaigns: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    synthetic: boolean;
    configuration: ResearchCampaignDefinition;
    created_at: string;
  }>;
  invitations: Array<{
    id: string;
    campaign_id: string;
    label: string;
    claimed_at: string | null;
    revoked_at: string | null;
    created_at: string;
  }>;
  evidence: Array<{
    id: string;
    stage: string;
    kind: string;
    title: string;
    body: string;
    reference: string;
    created_at: string;
    version_id: string | null;
  }>;
  reviews: Array<{
    id: string;
    version_id: string;
    reviewer_id: string;
    revision: number;
    status: "draft" | "submitted";
    comments: Record<string, string>;
    ratings: Record<string, Record<string, number>>;
    notes: string;
    created_at: string;
  }>;
  analyses: Array<{
    id: string;
    campaignId: string;
    versionId: string;
    method: string;
    createdAt: string;
    sourceHash: string;
  }>;
  reviewSummaries: Record<
    string,
    Array<{
      id: string;
      criteria: Array<{
        criterion: string;
        n: number;
        aikenV: number | null;
        exactAgreement: number | null;
        note: string;
      }>;
    }>
  >;
  reviewSummary: Array<{
    id: string;
    criteria: Array<{
      criterion: string;
      n: number;
      aikenV: number | null;
      exactAgreement: number | null;
      note: string;
    }>;
  }>;
  privacyRequests: Array<{
    id: string;
    run_id: string;
    status: string;
    requested_at: string;
    resolution: string | null;
  }>;
  accounts: Array<{
    id: string;
    email: string;
    name: string;
    researchRole: string | null;
    active: boolean | null;
  }>;
  publications: Array<{ id: string; title: string; slug: string }>;
};
export type ResearchMetrics = {
  userId: string;
  generatedAt: string;
  totals: {
    started: number;
    completed: number;
    abandoned: number;
    not_started: number;
    withdrawn: number;
    eligible_protocols: number;
    participants: number;
    average_seconds: number | null;
    completionRate: number | null;
  };
  byVersion: Array<{
    instrument_id: string;
    version_id: string;
    version: number;
    title: string;
    applications: number;
    completed: number;
  }>;
  timeline: Array<{ day: string; started: number; completed: number }>;
  sessions: Array<{
    id: string;
    version_id: string;
    campaign_id: string;
    participant_id: string;
    status: string;
    revision: number;
    started_at: string | null;
    completed_at: string | null;
    answered: number;
    excluded: boolean;
  }>;
  sessionsTruncated: boolean;
  invitations: number;
  openings: number;
  activeCampaigns: number;
};
export type PublicResearchState = {
  run: { id: string; state: string };
  participantId: string;
  campaign: { id: string; name: string; synthetic: boolean; status: string };
  sessions: Array<{
    id: string;
    versionId: string;
    version: number;
    status: string;
    revision: number;
    startedAt: string | null;
    completedAt: string | null;
    layout: { items: string[]; options: Record<string, string[]> };
    responses: ResearchAnswers;
    definition: PublicResearchInstrument;
    feedback: Array<{ text: string }>;
  }>;
};
export type SavedResearchAnalysis = {
  id: string;
  result: ResearchAnalysis;
  source_hash: string;
  method: string;
  created_at: string;
};
