ALTER TABLE public.list_items
ADD COLUMN saved_for_later boolean NOT NULL DEFAULT false;

ALTER TABLE public.list_items
ADD CONSTRAINT list_items_saved_status_check
CHECK (NOT (checked AND saved_for_later));