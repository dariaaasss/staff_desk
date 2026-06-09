export interface User {
  id: number;
  name: string;
  email: string;
  age?: number | null;
  role: "user" | "admin";
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: number;
  slug: string;
  name: string;
  description: string;
}

export interface Position {
  id: number;
  slug: string;
  title: string;
  grade: string;
  description: string;
}

export interface Employee {
  id: number;
  user_id?: number | null;
  department_id: number;
  department_slug: string;
  department_name: string;
  position_id: number;
  position_slug: string;
  position_title: string;
  full_name: string;
  email: string;
  phone: string;
  hire_date: string;
  salary?: string | number | null;
  status: "active" | "inactive";
  active_requests: number;
}

export type RequestKind = "vacation" | "sick_leave" | "business_trip" | "remote_work";
export type RequestStatus = "pending" | "approved" | "rejected";

export interface StaffRequest {
  id: number;
  employee_id: number;
  employee_name: string;
  department_name: string;
  position_title: string;
  kind: RequestKind;
  date_from: string;
  date_to: string;
  reason: string;
  status: RequestStatus;
  decision_comment: string;
  decided_by?: number | null;
  created_at: string;
  updated_at: string;
}

export interface AuditEntry {
  id: number;
  actor_id?: number | null;
  entity_type: string;
  entity_id?: number | null;
  action: string;
  payload: Record<string, unknown>;
  created_at: string;
}
