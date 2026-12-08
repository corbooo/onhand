CREATE POLICY "Users can receive their own notifications"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
    extension = 'broadcast'
    AND realtime.topic() =
        'onhand:user:' || (SELECT auth.uid())::text
);