export type User = {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "USER";
};

export type Category = {
  id: string;
  name: string;
  parentId?: string | null;
  children?: Category[];
};

export type EventItem = {
  id: string;
  title: string;
  description: string;
  publishAt: string;
  timezone: string;
  status?: "PUBLISHED" | "SCHEDULED";
  deletedAt?: string | null;
  category: { name: string };
  createdBy?: { name: string; username: string };
  media: { id: string; url: string; altText?: string | null }[];
};
