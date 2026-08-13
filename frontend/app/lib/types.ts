export interface Product {
  id: number;
  name: string;
  artisan: string;
  artisan_id: string;
  origin: string;
  description: string;
  image_url: string;
  qr_code: string;
  is_claimed: boolean;
  owner_id: string | null;
  owner_name: string | null;
  created_at: string;
  updated_at: string;
  claim_code?: string;
}

export interface TransferHistory {
  id: number;
  product_id: number;
  product_hash: string;
  from_owner_id: string | null;
  to_owner_id: string | null;
  status: "pending" | "accepted" | "rejected";
  initiated_at: string;
  completed_at: string | null;
  from_owner: string;
  to_owner: string;
  transfer_date: string;
  invite_token?: string;
}

export interface TransferInvite {
  product_name: string;
  from_owner: string;
  invite_token: string;
}
