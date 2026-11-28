export type UserRole = 'User' | 'Maintenance Staff' | 'Admin';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  specialization?: string;
  status: 'Active' | 'Inactive';
  registeredAt?: string;
}

export interface AuthBadges {
  unreadNotifications: number;
  repairRequestsBadge: number;
}

export type DeviceStatus = 'Working' | 'Under repair' | 'Needs repair' | 'Inactive';

export interface Device {
  id: number;
  device_code: string;
  user_id: number;
  name: string;
  subtitle: string;
  category: string;
  condition: string;
  brand: string;
  model: string;
  serial_number: string;
  location: string;
  purchase_date: string;
  purchase_price: number;
  warranty_ends: string;
  supplier: string;
  description: string;
  status: DeviceStatus;
  photo_url: string;
  repair_count?: number;
  created_at?: string;
}

export interface DevicePassport {
  id: number;
  device_id: number;
  passport_code: string;
  share_token_hash?: string;
  share_expires_at?: string;
  created_at: string;
  last_updated: string;
}

export type DocumentType = 'Manual' | 'Warranty' | 'Invoice' | 'Check' | 'Repair record';

export interface DeviceDocument {
  id: number;
  device_id: number | null;
  device_name?: string;
  device_code?: string;
  user_id: number;
  file_name: string;
  doc_type: DocumentType;
  file_path: string;
  mime_type: string;
  file_size_label: string;
  invoice_number?: string;
  supplier?: string;
  invoice_date?: string;
  total_amount?: string;
  extracted_serial?: string;
  extracted_warranty_ends?: string;
  uploaded_at: string;
}

export type RequestPriority = 'Low' | 'Medium' | 'High';
export type RequestStatus = 'Waiting' | 'Assigned' | 'In progress' | 'Planned' | 'Completed' | 'Closed';

export interface MaintenanceRequest {
  id: number;
  request_code: string;
  device_id: number;
  device_name: string;
  device_code: string;
  device_serial?: string;
  device_category?: string;
  user_id: number;
  requester_name?: string;
  assigned_staff_id: number | null;
  technician_name?: string | null;
  problem_title: string;
  problem_type: string;
  priority: RequestPriority;
  problem_description: string;
  location: string;
  status: RequestStatus;
  cause: string;
  work_done: string;
  notes: string;
  repair_cost: number;
  time_spent_hours: number;
  finish_date: string;
  expected_date: string;
  submitted_at: string;
  submitted_time: string;
  assigned_at: string;
  started_at: string;
  completed_at: string;
}

export interface RequestAttachment {
  id: number;
  request_id: number;
  file_name: string;
  file_path: string;
  file_size_label: string;
}

export interface RequestUpdate {
  id: number;
  request_id: number;
  author_name: string;
  message: string;
  timestamp_label: string;
}

export interface RepairHistoryItem {
  id: number;
  device_id: number;
  device_name?: string;
  device_code?: string;
  technician_name: string;
  maintenance_date: string;
  problem: string;
  cause: string;
  repair_done: string;
  repair_cost: number;
  duration_hours: number;
  status: 'Completed' | 'Fixed';
}

export interface RecommendationAnalysis {
  decision: 'Repair' | 'Replace' | 'Not enough data';
  summary: string;
  ageYears: number;
  ageMonths: number;
  repairCount: number;
  totalRepairCost: number;
  totalDowntimeHours: number;
  costRatioPct: number;
  repairEstimateNow: number;
  threeYearRepairCost: number;
  threeYearReplaceCost: number;
  warrantyActive: boolean;
  warrantyDaysRemaining: number;
  warrantyElapsedPct: number;
  reasons: string[];
}

export interface NotificationItem {
  id: number;
  user_id: number;
  device_id: number | null;
  request_id: number | null;
  notification_type: 'Update' | 'Assignment' | 'Warranty' | 'Confirmation' | 'Reminder';
  title: string;
  message: string;
  ref_label: string;
  date_group: 'TODAY' | 'YESTERDAY' | 'EARLIER';
  time_label: string;
  delivery_status: 'Pending' | 'Delivered' | 'Failed';
  is_read: number;
}

export interface SystemProblem {
  id: number;
  problem_code: string;
  title: string;
  description: string;
  category: string;
  priority: RequestPriority;
  status: 'Open' | 'Checking' | 'Working on it' | 'Fixed' | 'Closed';
  source: string;
  reported_at: string;
}
