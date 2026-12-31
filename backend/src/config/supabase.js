const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes("YOUR_PROJECT_REF") &&
    !supabaseAnonKey.includes("YOUR_SUPABASE_ANON_KEY")
);

// Public/auth client (used for signInWithPassword & RPCs)
const supabaseAuth = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

// Admin client (ONLY on backend server! Never expose service_role key to browser)
const supabaseAdmin =
  isSupabaseConfigured && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : supabaseAuth;

// Creates a per-request client carrying the logged-in user's JWT so Postgres RLS / auth.uid() work properly.
function createUserSupabaseClient(accessToken) {
  if (!isSupabaseConfigured || !accessToken) return supabaseAuth;
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

module.exports = {
  isSupabaseConfigured,
  hasServiceRole: Boolean(isSupabaseConfigured && supabaseServiceRoleKey),
  supabaseAuth,
  supabaseAdmin,
  createUserSupabaseClient,
};
