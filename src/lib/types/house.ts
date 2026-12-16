export type MemberRole = "admin" | "member";
export type EntityType = "craftsman" | "company";

export type TransactionType =
  | ""
  | "expense"
  | "work_expense"
  | "income"
  | "work_income"
  | "charge"
  | "payment";

export type PaidFromType =
  | ""
  | "house_budget"
  | "personal_pocket"
  | "work_custody";

export interface FamilyMember {
  id: string;
  family_id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  role: MemberRole;
  avatar_url: string | null;
  created_at?: string;
}

export interface EntityItem {
  id: string;
  family_id: string;
  type: EntityType;
  name: string;
  specialty: string | null;
  created_at?: string;
}

export interface TransactionItem {
  id: string;
  family_id: string;
  member_id: string;
  entity_id: string | null;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paid_from: PaidFromType;
  transaction_date: string;
  notes: string | null;
  receipt_url: string | null;
  created_at?: string;
  updated_at?: string;
}
