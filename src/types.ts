export type TaskType = "estimate" | "follow_up" | "invoice" | "review_request" | "change_order" | "detect";

export interface CompanyTenant {
  id: string;
  name: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  primaryColor: "indigo" | "emerald" | "amber" | "sky" | "rose" | "violet";
  icon: string; // Emoji representation
  laborRate: number; // Custom hourly rate parameter for this company
  taxPercentage?: number; // Added tax percentage default for PDF estimations
  disclaimer?: string; // Standard document disclaimer legal terms
  ownerId?: string; // Multi-tenant owner reference
  createdAt?: string;
  stripePublishableKey?: string; // Customer Stripe PK
  stripeSecretKey?: string; // Customer Stripe SK
  stripeConnected?: boolean; // Payment setup status
  trade?: string; // Specific trade/specialization (e.g. Electrical, Carpentry)
  tradeSpecialization?: string; // PubSub compatibility
  businessAddress?: string; // PubSub compatibility
  searchRadius?: string; // PubSub compatibility
  leadTargetProfile?: string;
  autonomousProspectingEnabled?: boolean;
  tracksMaterials?: boolean; // Toggle flag to define whether materials require JSON tracking
}

export interface User {
  id: string;
  name: string;
  email: string;
  trade?: string;
  role?: "Business Owner" | "Team Member";
  companyId?: string;
  createdAt: string;
}

export interface ProcessedDraft {
  id: string;
  timestamp: string;
  voice_note: string;
  detected_task: "estimate" | "follow_up" | "invoice" | "review_request" | "change_order";
  title: string;
  output_text: string;
  total_cost: number;
  missing_info: string;
  fallback_used: boolean;
  companyId?: string; // Links this draft to a specific tenant
  userId?: string; // Links this draft to a specific authenticated user
  extracted_materials?: any;
  estimated_hours?: number;
  qboSynced?: boolean;
  calendarScheduled?: boolean;
  proxtraOrdered?: boolean;
  proxtraOrderId?: string;
}

