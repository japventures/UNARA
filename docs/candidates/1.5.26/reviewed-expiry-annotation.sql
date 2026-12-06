-- UNARA 1.5.26 CANDIDATE: reviewed metadata only, never Auth mutations or email.
-- DO NOT execute before the schema/RPC candidate and independent review.
-- Source: root observed Supabase Email provider Email OTP expiration = 3600
-- seconds at approximately 2026-12-06T05:00:00Z. Root separately verified
-- confirmation_sent_at for both existing invitations at about 2026-12-05T23:55Z.
-- This script derives exact timestamps from the server, not rounded UI text.
-- It must be run by the migration owner with catalog access, never a browser user.
BEGIN;
SELECT public.unara_v1_team_activation_delivery_record(
 i.request_id,
 u.confirmation_sent_at,
 u.confirmation_sent_at+interval '3600 seconds',
 'Supabase Email provider Email OTP expiration=3600 verified 2026-12-06T05:00Z'
)
FROM unara_v1_internal.team_invites i
JOIN auth.users u ON u.id=i.user_id AND lower(u.email)=i.email
WHERE i.email IN('paula@unara.mx','camila@unara.mx')
 AND i.state='sent'
 AND u.confirmation_sent_at IS NOT NULL
 AND u.email_confirmed_at IS NULL
 -- Limit this annotation to the already-reviewed delivery day.
 AND u.confirmation_sent_at>=timestamptz '2026-12-05T00:00:00Z'
 AND u.confirmation_sent_at<timestamptz '2026-12-06T00:00:00Z';
COMMIT;
