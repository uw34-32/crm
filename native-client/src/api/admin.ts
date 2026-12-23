// The platform admin's view across every workspace; the server answers 404 to anyone else.

import type { Client } from './client';

export type Sales = { currency: string; count: number; minor: number };
export type Business = {
  id: string;
  name: string;
  owner_email: string;
  created_at: string;
  members: number;
  contacts: number;
  companies: number;
  products: number;
  open_deals: number;
  won: Sales[];
  today: Sales[];
};
export type Overview = { businesses: Business[]; won: Sales[]; today: Sales[] };

type Api = Pick<Client, 'request'>;

export function adminApi(client: Api) {
  return {
    /** `since` is when the viewer's day began, so "today" follows their clock. */
    overview: (since: Date) => client.request<Overview>(`/admin/overview?since=${encodeURIComponent(since.toISOString())}`),
    /** Whether the signed-in user is a platform admin. */
    isAdmin: async () => (await client.request<{ platform_admin?: boolean }>('/auth/me')).platform_admin === true
  };
}
