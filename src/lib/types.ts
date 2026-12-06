import type { PostKind } from "./format";

export type Post = {
  id: string;
  bar_id: string;
  kind: PostKind;
  title: string;
  details: string | null;
  start_time: string | null;
  end_time: string | null;
  flyer_path: string | null;
  expires_at: string;
  created_at: string;
};

export type Bar = {
  id: string;
  owner_id: string;
  name: string;
  city: string;
  area: string;
  address: string;
  contact_phone: string | null;
  whatsapp: string | null;
  maps_url: string | null;
  description: string | null;
  usual_hours: string | null;
  photo_path: string | null;
  status: "pending" | "approved" | "rejected" | "suspended";
  review_note: string | null;
  is_open: boolean;
  open_updated_at: string | null;
  created_at: string;
};

export type FeedBar = Pick<Bar, "id" | "name" | "area" | "is_open" | "open_updated_at"> & {
  posts: (Pick<Post, "id" | "kind" | "title" | "start_time" | "end_time" | "flyer_path"> & { comments: { count: number }[] })[];
};
