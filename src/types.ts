export type Role = 'ADMIN' | 'ORGANIZER' | 'VENDOR' | 'CUSTOMER';

export interface LayoutZone {
  id: string;
  name: string;
  color: string;
  slots: number;
}

export interface LayoutFloor {
  id: string;
  name: string;
  color: string;
  stalls: number;
}

export interface EventLayout {
  cols: number;
  entryGate: string;
  stageLabel: string;
  floors: LayoutFloor[];
  zones?: LayoutZone[];
  notes: string;
}

export interface User {
  review_state?: string;
  id: number;
  full_name: string;
  email: string;
  role: Role;
  active?: number;
  admin_access_level?: string;
  permissions?: string[];
  phone: string;
  city: string;
  state: string;
  organization_name?: string | null;
  business_name?: string | null;
  gst_or_udyam?: string | null;
  category_focus?: string | null;
  website?: string | null;
  bio?: string | null;
  created_at?: string;
}

export interface Booth {
  floor_id: string; position: number; label: string; size: string; power: number; blocked: number;
  registration_id?: number; stall_name?: string; category?: string;
}

export interface FestivalEvent {
  application?: Pick<StallRegistration,'status'|'stage'|'stall_number'|'rejection_reason'>;
  inventory_review?: number;
  saved?: boolean;
  accepting?: boolean;
  latitude?: number|null;
  longitude?: number|null;
  category_cap?: number;
  booths?: Booth[];
  visibility: 'DRAFT' | 'REVIEW' | 'SCHEDULED' | 'PUBLIC' | 'ARCHIVED';
  publish_at?: string;
  setup_time?: string;
  teardown_time?: string;
  deadline?: string;
  organizer_review?: string;
  previous_event_id?: number;
  returning_vendors?: number;
  invited?: number;
  invited_applied?: number;
  arrivals?: number;
  id: number;
  slug: string;
  title: string;
  tagline: string;
  category: string;
  description: string;
  city: string;
  state: string;
  venue: string;
  start_date: string;
  end_date: string;
  total_stalls: number;
  stall_fee: number;
  pass_price: number;
  image_url: string;
  heritage_theme: string;
  layout?: EventLayout;
  status: 'OPEN' | 'UPCOMING' | 'COMPLETED' | 'CANCELLED';
  featured: number;
  organizer_id: number;
  organizer_name?: string;
  organizer_org?: string;
  organizer_phone?: string;
  organizer_email?: string;
  booked_stalls?: number;
  passes_issued?: number | null;
  customer_count_hidden?: boolean;
  approved_stalls?: number;
  pending_stalls?: number;
  pass_revenue?: number;
}

export interface StallRegistration {
  setup_time?: string; teardown_time?: string; event_status?: string;
  deadline?: string;
  preferred_floor?: string;
  stage?: string;
  booths?: Booth[];
  id: number;
  event_id: number;
  vendor_id: number;
  stall_name: string;
  category: string;
  description: string;
  space_size: string;
  needs_power: number;
  stall_number?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';
  rejection_reason?: string;
  fee_paid: number;
  created_at: string;
  event_title?: string;
  city?: string;
  state?: string;
  venue?: string;
  start_date?: string;
  end_date?: string;
  image_url?: string;
  vendor_name?: string;
  vendor_email?: string;
  vendor_phone?: string;
  vendor_city?: string;
  gst_or_udyam?: string;
  total_stalls?: number;
  layout?: EventLayout;
}

export interface FestivalPass {
  admitted?: number;
  event_status?: string;
  booths?: Booth[];
  id: number;
  pass_code: string;
  event_id: number;
  customer_id: number;
  holder_name: string;
  holder_email: string;
  holder_phone: string;
  pass_type: 'GENERAL' | 'FAMILY' | 'VIP_ARTISAN';
  entry_gate: string;
  amount_paid: number;
  status?: 'ACTIVE' | 'CANCELLED';
  checked_in: number;
  checked_in_at?: string | null;
  created_at: string;
  event_title?: string;
  city?: string;
  state?: string;
  venue?: string;
  start_date?: string;
  end_date?: string;
  heritage_theme?: string;
  image_url?: string;
  total_stalls?: number;
  layout?: EventLayout;
  organizer_id?: number;
  organizer_name?: string;
  organizer_org?: string;
  qrDataUrl?: string;
}

export interface NotificationItem {
  read_at?: string;
  id: number;
  recipient_email: string;
  recipient_name: string;
  channel: string;
  subject: string;
  body: string;
  status: string;
  created_at: string;
}

export interface BannerAsset {
  id: number;
  title: string;
  image_url: string;
  uploaded_by: string;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  actor_id?: number;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface AdminPermissionDef {
  key: string;
  label: string;
}

export interface SiteSettings {
  brand_name: string;
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  hero_banner_url: string;
  allow_vendor_see_customer_count: string;
  social_facebook: string;
  social_instagram: string;
  social_whatsapp: string;
  social_x: string;
  support_email: string;
  [key: string]: string;
}

export type PageView = 'home' | 'events' | 'dashboard' | 'verify' | 'api-docs' | 'admin';
