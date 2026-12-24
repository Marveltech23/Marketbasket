-- 012: Inventory. A stock system of its own: it reads and changes nothing in
-- the shop, orders or accounts, and they read nothing here.
--
-- Every change of stock is one line in inv_movements, which is never edited, so
-- the number on hand can always be explained. All access is through the
-- functions below; the tables themselves are closed.

-- 1. TABLES
-- People who signed up in the mobile app. The owner and shopper accounts that
-- already exist need no row here.
CREATE TABLE IF NOT EXISTS public.inv_members (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('lead', 'shopper')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_by TEXT,
  decided_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.inv_suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  phone TEXT CHECK (char_length(phone) <= 40),
  address TEXT CHECK (char_length(address) <= 200),
  notes TEXT CHECK (char_length(notes) <= 500),
  archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_inv_suppliers_name ON public.inv_suppliers (lower(name));

CREATE SEQUENCE IF NOT EXISTS public.inv_sku_seq;
CREATE TABLE IF NOT EXISTS public.inv_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE DEFAULT 'FB-' || lpad(nextval('public.inv_sku_seq')::TEXT, 5, '0'),
  barcode TEXT UNIQUE CHECK (char_length(barcode) BETWEEN 3 AND 120),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  category TEXT NOT NULL DEFAULT 'Other' CHECK (char_length(category) BETWEEN 1 AND 60),
  unit TEXT NOT NULL DEFAULT 'piece' CHECK (char_length(unit) BETWEEN 1 AND 40),
  quantity NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  reorder_level NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  location TEXT CHECK (char_length(location) <= 80),
  supplier_id UUID REFERENCES public.inv_suppliers(id) ON DELETE SET NULL,
  notes TEXT CHECK (char_length(notes) <= 500),
  archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inv_movements (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id UUID NOT NULL REFERENCES public.inv_items(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('opening', 'in', 'return', 'out', 'waste', 'count', 'cost')),
  change NUMERIC(12,2) NOT NULL,
  balance NUMERIC(12,2) NOT NULL CHECK (balance >= 0),
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  supplier_id UUID REFERENCES public.inv_suppliers(id) ON DELETE SET NULL,
  reference TEXT CHECK (char_length(reference) <= 80),
  expiry_date DATE,
  note TEXT CHECK (char_length(note) <= 300),
  done_by TEXT NOT NULL,
  user_id UUID,
  -- One save has one request ID, so a repeated tap or a retry cannot count twice.
  request_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (request_id, item_id)
);
CREATE INDEX IF NOT EXISTS idx_inv_movements_item ON public.inv_movements (item_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_inv_movements_time ON public.inv_movements (created_at);

ALTER TABLE public.inv_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inv_members, public.inv_suppliers, public.inv_items, public.inv_movements FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.inv_sku_seq FROM PUBLIC, anon, authenticated;

-- 2. WHO IS ASKING
CREATE OR REPLACE FUNCTION public.inv_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT CASE role WHEN 'admin' THEN 'lead' WHEN 'shopper' THEN 'shopper' WHEN 'staff' THEN 'shopper' END
     FROM public.profiles WHERE id = auth.uid()),
    (SELECT role FROM public.inv_members WHERE user_id = auth.uid() AND status = 'approved'));
$$;

CREATE OR REPLACE FUNCTION public.inv_user_name()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT NULLIF(TRIM(name), '') FROM public.profiles WHERE id = auth.uid() AND role <> 'customer'),
    (SELECT name FROM public.inv_members WHERE user_id = auth.uid()),
    initcap(public.inv_role()), 'Staff');
$$;

-- Stops with a plain message unless the caller may do this.
CREATE OR REPLACE FUNCTION public.inv_require(p_lead BOOLEAN DEFAULT false)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.inv_role();
BEGIN
  IF v_role IS NULL THEN RAISE EXCEPTION 'You do not have access to the inventory.'; END IF;
  IF p_lead AND v_role <> 'lead' THEN RAISE EXCEPTION 'Only a lead can do this.'; END IF;
END;
$$;

-- A quantity or amount from a form: a plain number with at most two decimals.
CREATE OR REPLACE FUNCTION public.inv_number(p_text TEXT, p_label TEXT)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  IF COALESCE(TRIM(p_text), '') = '' THEN RETURN NULL; END IF;
  IF TRIM(p_text) !~ '^[0-9]{1,9}(\.[0-9]{1,2})?$' THEN
    RAISE EXCEPTION '% must be a number, with at most 2 decimals.', p_label;
  END IF;
  RETURN TRIM(p_text)::NUMERIC;
END;
$$;

-- The same product can be read as 12 digits or as 13 with a 0 in front.
CREATE OR REPLACE FUNCTION public.inv_clean_barcode(p_code TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT NULLIF(CASE WHEN TRIM(p_code) ~ '^0[0-9]{12}$' THEN substr(TRIM(p_code), 2) ELSE TRIM(p_code) END, '');
$$;

CREATE OR REPLACE FUNCTION public.inv_me()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'role', public.inv_role(),
    'name', public.inv_user_name(),
    'status', CASE WHEN public.inv_role() IS NOT NULL THEN 'approved'
      ELSE COALESCE((SELECT status FROM public.inv_members WHERE user_id = auth.uid()), 'none') END);
$$;

-- Signing up only asks: nobody sees any stock until a lead says yes.
CREATE OR REPLACE FUNCTION public.inv_request_access(p_name TEXT, p_role TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT := left(regexp_replace(TRIM(COALESCE(p_name, '')), '\s+', ' ', 'g'), 80);
  v_email TEXT;
BEGIN
  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Please sign in first.'; END IF;
  IF public.inv_role() IS NOT NULL THEN RETURN public.inv_me(); END IF;
  IF p_role IS NULL OR p_role NOT IN ('lead', 'shopper') THEN RAISE EXCEPTION 'Choose Lead or Shopper.'; END IF;
  IF char_length(v_name) < 2 THEN RAISE EXCEPTION 'Please enter your name.'; END IF;
  IF NOT public.check_rate_limit('inv_access', 30, 3600) THEN
    RAISE EXCEPTION 'Too many requests. Please try again later.';
  END IF;
  INSERT INTO public.inv_members (user_id, name, email, role)
  VALUES (auth.uid(), v_name, COALESCE(v_email, ''), p_role)
  ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role
  WHERE inv_members.status = 'pending';
  RETURN public.inv_me();
END;
$$;

CREATE OR REPLACE FUNCTION public.inv_set_member(p_user_id UUID, p_status TEXT, p_role TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.inv_require(true);
  IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own access.'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('approved', 'blocked') OR p_role IS NULL OR p_role NOT IN ('lead', 'shopper') THEN
    RAISE EXCEPTION 'Unknown choice.';
  END IF;
  UPDATE public.inv_members SET status = p_status, role = p_role, decided_by = public.inv_user_name(), decided_at = now()
  WHERE user_id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'This person was not found. Please refresh.'; END IF;
END;
$$;

-- 3. ITEMS AND SUPPLIERS
CREATE OR REPLACE FUNCTION public.inv_save_supplier(p_supplier JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID := NULLIF(p_supplier->>'id', '')::UUID;
  v_name TEXT := left(TRIM(COALESCE(p_supplier->>'name', '')), 120);
BEGIN
  PERFORM public.inv_require();
  IF v_name = '' THEN RAISE EXCEPTION 'Please enter the supplier''s name.'; END IF;
  IF EXISTS (SELECT 1 FROM public.inv_suppliers WHERE lower(name) = lower(v_name) AND id IS DISTINCT FROM v_id) THEN
    RAISE EXCEPTION 'There is already a supplier called %.', v_name;
  END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.inv_suppliers (name) VALUES (v_name) RETURNING id INTO v_id;
  END IF;
  UPDATE public.inv_suppliers SET name = v_name,
    phone = NULLIF(left(TRIM(p_supplier->>'phone'), 40), ''),
    address = NULLIF(left(TRIM(p_supplier->>'address'), 200), ''),
    notes = NULLIF(left(TRIM(p_supplier->>'notes'), 500), ''),
    archived = COALESCE((p_supplier->>'archived')::BOOLEAN, archived)
  WHERE id = v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'This supplier was not found. Please refresh.'; END IF;
  RETURN v_id;
END;
$$;

-- Adds an item (with its opening stock) or edits its details. The quantity of
-- an existing item only changes through stock in, stock out or a count.
CREATE OR REPLACE FUNCTION public.inv_save_item(p_item JSONB, p_request_id UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID := NULLIF(p_item->>'id', '')::UUID;
  v_name TEXT := left(regexp_replace(TRIM(COALESCE(p_item->>'name', '')), '\s+', ' ', 'g'), 120);
  v_barcode TEXT := public.inv_clean_barcode(p_item->>'barcode');
  v_cost NUMERIC := public.inv_number(p_item->>'unitCost', 'The cost');
  v_level NUMERIC := COALESCE(public.inv_number(p_item->>'reorderLevel', 'The low stock number'), 0);
  v_opening NUMERIC := COALESCE(public.inv_number(p_item->>'openingQuantity', 'The quantity'), 0);
  v_old public.inv_items%ROWTYPE;
  v_other TEXT;
  v_new BOOLEAN := v_id IS NULL;
BEGIN
  PERFORM public.inv_require();
  IF v_name = '' THEN RAISE EXCEPTION 'Please enter the item''s name.'; END IF;
  IF v_new AND p_request_id IS NOT NULL THEN
    SELECT item_id INTO v_id FROM public.inv_movements WHERE request_id = p_request_id LIMIT 1;
    IF FOUND THEN RETURN v_id; END IF;
  END IF;
  IF v_barcode ~* '^FB-[0-9]+$' THEN
    RAISE EXCEPTION 'That is one of our own labels. Leave the barcode empty; the label already works.';
  END IF;
  IF char_length(v_barcode) NOT BETWEEN 3 AND 120 THEN RAISE EXCEPTION 'That barcode does not look right.'; END IF;
  SELECT name || CASE WHEN archived THEN ' (archived)' ELSE '' END INTO v_other
  FROM public.inv_items WHERE barcode = v_barcode AND id IS DISTINCT FROM v_id;
  IF FOUND THEN RAISE EXCEPTION 'This barcode already belongs to %.', v_other; END IF;

  IF v_new THEN
    INSERT INTO public.inv_items (name, quantity, unit_cost) VALUES (v_name, v_opening, COALESCE(v_cost, 0)) RETURNING * INTO v_old;
    v_id := v_old.id;
    INSERT INTO public.inv_movements (item_id, kind, change, balance, unit_cost, expiry_date, done_by, user_id, request_id)
    VALUES (v_id, 'opening', v_opening, v_opening, COALESCE(v_cost, 0), NULLIF(p_item->>'openingExpiry', '')::DATE,
      public.inv_user_name(), auth.uid(), p_request_id);
  ELSE
    SELECT * INTO v_old FROM public.inv_items WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This item was not found. Please refresh.'; END IF;
    IF v_cost IS NOT NULL AND v_cost <> v_old.unit_cost THEN
      INSERT INTO public.inv_movements (item_id, kind, change, balance, unit_cost, note, done_by, user_id)
      VALUES (v_id, 'cost', 0, v_old.quantity, v_cost,
        format('Cost changed from ₦%s to ₦%s', trim_scale(v_old.unit_cost), trim_scale(v_cost)),
        public.inv_user_name(), auth.uid());
    END IF;
  END IF;

  UPDATE public.inv_items SET name = v_name, barcode = v_barcode,
    category = COALESCE(NULLIF(left(TRIM(p_item->>'category'), 60), ''), 'Other'),
    unit = COALESCE(NULLIF(left(TRIM(p_item->>'unit'), 40), ''), 'piece'),
    unit_cost = COALESCE(v_cost, unit_cost), reorder_level = v_level,
    location = NULLIF(left(TRIM(p_item->>'location'), 80), ''),
    supplier_id = NULLIF(p_item->>'supplierId', '')::UUID,
    notes = NULLIF(left(TRIM(p_item->>'notes'), 500), ''),
    updated_at = now()
  WHERE id = v_id;
  RETURN v_id;
END;
$$;

-- Items are put away, never deleted, so their history stays.
CREATE OR REPLACE FUNCTION public.inv_archive_item(p_item_id UUID, p_archived BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.inv_items%ROWTYPE;
BEGIN
  PERFORM public.inv_require(true);
  SELECT * INTO v FROM public.inv_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This item was not found. Please refresh.'; END IF;
  IF p_archived AND v.quantity > 0 THEN
    RAISE EXCEPTION 'There is still % % of % in stock. Take it out or count it as 0 first.',
      trim_scale(v.quantity), v.unit, v.name;
  END IF;
  UPDATE public.inv_items SET archived = COALESCE(p_archived, false), updated_at = now() WHERE id = p_item_id;
END;
$$;

-- 4. STOCK IN AND OUT. All the lines are saved, or none.
CREATE OR REPLACE FUNCTION public.inv_move(
  p_kind TEXT, p_lines JSONB, p_request_id UUID,
  p_supplier_id UUID DEFAULT NULL, p_reference TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  l RECORD;
  v public.inv_items%ROWTYPE;
  v_qty NUMERIC;
  v_cost NUMERIC;
  v_after NUMERIC;
  v_count INTEGER := 0;
  v_adds BOOLEAN := p_kind IN ('in', 'return');
BEGIN
  PERFORM public.inv_require();
  IF p_kind IS NULL OR p_kind NOT IN ('in', 'return', 'out', 'waste') THEN RAISE EXCEPTION 'Unknown kind of stock change.'; END IF;
  IF p_request_id IS NULL THEN RAISE EXCEPTION 'Please refresh and try again.'; END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Add at least one item.';
  END IF;
  -- Two copies of the same save wait for each other here.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::TEXT, 0));
  IF EXISTS (SELECT 1 FROM public.inv_movements WHERE request_id = p_request_id) THEN RETURN 0; END IF;
  IF (SELECT count(*) <> count(DISTINCT x->>'itemId') FROM jsonb_array_elements(p_lines) x) THEN
    RAISE EXCEPTION 'The same item is on the list twice.';
  END IF;

  -- Always lock items in the same order, so two people saving cannot block each other.
  FOR l IN SELECT x FROM jsonb_array_elements(p_lines) x ORDER BY x->>'itemId'
  LOOP
    SELECT * INTO v FROM public.inv_items WHERE id = (l.x->>'itemId')::UUID FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'An item was not found. Please refresh.'; END IF;
    IF v.archived THEN RAISE EXCEPTION '% is archived. Bring it back first.', v.name; END IF;
    v_qty := public.inv_number(l.x->>'quantity', 'The quantity of ' || v.name);
    IF COALESCE(v_qty, 0) <= 0 THEN RAISE EXCEPTION 'The quantity of % must be more than 0.', v.name; END IF;
    IF NOT v_adds AND v_qty > v.quantity THEN
      RAISE EXCEPTION 'Only % % of % in stock.', trim_scale(v.quantity), v.unit, v.name;
    END IF;
    v_after := v.quantity + CASE WHEN v_adds THEN v_qty ELSE -v_qty END;
    v_cost := v.unit_cost;
    IF p_kind = 'in' THEN
      v_cost := COALESCE(public.inv_number(l.x->>'unitCost', 'The cost of ' || v.name), v.unit_cost);
    END IF;
    -- New stock at a new price: the cost becomes the average of old and new.
    UPDATE public.inv_items SET quantity = v_after, updated_at = now(),
      unit_cost = CASE
        WHEN p_kind <> 'in' THEN unit_cost
        WHEN quantity = 0 OR unit_cost = 0 THEN v_cost
        ELSE round((quantity * unit_cost + v_qty * v_cost) / v_after, 2) END,
      supplier_id = CASE WHEN p_kind = 'in' THEN COALESCE(supplier_id, p_supplier_id) ELSE supplier_id END
    WHERE id = v.id;
    INSERT INTO public.inv_movements (item_id, kind, change, balance, unit_cost, supplier_id, reference, expiry_date, note, done_by, user_id, request_id)
    VALUES (v.id, p_kind, v_after - v.quantity, v_after, v_cost,
      CASE WHEN p_kind = 'in' THEN p_supplier_id END, NULLIF(left(TRIM(p_reference), 80), ''),
      CASE WHEN v_adds THEN NULLIF(l.x->>'expiryDate', '')::DATE END,
      NULLIF(left(TRIM(p_note), 300), ''), public.inv_user_name(), auth.uid(), p_request_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- 5. STOCK COUNT: what is really on the shelf becomes the number, and the
-- difference stays in the history.
CREATE OR REPLACE FUNCTION public.inv_count(p_lines JSONB, p_request_id UUID, p_note TEXT DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  l RECORD;
  v public.inv_items%ROWTYPE;
  v_counted NUMERIC;
  v_count INTEGER := 0;
BEGIN
  PERFORM public.inv_require();
  IF p_request_id IS NULL THEN RAISE EXCEPTION 'Please refresh and try again.'; END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Count at least one item.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::TEXT, 0));
  IF EXISTS (SELECT 1 FROM public.inv_movements WHERE request_id = p_request_id) THEN RETURN 0; END IF;
  IF (SELECT count(*) <> count(DISTINCT x->>'itemId') FROM jsonb_array_elements(p_lines) x) THEN
    RAISE EXCEPTION 'The same item is on the list twice.';
  END IF;

  FOR l IN SELECT x FROM jsonb_array_elements(p_lines) x ORDER BY x->>'itemId'
  LOOP
    SELECT * INTO v FROM public.inv_items WHERE id = (l.x->>'itemId')::UUID FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'An item was not found. Please refresh.'; END IF;
    IF v.archived THEN RAISE EXCEPTION '% is archived. Bring it back first.', v.name; END IF;
    v_counted := public.inv_number(l.x->>'counted', 'The count of ' || v.name);
    IF v_counted IS NULL THEN RAISE EXCEPTION 'Enter the count of %.', v.name; END IF;
    IF public.inv_number(l.x->>'expected', 'The stock') IS DISTINCT FROM v.quantity THEN
      RAISE EXCEPTION 'The stock of % changed while you were counting. Please count it again.', v.name;
    END IF;
    UPDATE public.inv_items SET quantity = v_counted, updated_at = now() WHERE id = v.id;
    INSERT INTO public.inv_movements (item_id, kind, change, balance, unit_cost, note, done_by, user_id, request_id)
    VALUES (v.id, 'count', v_counted - v.quantity, v_counted, v.unit_cost, NULLIF(left(TRIM(p_note), 300), ''),
      public.inv_user_name(), auth.uid(), p_request_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- 6. READING
CREATE OR REPLACE FUNCTION public.inv_history(p_item_id UUID DEFAULT NULL, p_before BIGINT DEFAULT NULL, p_limit INTEGER DEFAULT 50)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.inv_require();
  RETURN (SELECT COALESCE(jsonb_agg(r ORDER BY id DESC), '[]'::jsonb) FROM (
    SELECT m.id, jsonb_build_object('id', m.id, 'itemId', m.item_id, 'item', i.name, 'unit', i.unit, 'kind', m.kind,
      'change', m.change, 'balance', m.balance, 'unitCost', m.unit_cost, 'supplier', s.name, 'reference', m.reference,
      'expiryDate', m.expiry_date, 'note', m.note, 'by', m.done_by, 'at', m.created_at) AS r
    FROM public.inv_movements m
    JOIN public.inv_items i ON i.id = m.item_id
    LEFT JOIN public.inv_suppliers s ON s.id = m.supplier_id
    WHERE (p_item_id IS NULL OR m.item_id = p_item_id) AND (p_before IS NULL OR m.id < p_before)
    ORDER BY m.id DESC LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200)) q);
END;
$$;

CREATE OR REPLACE FUNCTION public.inv_board()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.inv_require();
  RETURN jsonb_build_object(
    'role', public.inv_role(),
    'items', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'sku', sku, 'barcode', barcode, 'name', name,
        'category', category, 'unit', unit, 'quantity', quantity, 'unitCost', unit_cost, 'reorderLevel', reorder_level,
        'location', location, 'supplierId', supplier_id, 'notes', notes, 'archived', archived) ORDER BY lower(name), sku), '[]'::jsonb)
      FROM public.inv_items),
    'suppliers', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'phone', phone, 'address', address,
        'notes', notes, 'archived', archived) ORDER BY lower(name)), '[]'::jsonb) FROM public.inv_suppliers),
    -- What is left of each dated batch, taking it that the oldest is used first.
    'expiring', (SELECT COALESCE(jsonb_agg(jsonb_build_object('itemId', item_id, 'expiryDate', expiry_date, 'quantity', remaining)
        ORDER BY expiry_date), '[]'::jsonb)
      FROM (
        SELECT b.item_id, b.expiry_date, LEAST(b.qty, i.quantity - b.newer) AS remaining
        FROM (
          SELECT item_id, expiry_date, sum(change) AS qty,
            COALESCE(sum(sum(change)) OVER (PARTITION BY item_id ORDER BY expiry_date DESC
              ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS newer
          FROM public.inv_movements WHERE expiry_date IS NOT NULL AND change > 0
          GROUP BY item_id, expiry_date
        ) b JOIN public.inv_items i ON i.id = b.item_id
      ) q
      WHERE remaining > 0 AND expiry_date <= (now() AT TIME ZONE 'Africa/Lagos')::DATE + 30),
    'members', CASE WHEN public.inv_role() = 'lead' THEN
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('userId', user_id, 'name', name, 'email', email, 'role', role,
        'status', status, 'at', created_at, 'isMe', user_id = auth.uid()) ORDER BY (status = 'pending') DESC, created_at DESC), '[]'::jsonb) FROM public.inv_members)
      ELSE '[]'::jsonb END
  );
END;
$$;

-- Totals per item between two days (Abuja time), both included.
CREATE OR REPLACE FUNCTION public.inv_report(p_from DATE, p_to DATE)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.inv_require();
  RETURN (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('itemId', i.id, 'item', i.name, 'unit', i.unit,
      'inQty', COALESCE(sum(m.change) FILTER (WHERE m.kind = 'in'), 0),
      'inValue', COALESCE(sum(m.change * m.unit_cost) FILTER (WHERE m.kind = 'in'), 0),
      'outQty', COALESCE(-sum(m.change) FILTER (WHERE m.kind = 'out'), 0),
      'outValue', COALESCE(-sum(m.change * m.unit_cost) FILTER (WHERE m.kind = 'out'), 0),
      'wasteQty', COALESCE(-sum(m.change) FILTER (WHERE m.kind = 'waste'), 0),
      'wasteValue', COALESCE(-sum(m.change * m.unit_cost) FILTER (WHERE m.kind = 'waste'), 0),
      'countQty', COALESCE(sum(m.change) FILTER (WHERE m.kind = 'count'), 0),
      'countValue', COALESCE(sum(m.change * m.unit_cost) FILTER (WHERE m.kind = 'count'), 0)) AS r
    FROM public.inv_movements m JOIN public.inv_items i ON i.id = m.item_id
    WHERE m.kind IN ('in', 'out', 'waste', 'count')
      AND m.created_at >= p_from::TIMESTAMP AT TIME ZONE 'Africa/Lagos'
      AND m.created_at < (p_to + 1)::TIMESTAMP AT TIME ZONE 'Africa/Lagos'
    GROUP BY i.id ORDER BY lower(i.name)) q);
END;
$$;

-- 7. WHO MAY CALL WHAT. Each function also checks the caller itself.
DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'inv_me()', 'inv_request_access(TEXT, TEXT)', 'inv_set_member(UUID, TEXT, TEXT)', 'inv_save_supplier(JSONB)',
    'inv_save_item(JSONB, UUID)', 'inv_archive_item(UUID, BOOLEAN)', 'inv_move(TEXT, JSONB, UUID, UUID, TEXT, TEXT)',
    'inv_count(JSONB, UUID, TEXT)', 'inv_history(UUID, BIGINT, INTEGER)', 'inv_board()', 'inv_report(DATE, DATE)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY['inv_role()', 'inv_user_name()', 'inv_require(BOOLEAN)', 'inv_number(TEXT, TEXT)', 'inv_clean_barcode(TEXT)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
END;
$$;
