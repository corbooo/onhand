CREATE TABLE "public"."list_items" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "list_id"    uuid                     NOT NULL,
  "name"       text                     NOT NULL,
  "quantity"   text                     NOT NULL DEFAULT ''::text,
  "purchased"  boolean                  NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "list_items_name_check" CHECK ((length(TRIM(BOTH FROM name)) > 0)),
  CONSTRAINT "list_items_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."list_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."lists" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "space_id"   uuid                     NOT NULL,
  "name"       text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "lists_name_check" CHECK ((length(TRIM(BOTH FROM name)) > 0)),
  CONSTRAINT "lists_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."lists"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."spaces" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"       text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "spaces_name_check" CHECK ((length(TRIM(BOTH FROM name)) > 0)),
  CONSTRAINT "spaces_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."spaces"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."list_items"
  ADD CONSTRAINT "list_items_list_id_fkey" FOREIGN KEY (list_id) REFERENCES public.lists(id);

ALTER TABLE "public"."lists"
  ADD CONSTRAINT "lists_space_id_fkey" FOREIGN KEY (space_id) REFERENCES public.spaces(id);

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."list_items" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."list_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."list_items" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."list_items" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lists" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."lists" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lists" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lists" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."spaces" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."spaces" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."spaces" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."spaces" TO "service_role";

