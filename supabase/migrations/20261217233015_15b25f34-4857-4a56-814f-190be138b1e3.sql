ALTER POLICY "Members read their own feedback" ON public.member_feedback USING ((select auth.uid()) = user_id);
ALTER POLICY "Members add their own feedback" ON public.member_feedback WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Members correct their own feedback" ON public.member_feedback USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);