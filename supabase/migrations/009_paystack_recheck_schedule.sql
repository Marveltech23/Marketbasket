-- 009: Ask Paystack again about unfinished payments, every 5 minutes.
--
-- Calls the paystack-recheck edge function. The shared key is generated here
-- and kept in Supabase Vault, so nobody has to copy or store it by hand.
-- Apply AFTER the paystack-recheck function has been deployed.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'paystack_recheck_key') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'paystack_recheck_key', 'Lets the scheduler call paystack-recheck');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_recheck_key(p_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'paystack_recheck_key' AND length(p_key) = 64 AND decrypted_secret = p_key
  );
$$;
REVOKE ALL ON FUNCTION public.check_recheck_key(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_recheck_key(TEXT) TO service_role;

SELECT cron.schedule('paystack-recheck', '*/5 * * * *', $job$
  SELECT net.http_post(
    url := 'https://gwkirywuejlnynvudzhf.supabase.co/functions/v1/paystack-recheck',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-recheck-key', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'paystack_recheck_key')
    ),
    body := '{}'::jsonb
  )
  WHERE jsonb_array_length(public.list_payments_to_recheck(1)) > 0;
$job$);
