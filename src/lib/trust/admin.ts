import { createClient } from '@supabase/supabase-js';

export function isTrustAdminConfigured() {
  return Boolean(
    process.env.VECTOR_TRUST_SUPABASE_URL &&
    process.env.VECTOR_TRUST_SUPABASE_SERVICE_ROLE_KEY
  );
}

/**
 * Server-only client for the separate Vector Trust database.
 * Never import this module into a Client Component or expose its key.
 * Callers must verify the Vector Control founder session first.
 */
export function createTrustAdminClient() {
  const url = process.env.VECTOR_TRUST_SUPABASE_URL;
  const serviceKey = process.env.VECTOR_TRUST_SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Vector Trust admin backend is not configured');
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}
