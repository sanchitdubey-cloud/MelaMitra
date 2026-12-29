export type Role = 'ADMIN' | 'ORGANIZER' | 'VENDOR' | 'CUSTOMER';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: Role;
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

export interface FestivalEvent {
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
  status: 'OPEN' | 'UPCOMING' | 'COMPLETED' | 'CANCELLED';
  featured: number;
  organizer_id: number;
  organizer_name?: string;
  organizer_org?: string;
  organizer_phone?: string;
  organizer_email?: string;
  booked_stalls?: number;
  passes_issued?: number;
  approved_stalls?: number;
  pending_stalls?: number;
  pass_revenue?: number;
}

export interface StallRegistration {
  id: number;
  event_id: number;
  vendor_id: number;
  stall_name: string;
  category: string;
  description: string;
  space_size: string;
  needs_power: number;
  stall_number?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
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
}

export interface FestivalPass {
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
  qrDataUrl?: string;
}

export interface NotificationItem {
  id: number;
  recipient_email: string;
  recipient_name: string;
  channel: string;
  subject: string;
  body: string;
  status: string;
  created_at: string;
}

export interface SiteSettings {
  brand_name: string;
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  social_facebook: string;
  social_instagram: string;
  social_whatsapp: string;
  social_x: string;
  support_email: string;
  [key: string]: string;
}

export type PageView = 'home' | 'events' | 'dashboard' | 'verify' | 'api-docs';
