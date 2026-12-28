import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_URL = "https://rodmeajkvmzqgklatmwv.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_716iRxDLs4XjMEhcmmZL0Q_4E0lU5iP";
export const AUTH_REDIRECT_URL = "https://ilpb2810.github.io/chikbaraik.org/";
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
