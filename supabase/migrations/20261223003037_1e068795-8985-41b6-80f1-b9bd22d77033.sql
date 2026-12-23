ALTER POLICY "Admins read payment checkouts" ON public.payment_checkouts USING (public.has_role((select auth.uid()), 'admin'));
CREATE FUNCTION public.apply_purchase_validity(p_user_id uuid, p_target text, p_days int, p_reference text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE purchased_at timestamptz; target timestamptz; result timestamptz;
BEGIN
 IF p_target NOT IN ('credits','audio') OR p_days NOT BETWEEN 1 AND 3650 THEN RAISE EXCEPTION 'Invalid validity'; END IF;
 PERFORM id FROM public.profiles WHERE id=p_user_id FOR UPDATE;
 IF p_target='credits' THEN SELECT created_at INTO purchased_at FROM public.credit_transactions WHERE user_id=p_user_id AND reference=p_reference AND kind='purchase';
 ELSE SELECT created_at INTO purchased_at FROM public.audio_time_transactions WHERE user_id=p_user_id AND reference=p_reference AND kind='purchase'; END IF;
 IF purchased_at IS NULL THEN RAISE EXCEPTION 'Purchase missing'; END IF;
 target := purchased_at + make_interval(days=>p_days);
 INSERT INTO public.balance_validity(user_id) VALUES(p_user_id) ON CONFLICT(user_id) DO NOTHING;
 IF p_target='credits' THEN UPDATE public.balance_validity SET credits_until=greatest(COALESCE(credits_until,target),target),updated_at=now() WHERE user_id=p_user_id RETURNING credits_until INTO result;
 ELSE UPDATE public.balance_validity SET audio_until=greatest(COALESCE(audio_until,target),target),updated_at=now() WHERE user_id=p_user_id RETURNING audio_until INTO result; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.apply_purchase_validity(uuid,text,int,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_purchase_validity(uuid,text,int,text) TO service_role;