import { supabase } from '../lib/supabase';

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL;

export type Integration = {
  id: string;
  account_email?: string | null;
  account_name?: string | null;
  external_account_id?: string | null;
  is_active: boolean;
  provider?: { name: string; display_name: string; icon_url?: string | null } | null;
  scopes?: string[];
  created_at?: string;
  updated_at?: string;
};

export async function getAuthStatus() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');
  const res = await fetch(`${MCP_BASE_URL}/auth/status`, {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });
  if (!res.ok) throw new Error('Failed to fetch status');
  return res.json();
}

export async function listGoogleIntegrations(): Promise<Integration[]> {
  const status = await getAuthStatus();
  const list = status?.data?.googleWorkspace?.integrations || [];
  console.log(status.data,'llkkll')
  return list.map((i: any) => ({
    id: i.id,
    account_email: i.account_email,
    account_name: i.account_name,
    external_account_id: i.external_account_id,
    is_active: i.is_active,
    provider: i.integration_providers ? {
      name: i.integration_providers.name,
      display_name: i.integration_providers.display_name,
      icon_url: i.integration_providers.icon_url,
    } : null,
    scopes: i.scopes,
    created_at: i.created_at,
    updated_at: i.updated_at,
  }));
}

