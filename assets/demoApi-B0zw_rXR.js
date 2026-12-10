const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/nodefs-Cfaok8kt.js","assets/index-CiHi1QDi.js","assets/index-CJBxVm8j.css","assets/opfs-ahp-CX2DI6sE.js"])))=>i.map(i=>d[i]);
import{_ as __vitePreload,S as STAGE_SPEC,b as blockDays,R as REFLECTION_CYCLE,s as srQuestions,m as modelFields,a as modelById,f as fieldOptions}from"./index-CiHi1QDi.js";const __vite_glob_0_0=`-- שאלה גדולה · פרויקט שכבה ט · שחרית: טבלאות, פונקציות עזר והרשאות קריאה.
--
-- מי רואה מה (נאכף כאן, לא בממשק):
--   מנהלת (staff.is_admin): הכול.
--   מחנך.ת (class_homerooms): רק את הכיתות שלו.ה.
--   מנטור.ית (mentors + שיבוץ פעיל ב-assignments): רק את הקבוצות ששובצו אליו.ה.
--   נער.ה: רק את הקבוצה שלו.ה.
-- כתיבה: רק דרך פונקציות (security definer, במיגרציה הבאה) שבודקות הרשאה בעצמן.
-- לטבלאות אין insert/update/delete ל-authenticated.
-- פרויקט Supabase חדש לא נותן הרשאות אוטומטיות לטבלאות; כל הרשאה כתובה כאן במפורש.
--
-- נושא, שלבים, תאריכים, ספים ומחוון הם נתונים (לכל סמסטר), לא קוד.

create schema if not exists private;
revoke all on schema private from public;

-- ---------- סמסטר והגדרות ----------
create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  topic text not null default '' check (char_length(topic) <= 80),
  starts_on date,
  ends_on date,
  is_active boolean not null default false,
  signup_deadline timestamptz,                -- אחרי המועד: הנער.ה לא נרשם.ת, המחנך.ת משבצ.ת
  stuck_days int not null default 4 check (stuck_days between 1 and 60),             -- קבוצה בלי עדכון X ימים
  meeting_gap_days int not null default 8 check (meeting_gap_days between 1 and 60), -- מנטור.ית בלי פגישה רשומה X ימים
  slot_default_pairs int not null default 2 check (slot_default_pairs between 1 and 10), -- זוגות לשעת מנטור.ית
  -- שעות בית הספר: [{n, start, end}] (למשל שעה 4 = 11:30–12:15). בלוקים ושעות מנטורים נבחרים לפיהן.
  periods jsonb not null default '[]'::jsonb check (jsonb_typeof(periods) = 'array'),
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create unique index semesters_one_active on public.semesters (is_active) where is_active;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 20),
  track text not null default '' check (char_length(track) <= 80),   -- למשל "כיתה מקדמת"
  -- false = הכיתה מלווה רק על ידי המנטורים שלה (ט2: רות), בלי מקומות מהמאגר השכבתי
  uses_grade_pool boolean not null default true,
  created_at timestamptz not null default now()
);

-- קוד הצטרפות לכיתה (המחנך.ת נותן.ת לנערים.ות). טבלה נפרדת כדי שרק הצוות של הכיתה יראה אותו.
create table public.class_codes (
  class_id uuid primary key references public.classes (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6}$')
);

-- שלבי הפרויקט והבחינות. slug קבוע לשלבים שיש להם התנהגות מיוחדת ('question' = שאלת החקר).
create table public.stages (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  kind text not null default 'stage' check (kind in ('stage', 'exam')),
  position int not null check (position between 1 and 50),
  slug text check (slug ~ '^[a-z_]{1,30}$'),
  title text not null check (char_length(title) between 1 and 120),
  details text not null default '' check (char_length(details) <= 1000),
  needs_approval boolean not null default false,
  due_on date,
  unique (semester_id, kind, position),
  unique (semester_id, slug)
);

-- תאריך יעד שונה לכיתה מסוימת (גובר על stages.due_on)
create table public.stage_due_dates (
  stage_id uuid not null references public.stages (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  due_on date not null,
  primary key (stage_id, class_id)
);

-- ---------- אנשים ----------
-- כל מי שנכנס.ה (Google) מקבל.ת שורה כאן. נער.ה = יש class_id ואין שורה ב-staff.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '' check (char_length(email) <= 200),
  full_name text not null default '' check (char_length(full_name) <= 80),
  class_id uuid references public.classes (id) on delete set null,
  created_at timestamptz not null default now()
);
create index profiles_class_idx on public.profiles (class_id);

-- צוות לפי אימייל. user_id מתמלא כשהאדם נכנס.ת בפעם הראשונה (או מיד, אם כבר נכנס.ה).
create table public.staff (
  email text primary key check (email = lower(email) and email like '%_@_%'),
  full_name text not null check (char_length(full_name) between 1 and 80),
  is_admin boolean not null default false,
  user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.class_homerooms (
  class_id uuid not null references public.classes (id) on delete cascade,
  staff_email text not null references public.staff (email) on delete cascade on update cascade,
  primary key (class_id, staff_email)
);

-- מנטור.ית. האימייל יכול להגיע אחר כך (השם והקיבולת ידועים קודם).
create table public.mentors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 80),
  staff_email text unique references public.staff (email) on delete set null on update cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- "היקף" וקיבולת: שורה לכל מאגר. class_id = מנטור.ית כיתתי.ת; ריק = שכבתי.ת.
-- לאותו.ה מנטור.ית יכולות להיות שתי שורות (למשל ריעות: 2 לט3 בלבד ועוד 2 שכבתיים).
create table public.mentor_capacity (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  mentor_id uuid not null references public.mentors (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  pairs int not null check (pairs between 0 and 30),
  unique nulls not distinct (semester_id, mentor_id, class_id)
);

-- המקומות השכבתיים: שמורים לכיתה (class_id) או פתוחים לכל הכיתות (class_id ריק).
-- אין חלוקה לפי מנטור.ית: מי שנרשם.ת ראשון.ה תופס.ת מקום אצל כל מנטור.ית שכבתי.ת עם מקום.
create table public.grade_pool (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  seats int not null check (seats between 0 and 200),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (semester_id, class_id)
);

-- זמינות: משבצת פגישה שבועית קבועה. weekday: 0 = ראשון.
create table public.mentor_slots (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  mentor_id uuid not null references public.mentors (id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  in_block boolean not null default true,       -- בתוך בלוק הפרויקט או מחוצה לו
  max_pairs int not null default 2 check (max_pairs between 1 and 10),
  active boolean not null default true,          -- מנטור.ית ביטל.ה: false (השיבוצים נשארים ומסומנים למחנך.ת)
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- ---------- קבוצות ----------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete restrict,
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  last_activity_at timestamptz not null default now(),   -- פעילות של הנערים.ות (להתראת "תקוע")
  created_at timestamptz not null default now()
);
create index groups_class_idx on public.groups (class_id, semester_id);

-- 2–3 נערים.ות בקבוצה; נער.ה בקבוצה אחת בכל סמסטר (נאכף גם בטריגר).
create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  unique (semester_id, user_id)
);

-- ---------- שאלת חקר: גרסאות והחלטות ----------
create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  version int not null check (version >= 1),
  main_question text not null check (char_length(main_question) between 5 and 400),
  sub_questions jsonb not null default '[]'::jsonb check (jsonb_typeof(sub_questions) = 'array' and octet_length(sub_questions::text) <= 4000),
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz not null default now(),
  unique (group_id, version)
);

-- כל החלטה נשמרת (גם "הועבר למנהלת"); מצב הגרסה = ההחלטה האחרונה, או "ממתינה" אם אין.
create table public.question_reviews (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  version_id uuid not null references public.question_versions (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  action text not null check (action in ('approved', 'returned', 'escalated')),
  checklist jsonb not null default '{}'::jsonb check (jsonb_typeof(checklist) = 'object'),
  note text not null default '' check (char_length(note) <= 1000),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz not null default now()
);
create index question_reviews_version_idx on public.question_reviews (version_id, seq desc);

-- ---------- שלבים, הגשות ובחינות ----------
-- שורה חסרה = "לא התחיל".
create table public.submissions (
  group_id uuid not null references public.groups (id) on delete cascade,
  stage_id uuid not null references public.stages (id) on delete cascade,
  status text not null check (status in ('not_started', 'in_progress', 'submitted', 'approved', 'returned')),
  note text not null default '' check (char_length(note) <= 1000),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (group_id, stage_id)
);

-- בחינות (20 דקות) נרשמות לכל נער.ה
create table public.exam_results (
  stage_id uuid not null references public.stages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  group_id uuid references public.groups (id) on delete set null,
  taken boolean not null default true,
  score numeric(5, 2) check (score between 0 and 100),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (stage_id, user_id)
);

-- תזכורת ידנית: לכל הקבוצה (user_id ריק) או לנער.ה אחד.ת
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  stage_id uuid references public.stages (id) on delete set null,
  message text not null check (char_length(message) between 1 and 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);

-- ---------- שיבוץ מנטורים ----------
-- היסטוריה מלאה: החלפה = השיבוץ הקודם נסגר (active=false, מי, מתי, למה) ונפתח חדש.
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  mentor_id uuid not null references public.mentors (id) on delete restrict,
  capacity_id uuid not null references public.mentor_capacity (id) on delete restrict,
  slot_id uuid references public.mentor_slots (id) on delete set null,
  source text not null check (source in ('signup', 'manual')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  active boolean not null default true,
  ended_at timestamptz,
  ended_by uuid references auth.users (id) on delete set null,
  end_reason text not null default '' check (char_length(end_reason) <= 300)
);
create unique index assignments_one_active on public.assignments (group_id) where active;
create index assignments_capacity_idx on public.assignments (capacity_id) where active;
create index assignments_slot_idx on public.assignments (slot_id) where active;

-- ---------- ליווי ----------
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  mentor_id uuid not null references public.mentors (id) on delete cascade,
  met_on date not null,
  discussed text not null default '' check (char_length(discussed) <= 2000),
  next_steps text not null default '' check (char_length(next_steps) <= 2000),
  status text not null check (status in ('on_track', 'needs_attention', 'stuck', 'no_show')),
  next_meeting_on date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index meetings_group_idx on public.meetings (group_id, met_on desc);

-- הערה או דגל "דרוש סיוע" מהמנטור.ית למחנך.ת
create table public.flags (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null check (kind in ('note', 'help')),
  message text not null check (char_length(message) between 1 and 1000),
  raised_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);

create table public.interview_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  expert_name text not null check (char_length(expert_name) between 1 and 120),
  expert_role text not null default '' check (char_length(expert_role) <= 200),
  contact text not null default '' check (char_length(contact) <= 200),
  planned_at timestamptz,
  place text not null default '' check (char_length(place) <= 200),
  parent_approval boolean not null default false,
  status text not null default 'requested' check (status in ('requested', 'approved', 'returned', 'done', 'cancelled')),
  decision_note text not null default '' check (char_length(decision_note) <= 1000),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- מי לא נמצא.ת: היעדרות של נער.ה מבלוק הפרויקט (block) או מפגישה עם המנטור.ית (meeting), ביום מסוים
create table public.absences (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  absent_on date not null,
  source text not null default 'block' check (source in ('block', 'meeting')),
  note text not null default '' check (char_length(note) <= 300),
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, absent_on, source)
);
create index absences_group_idx on public.absences (group_id, absent_on desc);

-- ---------- הערכה ----------
create table public.rubric_criteria (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  position int not null check (position between 1 and 50),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  applies_to text not null check (applies_to in ('group', 'student')),
  max_score numeric(5, 2) not null default 4 check (max_score > 0),
  weight numeric(5, 2) not null default 1 check (weight > 0),
  levels jsonb not null default '[]'::jsonb check (jsonb_typeof(levels) = 'array'),
  unique (semester_id, position)
);

create table public.rubric_scores (
  id uuid primary key default gen_random_uuid(),
  criterion_id uuid not null references public.rubric_criteria (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  student_id uuid references auth.users (id) on delete cascade,   -- ריק לקריטריון קבוצתי
  scorer_id uuid not null references auth.users (id) on delete cascade,
  score numeric(5, 2) not null check (score >= 0),
  comment text not null default '' check (char_length(comment) <= 1000),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (criterion_id, group_id, student_id, scorer_id)
);

-- הציון המסכם שהמחנך.ת מזין.ה בתעודה (אפשר לעקוף את החישוב, עם הערה)
create table public.final_grades (
  semester_id uuid not null references public.semesters (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  grade numeric(5, 2) check (grade between 0 and 100),
  note text not null default '' check (char_length(note) <= 500),
  set_by uuid references auth.users (id) on delete set null,
  set_at timestamptz not null default now(),
  primary key (semester_id, user_id)
);

-- ---------- לוח זמנים ----------
-- בלוקי הפרויקט השבועיים של כל כיתה
create table public.class_blocks (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  label text not null default '' check (char_length(label) <= 60),
  check (ends_at > starts_at)
);

-- ---------- פונקציות עזר (security definer: קוראות בלי RLS, כדי שהמדיניות לא תיכנס לרקורסיה) ----------
create or replace function public.active_semester() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.semesters where is_active
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and is_admin)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid())
$$;

create or replace function public.my_class() returns uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.profiles where user_id = auth.uid()
$$;

create or replace function public.my_mentor_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.mentors m join public.staff s on s.email = m.staff_email where s.user_id = auth.uid()
$$;

-- מנהלת, או מחנך.ת של הכיתה
create or replace function public.can_manage_class(cls uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (
      select 1 from public.class_homerooms ch join public.staff s on s.email = ch.staff_email
      where s.user_id = auth.uid() and ch.class_id = cls
    )
  )
$$;

create or replace function public.student_class(u uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.profiles where user_id = u
$$;

create or replace function public.group_class(g uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.groups where id = g
$$;

create or replace function public.is_group_member(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = auth.uid())
$$;

-- מנטור.ית עם שיבוץ פעיל לקבוצה (מנטור.ית שהוחלף.ה מאבד.ת את הגישה)
create or replace function public.is_group_mentor(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    join public.mentors m on m.id = a.mentor_id
    join public.staff s on s.email = m.staff_email
    where a.group_id = g and a.active and s.user_id = auth.uid()
  )
$$;

-- צוות שמלווה את הקבוצה: המנטור.ית שלה, המחנך.ת של הכיתה או המנהלת
create or replace function public.can_staff_group(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_group_mentor(g) or public.can_manage_class(public.group_class(g))
$$;

create or replace function public.can_see_group(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_group_member(g) or public.can_staff_group(g))
$$;

create or replace function public.can_see_profile(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    target = auth.uid()
    or public.is_admin()
    -- צוות רואה שמות של צוות (מי החליט.ה, מי רשם.ה)
    or (public.is_staff() and exists (select 1 from public.staff where user_id = target))
    -- מחנך.ת: הנערים.ות בכיתה
    or exists (select 1 from public.profiles p where p.user_id = target and p.class_id is not null and public.can_manage_class(p.class_id))
    -- חברי.ות הקבוצה והמנטור.ית שלה
    or exists (
      select 1 from public.group_members gm
      where gm.user_id = target and (public.is_group_member(gm.group_id) or public.is_group_mentor(gm.group_id))
    )
  )
$$;

-- ---------- RLS: קריאה בלבד ----------
alter table public.semesters enable row level security;
alter table public.classes enable row level security;
alter table public.class_codes enable row level security;
alter table public.stages enable row level security;
alter table public.stage_due_dates enable row level security;
alter table public.profiles enable row level security;
alter table public.staff enable row level security;
alter table public.class_homerooms enable row level security;
alter table public.mentors enable row level security;
alter table public.mentor_capacity enable row level security;
alter table public.grade_pool enable row level security;
alter table public.mentor_slots enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.question_versions enable row level security;
alter table public.question_reviews enable row level security;
alter table public.submissions enable row level security;
alter table public.exam_results enable row level security;
alter table public.reminders enable row level security;
alter table public.assignments enable row level security;
alter table public.meetings enable row level security;
alter table public.flags enable row level security;
alter table public.interview_requests enable row level security;
alter table public.rubric_criteria enable row level security;
alter table public.rubric_scores enable row level security;
alter table public.final_grades enable row level security;
alter table public.class_blocks enable row level security;
alter table public.absences enable row level security;

-- הגדרות הסמסטר, השלבים והמחוון גלויים לכל מי שמחובר.ת
create policy semesters_select on public.semesters for select to authenticated using (true);
create policy stages_select on public.stages for select to authenticated using (true);
create policy stage_due_dates_select on public.stage_due_dates for select to authenticated using (true);
create policy rubric_criteria_select on public.rubric_criteria for select to authenticated using (true);

create policy classes_select on public.classes for select to authenticated
  using (public.is_staff() or id = public.my_class());
create policy class_codes_select on public.class_codes for select to authenticated
  using (public.can_manage_class(class_id));
create policy class_blocks_select on public.class_blocks for select to authenticated
  using (public.is_staff() or class_id = public.my_class());

create policy profiles_select on public.profiles for select to authenticated
  using (public.can_see_profile(user_id));
create policy staff_select on public.staff for select to authenticated
  using (public.is_admin() or user_id = auth.uid());
create policy class_homerooms_select on public.class_homerooms for select to authenticated
  using (public.is_staff());

-- מנטורים, קיבולת וזמינות: לצוות. נער.ה רואה רק את המנטור.ית של הקבוצה שלו.ה (ההרשמה עוברת דרך פונקציה).
create policy mentors_select on public.mentors for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.assignments a where a.mentor_id = mentors.id and a.active and public.is_group_member(a.group_id)
  ));
create policy mentor_capacity_select on public.mentor_capacity for select to authenticated using (public.is_staff());
create policy grade_pool_select on public.grade_pool for select to authenticated using (public.is_staff());
create policy mentor_slots_select on public.mentor_slots for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.assignments a where a.slot_id = mentor_slots.id and a.active and public.is_group_member(a.group_id)
  ));

create policy groups_select on public.groups for select to authenticated using (public.can_see_group(id));
create policy group_members_select on public.group_members for select to authenticated using (public.can_see_group(group_id));
create policy question_versions_select on public.question_versions for select to authenticated using (public.can_see_group(group_id));
-- "הועבר למנהלת" (וההערה שלו) פנימי לצוות
create policy question_reviews_select on public.question_reviews for select to authenticated
  using (public.can_staff_group(group_id) or (public.is_group_member(group_id) and action <> 'escalated'));
create policy submissions_select on public.submissions for select to authenticated using (public.can_see_group(group_id));
create policy assignments_select on public.assignments for select to authenticated using (public.can_see_group(group_id));
create policy interview_requests_select on public.interview_requests for select to authenticated using (public.can_see_group(group_id));
create policy reminders_select on public.reminders for select to authenticated
  using (public.can_staff_group(group_id) or (public.is_group_member(group_id) and (user_id is null or user_id = auth.uid())));

-- רק לצוות שמלווה את הקבוצה (לא לנערים.ות)
create policy meetings_select on public.meetings for select to authenticated using (public.can_staff_group(group_id));
create policy flags_select on public.flags for select to authenticated using (public.can_staff_group(group_id));
create policy absences_select on public.absences for select to authenticated using (public.can_staff_group(group_id));
create policy rubric_scores_select on public.rubric_scores for select to authenticated using (public.can_staff_group(group_id));

-- בחינות וציון מסכם: הנער.ה עצמו.ה, המחנך.ת והמנהלת
create policy exam_results_select on public.exam_results for select to authenticated
  using (user_id = auth.uid() or public.can_manage_class(public.student_class(user_id)));
create policy final_grades_select on public.final_grades for select to authenticated
  using (user_id = auth.uid() or public.can_manage_class(public.student_class(user_id)));

-- ---------- הרשאות טבלה ----------
-- רק הטבלאות של הפרויקט, בשמן. המסד משותף עם "המרחב שלי" (טבלאות hub_*): "on all tables in schema public" היה משנה גם את ההרשאות שלהן ושובר את האתר.
do $$
declare t text;
begin
  foreach t in array array['semesters', 'classes', 'class_codes', 'stages', 'stage_due_dates', 'profiles', 'staff', 'class_homerooms',
    'mentors', 'mentor_capacity', 'grade_pool', 'mentor_slots', 'groups', 'group_members', 'question_versions', 'question_reviews',
    'submissions', 'exam_results', 'reminders', 'assignments', 'meetings', 'flags', 'interview_requests', 'absences',
    'rubric_criteria', 'rubric_scores', 'final_grades', 'class_blocks']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
grant usage on schema public to anon, authenticated, service_role;
`,__vite_glob_0_1=`-- פעולות (כתיבה) ו"מי אני". כל פעולה בודקת הרשאה בעצמה: security definer + search_path ריק.
-- שגיאות בעברית, כי הממשק מציג אותן כמו שהן. 42501 = אין הרשאה; P0001 = בקשה לא תקינה.

-- ---------- עזרים פנימיים (בסכמה private: לא נחשפים ל-API) ----------
create or replace function private.deny(msg text) returns void language plpgsql as $$
begin raise exception using message = msg, errcode = '42501'; end $$;

create or replace function private.fail(msg text) returns void language plpgsql as $$
begin raise exception using message = msg, errcode = 'P0001'; end $$;

create or replace function private.touch_group(g uuid) returns void
language sql security definer set search_path = '' as $$
  update public.groups set last_activity_at = now() where id = g
$$;

-- הקבוצה של מי שמחובר.ת, בסמסטר הפעיל
create or replace function private.my_group() returns uuid
language sql stable security definer set search_path = '' as $$
  select gm.group_id from public.group_members gm
  where gm.user_id = auth.uid() and gm.semester_id = public.active_semester()
$$;

-- קוד בן 6 תווים בלי תווים שמתבלבלים (0/O, 1/I/L)
create or replace function private.new_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = c)
          and not exists (select 1 from public.class_codes where code = c);
  end loop;
  return c;
end $$;

-- מצב גרסה של שאלה: ההחלטה האחרונה, או 'submitted' (ממתינה) אם אין
create or replace function private.question_state(v uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select action from public.question_reviews where version_id = v order by seq desc limit 1),
    'submitted')
$$;

-- עדכון סטטוס של שלב לקבוצה (שורה חסרה = לא התחיל). p_note ריק = משאירים את ההערה הקיימת.
create or replace function private.put_submission(g uuid, st uuid, new_status text, by_user uuid, p_note text)
returns void language sql security definer set search_path = '' as $$
  insert into public.submissions (group_id, stage_id, status, note, submitted_at, decided_at, decided_by, updated_at)
  values (g, st, new_status, coalesce(p_note, ''),
          case when new_status = 'submitted' then now() end,
          case when new_status in ('approved', 'returned') then now() end,
          case when new_status in ('approved', 'returned') then by_user end,
          now())
  on conflict (group_id, stage_id) do update set
    status = excluded.status,
    note = coalesce(p_note, public.submissions.note),
    submitted_at = case when excluded.status = 'submitted' then now() else public.submissions.submitted_at end,
    decided_at = case when excluded.status in ('approved', 'returned') then now() else public.submissions.decided_at end,
    decided_by = case when excluded.status in ('approved', 'returned') then by_user else public.submissions.decided_by end,
    updated_at = now()
$$;

revoke all on all functions in schema private from public;

-- ---------- טריגרים ----------
-- כניסה ראשונה (Google): פרופיל, וחיבור לשורת הצוות לפי האימייל
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, email, full_name)
  values (new.id, lower(coalesce(new.email, '')),
          left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 80))
  on conflict (user_id) do nothing;
  update public.staff set user_id = new.id where email = lower(new.email) and user_id is null;
  return new;
end $$;
-- בתוך "המרחב שלי" (יש טבלת hub_profiles) אין טריגר על auth.users: כל כניסה של כל השכבות הייתה עוברת בו,
-- ושגיאה בו הייתה חוסמת את הכניסה לאתר לכולם. שם הפרופיל נוצר כשנער.ה משכבה ט או איש.ת צוות נכנסים לפרויקט (enter_project).
do $$ begin
  if to_regclass('public.hub_profiles') is null then
    create trigger on_auth_user_created after insert on auth.users
      for each row execute function private.handle_new_user();
  end if;
end $$;

-- איש.ת צוות שנוסף.ה אחרי שכבר נכנס.ה: מחברים מיד
create or replace function private.link_staff_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is null then
    select id into new.user_id from auth.users where lower(email) = new.email;
  end if;
  return new;
end $$;
create trigger staff_link_user before insert or update of email on public.staff
  for each row execute function private.link_staff_user();

-- עד שלושה בקבוצה; הסמסטר נלקח מהקבוצה. נועלים את הקבוצה כדי ששתי הצטרפויות במקביל לא יעברו את התקרה.
create or replace function private.group_members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid;
begin
  select semester_id into v_sem from public.groups where id = new.group_id for update;
  new.semester_id := v_sem;
  if (select count(*) from public.group_members where group_id = new.group_id) >= 3 then
    perform private.fail('הקבוצה מלאה: עד שלושה נערים.ות בקבוצה');
  end if;
  return new;
end $$;
create trigger group_members_guard before insert on public.group_members
  for each row execute function private.group_members_guard();

-- ---------- מי אני ----------
create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'user_id', p.user_id,
    'email', p.email,
    'full_name', coalesce(s.full_name, p.full_name),
    'is_admin', coalesce(s.is_admin, false),
    'is_staff', s.email is not null,
    'homeroom_classes', (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name), '[]'::jsonb)
      from public.class_homerooms ch join public.classes c on c.id = ch.class_id
      where ch.staff_email = s.email),
    'mentor_id', (select m.id from public.mentors m where m.staff_email = s.email),
    'class', (select jsonb_build_object('id', c.id, 'name', c.name) from public.classes c where c.id = p.class_id),
    'group_id', (select gm.group_id from public.group_members gm where gm.user_id = p.user_id and gm.semester_id = public.active_semester()),
    'semester', (select jsonb_build_object('id', x.id, 'name', x.name, 'topic', x.topic, 'periods', x.periods) from public.semesters x where x.is_active)
  )
  from public.profiles p
  left join public.staff s on s.user_id = p.user_id
  where p.user_id = auth.uid()
$$;

-- ---------- נער.ה: כיתה וקבוצה ----------
create or replace function public.set_my_name(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform private.deny('צריך להתחבר'); end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 60 then perform private.fail('השם צריך להיות באורך 2 עד 60 תווים'); end if;
  update public.profiles set full_name = btrim(p_name) where user_id = auth.uid();
end $$;

create or replace function public.join_class(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_class uuid; v_name text; v_current uuid;
begin
  if auth.uid() is null then perform private.deny('צריך להתחבר'); end if;
  if public.is_staff() then perform private.fail('חשבון צוות לא מצטרף לכיתה'); end if;
  -- בתוך "המרחב שלי" הכיתה נקבעת לפי הכיתה שם (enter_project), ולכן אין קודים: כך רק שכבה ט נכנסת
  if to_regclass('public.hub_profiles') is not null then
    perform private.fail('הכיתה נקבעת לפי הכיתה שלך במרחב שלי. אם היא לא נכונה, פנו למחנך.ת');
  end if;
  select c.id, c.name into v_class, v_name
    from public.class_codes cc join public.classes c on c.id = cc.class_id
    where cc.code = upper(btrim(coalesce(p_code, '')));
  if v_class is null then perform private.fail('הקוד לא נמצא. בדקו את הקוד עם המחנך.ת'); end if;
  select class_id into v_current from public.profiles where user_id = auth.uid();
  if v_current is distinct from v_class and exists (select 1 from public.group_members where user_id = auth.uid()) then
    perform private.fail('כבר יש לך קבוצה בכיתה אחרת. פנו למחנך.ת');
  end if;
  update public.profiles set class_id = v_class where user_id = auth.uid();
  return jsonb_build_object('class_id', v_class, 'name', v_name);
end $$;

create or replace function public.create_group() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_class uuid := public.my_class(); v_id uuid; v_code text;
begin
  if auth.uid() is null then perform private.deny('צריך להתחבר'); end if;
  if v_class is null then perform private.fail('קודם מצטרפים לכיתה עם הקוד מהמחנך.ת'); end if;
  if v_sem is null then perform private.fail('אין כרגע סמסטר פעיל'); end if;
  if private.my_group() is not null then perform private.fail('כבר יש לך קבוצה'); end if;
  v_code := private.new_code();
  insert into public.groups (semester_id, class_id, invite_code) values (v_sem, v_class, v_code) returning id into v_id;
  insert into public.group_members (group_id, user_id, semester_id) values (v_id, auth.uid(), v_sem);
  return jsonb_build_object('group_id', v_id, 'invite_code', v_code);
end $$;

create or replace function public.join_group(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); g record;
begin
  if auth.uid() is null then perform private.deny('צריך להתחבר'); end if;
  if public.my_class() is null then perform private.fail('קודם מצטרפים לכיתה עם הקוד מהמחנך.ת'); end if;
  if private.my_group() is not null then perform private.fail('כבר יש לך קבוצה'); end if;
  select * into g from public.groups where invite_code = upper(btrim(coalesce(p_code, ''))) and semester_id = v_sem;
  if not found then perform private.fail('הקוד לא נמצא. בקשו מבן.ת הזוג את הקוד שוב'); end if;
  if g.class_id is distinct from public.my_class() then perform private.fail('הקבוצה הזאת בכיתה אחרת'); end if;
  insert into public.group_members (group_id, user_id, semester_id) values (g.id, auth.uid(), v_sem);  -- הטריגר בודק תקרה
  perform private.touch_group(g.id);
  return g.id;
end $$;

create or replace function public.leave_group() returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group();
begin
  if v_group is null then perform private.fail('אין לך קבוצה'); end if;
  perform 1 from public.groups where id = v_group for update;
  if exists (select 1 from public.assignments where group_id = v_group and active) then
    perform private.fail('לקבוצה כבר יש מנטור.ית. כדי לצאת פונים למחנך.ת');
  end if;
  delete from public.group_members where group_id = v_group and user_id = auth.uid();
  if not exists (select 1 from public.group_members where group_id = v_group) then
    delete from public.groups where id = v_group;
  end if;
end $$;

-- ---------- שאלת חקר ----------
create or replace function public.submit_question(p_main text, p_subs jsonb default '[]'::jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid := private.my_group();
  v_main text := btrim(coalesce(p_main, ''));
  v_subs jsonb; v_ver int; v_id uuid; v_stage uuid;
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  if char_length(v_main) not between 5 and 400 then perform private.fail('שאלת החקר צריכה להיות באורך 5 עד 400 תווים'); end if;
  if p_subs is null or jsonb_typeof(p_subs) <> 'array' then perform private.fail('תתי-השאלות לא תקינות'); end if;
  select coalesce(jsonb_agg(btrim(t.x)), '[]'::jsonb) into v_subs
    from jsonb_array_elements_text(p_subs) as t(x) where btrim(t.x) <> '';
  if jsonb_array_length(v_subs) > 8 then perform private.fail('עד 8 תתי-שאלות'); end if;
  if exists (select 1 from jsonb_array_elements_text(v_subs) as t(x) where char_length(t.x) > 300) then
    perform private.fail('כל תת-שאלה עד 300 תווים');
  end if;
  perform 1 from public.groups where id = v_group for update;   -- מספור גרסאות ברצף גם כששני בני הזוג שולחים יחד
  select coalesce(max(version), 0) + 1 into v_ver from public.question_versions where group_id = v_group;
  insert into public.question_versions (group_id, version, main_question, sub_questions, submitted_by)
    values (v_group, v_ver, v_main, v_subs, auth.uid()) returning id into v_id;
  select s.id into v_stage from public.stages s join public.groups g on g.semester_id = s.semester_id
    where g.id = v_group and s.slug = 'question';
  if v_stage is not null then perform private.put_submission(v_group, v_stage, 'submitted', null, null); end if;
  perform private.touch_group(v_group);
  return v_id;
end $$;

-- p_action: approved / returned (חובה הערה) / escalated (העברה למנהלת; רק המנהלת מחליטה אחר כך)
-- p_checklist: חמשת הקריטריונים (open, topic, researchable, not_closed, relevant) כ-true/false
create or replace function public.review_question(p_version uuid, p_action text, p_note text default '', p_checklist jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v record; v_state text; v_stage uuid; v_note text := btrim(coalesce(p_note, ''));
begin
  select qv.id, qv.group_id, qv.version, g.class_id, g.semester_id into v
    from public.question_versions qv join public.groups g on g.id = qv.group_id
    where qv.id = p_version;
  if not found then perform private.fail('השאלה לא נמצאה'); end if;
  if not public.can_manage_class(v.class_id) then perform private.deny('אין הרשאה לאשר שאלות בכיתה הזאת'); end if;
  if p_action is null or p_action not in ('approved', 'returned', 'escalated') then perform private.fail('פעולה לא מוכרת'); end if;
  if p_checklist is null then p_checklist := '{}'::jsonb; end if;
  if jsonb_typeof(p_checklist) <> 'object' or exists (
       select 1 from jsonb_each(p_checklist) e
       where e.key not in ('open', 'topic', 'researchable', 'not_closed', 'relevant') or jsonb_typeof(e.value) <> 'boolean') then
    perform private.fail('רשימת הבדיקה לא תקינה');
  end if;
  perform 1 from public.groups where id = v.group_id for update;
  if v.version <> (select max(version) from public.question_versions where group_id = v.group_id) then
    perform private.fail('יש גרסה חדשה יותר של השאלה');
  end if;
  v_state := private.question_state(v.id);
  if v_state in ('approved', 'returned') then perform private.fail('כבר הוחלט על הגרסה הזאת'); end if;
  if v_state = 'escalated' and not public.is_admin() then perform private.deny('השאלה הועברה למנהלת'); end if;
  if v_state = 'escalated' and p_action = 'escalated' then perform private.fail('השאלה כבר הועברה למנהלת'); end if;
  if p_action = 'returned' and v_note = '' then perform private.fail('כשמחזירים שאלה צריך לכתוב הערה'); end if;
  insert into public.question_reviews (version_id, group_id, action, checklist, note, reviewed_by)
    values (v.id, v.group_id, p_action, p_checklist, v_note, auth.uid());
  if p_action in ('approved', 'returned') then
    select id into v_stage from public.stages where semester_id = v.semester_id and slug = 'question';
    if v_stage is not null then perform private.put_submission(v.group_id, v_stage, p_action, auth.uid(), nullif(v_note, '')); end if;
  end if;
end $$;

-- ---------- שלבים ----------
-- נער.ה מסמן.ת "בעבודה" או "הוגש" (שאלת החקר עוברת דרך submit_question)
create or replace function public.set_my_stage_status(p_stage uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group(); st record; v_now text;
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  select * into st from public.stages where id = p_stage and semester_id = public.active_semester();
  if not found or st.kind <> 'stage' then perform private.fail('השלב לא נמצא'); end if;
  if st.slug = 'question' then perform private.fail('את שאלת החקר שולחים בעמוד השאלה'); end if;
  if p_status is null or p_status not in ('in_progress', 'submitted') then perform private.fail('סטטוס לא תקין'); end if;
  select status into v_now from public.submissions where group_id = v_group and stage_id = p_stage;
  if v_now = 'approved' then perform private.fail('השלב כבר אושר'); end if;
  perform private.put_submission(v_group, p_stage, p_status, null, null);
  perform private.touch_group(v_group);
end $$;

-- צוות: מנטור.ית מאשר.ת או מחזיר.ה; מחנך.ת ומנהלת יכולים גם לתקן לכל סטטוס.
-- שלב ש"דורש אישור" (כמו הקמת הזוג) — רק המחנך.ת (או המנהלת) מאשר.ת או מחזיר.ה.
create or replace function public.set_stage_status(p_group uuid, p_stage uuid, p_status text, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare st record; v_note text := btrim(coalesce(p_note, '')); v_manager boolean;
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  select s.* into st from public.stages s join public.groups g on g.semester_id = s.semester_id
    where s.id = p_stage and g.id = p_group;
  if not found or st.kind <> 'stage' then perform private.fail('השלב לא נמצא'); end if;
  if st.slug = 'question' then perform private.fail('שאלת החקר מאושרת בתור השאלות'); end if;
  if p_status is null or p_status not in ('not_started', 'in_progress', 'submitted', 'approved', 'returned') then
    perform private.fail('סטטוס לא תקין');
  end if;
  v_manager := public.can_manage_class(public.group_class(p_group));
  if st.needs_approval and not v_manager then perform private.deny('את השלב הזה מאשר.ת המחנך.ת'); end if;
  if not v_manager and p_status not in ('approved', 'returned') then
    perform private.deny('מנטור.ית יכול.ה לאשר או להחזיר בלבד');
  end if;
  if p_status = 'returned' and v_note = '' then perform private.fail('כשמחזירים צריך לכתוב הערה'); end if;
  if p_status = 'not_started' then
    delete from public.submissions where group_id = p_group and stage_id = p_stage;
  else
    perform private.put_submission(p_group, p_stage, p_status, auth.uid(), nullif(v_note, ''));
  end if;
end $$;

create or replace function public.record_exam(p_stage uuid, p_user uuid, p_taken boolean, p_score numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare st record; v_group uuid;
begin
  select * into st from public.stages where id = p_stage;
  if not found or st.kind <> 'exam' then perform private.fail('הבחינה לא נמצאה'); end if;
  if public.student_class(p_user) is null or not public.can_manage_class(public.student_class(p_user)) then
    perform private.deny('אין הרשאה לנער.ה הזה.ו');
  end if;
  if p_score is not null and (p_score < 0 or p_score > 100) then perform private.fail('הציון צריך להיות בין 0 ל-100'); end if;
  select group_id into v_group from public.group_members where user_id = p_user and semester_id = st.semester_id;
  insert into public.exam_results (stage_id, user_id, group_id, taken, score, recorded_by, recorded_at)
    values (p_stage, p_user, v_group, coalesce(p_taken, true), p_score, auth.uid(), now())
  on conflict (stage_id, user_id) do update set
    taken = excluded.taken, score = excluded.score, group_id = excluded.group_id,
    recorded_by = excluded.recorded_by, recorded_at = now();
end $$;

-- ---------- תזכורות ----------
create or replace function public.send_reminder(p_group uuid, p_message text, p_user uuid default null, p_stage uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_msg text := btrim(coalesce(p_message, ''));
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  if char_length(v_msg) not between 1 and 500 then perform private.fail('התזכורת צריכה להיות באורך 1 עד 500 תווים'); end if;
  if p_user is not null and not exists (select 1 from public.group_members where group_id = p_group and user_id = p_user) then
    perform private.fail('הנער.ה לא בקבוצה הזאת');
  end if;
  if p_stage is not null and not exists (
       select 1 from public.stages s join public.groups g on g.semester_id = s.semester_id where s.id = p_stage and g.id = p_group) then
    perform private.fail('השלב לא נמצא');
  end if;
  insert into public.reminders (group_id, user_id, stage_id, message, created_by)
    values (p_group, p_user, p_stage, v_msg, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.mark_reminder_seen(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.reminders where id = p_id;
  if not found or not public.is_group_member(r.group_id) or (r.user_id is not null and r.user_id <> auth.uid()) then
    perform private.deny('אין הרשאה');
  end if;
  update public.reminders set seen_at = coalesce(seen_at, now()) where id = p_id;
end $$;

-- ---------- מי לא נמצא.ת ----------
-- קובע בדיוק מי חסר.ה ביום מסוים (מסמנים את כולם בבת אחת): מי שברשימה נרשם.ת, מי שלא — נמחק.ת מהיום הזה.
-- p_absent: מערך של user_id, כולם מהקבוצה.
create or replace function private.set_absences(g uuid, on_day date, p_absent jsonb, src text, p_note text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[];
begin
  if on_day is null then perform private.fail('חסר תאריך'); end if;
  if p_absent is null or jsonb_typeof(p_absent) <> 'array' then perform private.fail('רשימת החסרים לא תקינה'); end if;
  select coalesce(array_agg(x::uuid), '{}') into v_ids from jsonb_array_elements_text(p_absent) as t(x);
  if exists (select 1 from unnest(v_ids) u where not exists (select 1 from public.group_members where group_id = g and user_id = u)) then
    perform private.fail('יש ברשימה מי שלא בקבוצה');
  end if;
  delete from public.absences where group_id = g and absent_on = on_day and source = src and not (user_id = any (v_ids));
  insert into public.absences (group_id, user_id, absent_on, source, note, recorded_by)
    select g, u, on_day, src, left(btrim(coalesce(p_note, '')), 300), auth.uid() from unnest(v_ids) u
  on conflict (user_id, absent_on, source) do update set note = excluded.note, recorded_by = excluded.recorded_by;
  return coalesce(array_length(v_ids, 1), 0);
end $$;
revoke all on function private.set_absences(uuid, date, jsonb, text, text) from public;

-- מחנך.ת או מנטור.ית רושמים מי לא נמצא.ת היום בבלוק הפרויקט
create or replace function public.set_absences(p_group uuid, p_on date, p_absent jsonb, p_note text default '') returns int
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  return private.set_absences(p_group, p_on, p_absent, 'block', p_note);
end $$;

create or replace function public.remove_absence(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid;
begin
  select group_id into v_group from public.absences where id = p_id;
  if v_group is null or not public.can_staff_group(v_group) then perform private.deny('אין הרשאה'); end if;
  delete from public.absences where id = p_id;
end $$;

-- ---------- מנטור.ית: פגישות ודגלים ----------
-- p_absent: מי מהקבוצה לא הגיע.ה לפגישה (נרשם כהיעדרות מפגישה באותו יום)
create or replace function public.log_meeting(p_group uuid, p_met_on date, p_status text, p_discussed text default '',
                                              p_next_steps text default '', p_next_meeting_on date default null,
                                              p_absent jsonb default '[]'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_mentor uuid := public.my_mentor_id(); v_id uuid;
begin
  if v_mentor is null or not public.is_group_mentor(p_group) then perform private.deny('רק המנטור.ית של הקבוצה רושם.ת פגישה'); end if;
  if p_met_on is null then perform private.fail('חסר תאריך הפגישה'); end if;
  if p_status is null or p_status not in ('on_track', 'needs_attention', 'stuck', 'no_show') then perform private.fail('סטטוס לא תקין'); end if;
  if p_next_meeting_on is not null and p_next_meeting_on < p_met_on then perform private.fail('הפגישה הבאה לפני הפגישה הזאת'); end if;
  insert into public.meetings (group_id, mentor_id, met_on, discussed, next_steps, status, next_meeting_on, created_by)
    values (p_group, v_mentor, p_met_on, btrim(coalesce(p_discussed, '')), btrim(coalesce(p_next_steps, '')), p_status, p_next_meeting_on, auth.uid())
    returning id into v_id;
  perform private.set_absences(p_group, p_met_on, coalesce(p_absent, '[]'::jsonb), 'meeting', 'לא הגיע.ה לפגישה עם המנטור.ית');
  return v_id;
end $$;

create or replace function public.raise_flag(p_group uuid, p_kind text, p_message text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_msg text := btrim(coalesce(p_message, ''));
begin
  if not (public.is_group_mentor(p_group) or public.is_admin()) then perform private.deny('רק המנטור.ית של הקבוצה שולח.ת דיווח'); end if;
  if p_kind is null or p_kind not in ('note', 'help') then perform private.fail('סוג דיווח לא מוכר'); end if;
  if char_length(v_msg) not between 1 and 1000 then perform private.fail('הדיווח צריך להיות באורך 1 עד 1000 תווים'); end if;
  insert into public.flags (group_id, kind, message, raised_by) values (p_group, p_kind, v_msg, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.resolve_flag(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.flags where id = p_id;
  if not found or not public.can_manage_class(public.group_class(r.group_id)) then perform private.deny('אין הרשאה'); end if;
  update public.flags set resolved_at = coalesce(resolved_at, now()), resolved_by = coalesce(resolved_by, auth.uid()) where id = p_id;
end $$;

-- ---------- ראיון מומחה ----------
-- הקבוצה שולחת בקשה (p_id ריק) או מתקנת בקשה שעוד לא אושרה
create or replace function public.save_interview(p_expert_name text, p_expert_role text default '', p_contact text default '',
                                                 p_planned_at timestamptz default null, p_place text default '',
                                                 p_parent_approval boolean default false, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group(); r record; v_id uuid; v_name text := btrim(coalesce(p_expert_name, ''));
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  if char_length(v_name) not between 1 and 120 then perform private.fail('חסר שם המומחה.ית'); end if;
  if p_id is null then
    insert into public.interview_requests (group_id, expert_name, expert_role, contact, planned_at, place, parent_approval, created_by)
      values (v_group, v_name, btrim(coalesce(p_expert_role, '')), btrim(coalesce(p_contact, '')), p_planned_at,
              btrim(coalesce(p_place, '')), coalesce(p_parent_approval, false), auth.uid())
      returning id into v_id;
  else
    select * into r from public.interview_requests where id = p_id for update;
    if not found or r.group_id <> v_group then perform private.deny('אין הרשאה'); end if;
    if r.status not in ('requested', 'returned') then perform private.fail('אחרי אישור אי אפשר לשנות את הבקשה. פנו למחנך.ת'); end if;
    update public.interview_requests set
      expert_name = v_name, expert_role = btrim(coalesce(p_expert_role, '')), contact = btrim(coalesce(p_contact, '')),
      planned_at = p_planned_at, place = btrim(coalesce(p_place, '')), parent_approval = coalesce(p_parent_approval, false),
      status = 'requested', updated_at = now()
      where id = p_id;
    v_id := p_id;
  end if;
  perform private.touch_group(v_group);
  return v_id;
end $$;

create or replace function public.decide_interview(p_id uuid, p_status text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_note text := btrim(coalesce(p_note, ''));
begin
  select * into r from public.interview_requests where id = p_id for update;
  if not found or not public.can_manage_class(public.group_class(r.group_id)) then perform private.deny('אין הרשאה'); end if;
  if p_status is null or p_status not in ('approved', 'returned', 'done', 'cancelled') then perform private.fail('סטטוס לא תקין'); end if;
  if p_status = 'returned' and v_note = '' then perform private.fail('כשמחזירים בקשה צריך לכתוב הערה'); end if;
  update public.interview_requests set status = p_status, decision_note = v_note, decided_by = auth.uid(), decided_at = now(), updated_at = now()
    where id = p_id;
end $$;

-- ---------- מחוון ----------
create or replace function public.save_score(p_criterion uuid, p_group uuid, p_score numeric, p_student uuid default null, p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  select * into c from public.rubric_criteria where id = p_criterion;
  if not found or c.semester_id <> (select semester_id from public.groups where id = p_group) then perform private.fail('הקריטריון לא נמצא'); end if;
  if c.applies_to = 'group' and p_student is not null then perform private.fail('זה קריטריון קבוצתי'); end if;
  if c.applies_to = 'student' and (p_student is null or not exists (
       select 1 from public.group_members where group_id = p_group and user_id = p_student)) then
    perform private.fail('הנער.ה לא בקבוצה הזאת');
  end if;
  if p_score is null or p_score < 0 or p_score > c.max_score then perform private.fail('הציון מחוץ לטווח של הקריטריון'); end if;
  insert into public.rubric_scores (criterion_id, group_id, student_id, scorer_id, score, comment, updated_at)
    values (p_criterion, p_group, p_student, auth.uid(), p_score, btrim(coalesce(p_comment, '')), now())
  on conflict (criterion_id, group_id, student_id, scorer_id) do update set
    score = excluded.score, comment = excluded.comment, updated_at = now();
end $$;

-- ---------- הרשאות לפונקציות ----------
-- ברירת המחדל של Postgres נותנת execute ל-public; סוגרים, ופותחים רק למחוברים.ות.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_2=`-- הרשמה למנטור.ית (כל הקודם זוכה), שיבוץ והחלפה ידניים, זמינות וקיבולת, ותמונת הקיבולת בזמן אמת.
--
-- מניעת מרוץ: כל שיבוץ נועל (select ... for update) את הקבוצה, את המשבצת, את שורות הקיבולת של המנטור.ית
-- ואת שורות המאגר השכבתי — תמיד בסדר הזה, כדי שלא ייווצר מבוי סתום. אחרי הנעילה סופרים מחדש: ב-read committed
-- כל שאילתה רואה את מה שכבר נשמר, ולכן מי שחיכה לנעילה רואה את המקום שנתפס ונדחה.
--
-- מאגר שכבתי: לכל כיתה מקומות שמורים (grade_pool עם class_id) ועוד מקומות פתוחים לכולן (class_id ריק).
-- כיתה יכולה לתפוס מקום שכבתי אם יש לה מקום שמור פנוי, או אם נשאר מקום פתוח. אין חלוקה לפי מנטור.ית.

-- ---------- ספירות (private) ----------
create or replace function private.cap_used(cap uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.assignments where capacity_id = cap and active
$$;

create or replace function private.slot_used(s uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.assignments where slot_id = s and active
$$;

-- מקומות שכבתיים שהכיתה תפסה
create or replace function private.grade_used(sem uuid, cls uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.assignments a
  join public.mentor_capacity c on c.id = a.capacity_id
  join public.groups g on g.id = a.group_id
  where a.active and a.semester_id = sem and c.class_id is null and g.class_id = cls
$$;

-- כמה מקומות פתוחים כבר נתפסו: מה שכל כיתה תפסה מעבר למקומות השמורים שלה
create or replace function private.grade_overflow(sem uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(greatest(0, u.n - coalesce(p.seats, 0))), 0)::int
  from (
    select g.class_id, count(*)::int as n from public.assignments a
    join public.mentor_capacity c on c.id = a.capacity_id
    join public.groups g on g.id = a.group_id
    where a.active and a.semester_id = sem and c.class_id is null
    group by g.class_id
  ) u
  left join public.grade_pool p on p.semester_id = sem and p.class_id = u.class_id
$$;

create or replace function private.pool_seats(sem uuid, cls uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select seats from public.grade_pool where semester_id = sem and class_id is not distinct from cls), 0)
$$;

-- כמה מקומות שכבתיים הכיתה עוד יכולה לתפוס לפי המאגר (שמורים פנויים + פתוחים פנויים)
-- כיתה שלא משתמשת במאגר השכבתי (uses_grade_pool = false): 0
create or replace function private.pool_left(sem uuid, cls uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when coalesce((select uses_grade_pool from public.classes where id = cls), true) then
    greatest(0, private.pool_seats(sem, cls) - private.grade_used(sem, cls))
    + greatest(0, private.pool_seats(sem, null) - private.grade_overflow(sem))
  else 0 end
$$;

-- מקומות פנויים אצל מנטור.ית לקבוצה מהכיתה: כיתתיים, ועוד שכבתיים כמה שהמאגר מרשה
create or replace function private.seats_left(sem uuid, mentor uuid, cls uuid) returns int
language sql stable security definer set search_path = '' as $$
  select
    coalesce((select sum(greatest(0, c.pairs - private.cap_used(c.id))) from public.mentor_capacity c
              where c.semester_id = sem and c.mentor_id = mentor and c.class_id = cls), 0)::int
    + least(
        coalesce((select sum(greatest(0, c.pairs - private.cap_used(c.id))) from public.mentor_capacity c
                  where c.semester_id = sem and c.mentor_id = mentor and c.class_id is null), 0)::int,
        private.pool_left(sem, cls))
$$;

-- שורת קיבולת פנויה: קודם מקום כיתתי (שומר את המקומות השכבתיים), אחר כך שכבתי אם המאגר מרשה.
-- מניחה שהשורות כבר נעולות.
create or replace function private.pick_capacity(sem uuid, mentor uuid, cls uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select id, class_id, pairs from public.mentor_capacity
    where semester_id = sem and mentor_id = mentor and (class_id = cls or class_id is null)
    order by (class_id is null), id
  loop
    if private.cap_used(r.id) < r.pairs and (r.class_id is not null or private.pool_left(sem, cls) > 0) then
      return r.id;
    end if;
  end loop;
  return null;
end $$;

-- הנעילות של כל שיבוץ, בסדר קבוע
create or replace function private.lock_for_assignment(sem uuid, g uuid, s uuid, mentor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.groups where id = g for update;
  if s is not null then perform 1 from public.mentor_slots where id = s for update; end if;
  perform 1 from public.mentor_capacity where semester_id = sem and mentor_id = mentor order by id for update;
  perform 1 from public.grade_pool where semester_id = sem order by id for update;
end $$;

revoke all on all functions in schema private from public;

-- ---------- נער.ה: הקבוצה שלי ----------
create or replace function public.my_group_info() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_group uuid := private.my_group();
begin
  if v_group is null then return null; end if;
  return (
    select jsonb_build_object(
      'id', g.id,
      'invite_code', g.invite_code,
      'class_name', c.name,
      'members', (select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'me', p.user_id = auth.uid()) order by gm.joined_at, p.full_name)
                  from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = g.id)
    )
    from public.groups g join public.classes c on c.id = g.class_id where g.id = v_group);
end $$;

-- ---------- הרשמה ----------
-- המנטורים שהקבוצה יכולה להירשם אליהם, עם המשבצות והמקומות הפנויים (גם מלאים, מסומנים כסגורים)
create or replace function public.signup_options() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_group uuid := private.my_group(); v_class uuid; v_dead timestamptz;
begin
  if v_group is null then perform private.fail('קודם מקימים קבוצה'); end if;
  v_class := public.group_class(v_group);
  select signup_deadline into v_dead from public.semesters where id = v_sem;
  return jsonb_build_object(
    'deadline', v_dead,
    'open', v_dead is null or now() <= v_dead,
    'group_size', (select count(*) from public.group_members where group_id = v_group),
    'assignment', (
      select jsonb_build_object('mentor_id', m.id, 'mentor_name', m.full_name, 'source', a.source,
        'slot', case when s.id is null then null else jsonb_build_object('weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'in_block', s.in_block, 'active', s.active) end)
      from public.assignments a join public.mentors m on m.id = a.mentor_id left join public.mentor_slots s on s.id = a.slot_id
      where a.group_id = v_group and a.active),
    'mentors', (
      select coalesce(jsonb_agg(x order by x ->> 'name'), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', m.id,
          'name', m.full_name,
          'seats_left', private.seats_left(v_sem, m.id, v_class),
          'slots', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
                                      'in_block', s.in_block, 'left', greatest(0, s.max_pairs - private.slot_used(s.id))) order by s.weekday, s.starts_at), '[]'::jsonb)
                    from public.mentor_slots s where s.mentor_id = m.id and s.semester_id = v_sem and s.active)
        ) as x
        from public.mentors m
        where m.active and exists (
          select 1 from public.mentor_capacity c
          where c.mentor_id = m.id and c.semester_id = v_sem and c.pairs > 0
            and (c.class_id = v_class or (c.class_id is null and (select uses_grade_pool from public.classes where id = v_class))))
      ) t)
  );
end $$;

create or replace function public.register_mentor(p_slot uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_sem uuid := public.active_semester();
  v_group uuid := private.my_group();
  v_dead timestamptz; s record; v_cap uuid; v_id uuid;
begin
  if v_group is null then perform private.fail('קודם מקימים קבוצה'); end if;
  select signup_deadline into v_dead from public.semesters where id = v_sem;
  if v_dead is not null and now() > v_dead then perform private.fail('ההרשמה נסגרה. את השיבוץ עושה עכשיו המחנך.ת'); end if;
  select * into s from public.mentor_slots where id = p_slot and semester_id = v_sem;
  if not found then perform private.fail('המשבצת לא נמצאה'); end if;

  perform private.lock_for_assignment(v_sem, v_group, p_slot, s.mentor_id);
  select * into s from public.mentor_slots where id = p_slot;   -- קוראים שוב אחרי הנעילה

  if (select count(*) from public.group_members where group_id = v_group) < 2 then
    perform private.fail('נרשמים כזוג או כשלישייה. צרפו קודם את בן.ת הזוג לקבוצה');
  end if;
  if exists (select 1 from public.assignments where group_id = v_group and active) then
    perform private.fail('כבר נרשמתם למנטור.ית. להחלפה פונים למחנך.ת');
  end if;
  if not s.active or not exists (select 1 from public.mentors where id = s.mentor_id and active) then
    perform private.fail('המשבצת הזאת כבר לא זמינה. בחרו משבצת אחרת');
  end if;
  if private.slot_used(s.id) >= s.max_pairs then perform private.fail('המשבצת התמלאה. בחרו משבצת אחרת'); end if;
  v_cap := private.pick_capacity(v_sem, s.mentor_id, public.group_class(v_group));
  if v_cap is null then perform private.fail('המקומות אצל המנטור.ית שבחרתם נתפסו. בחרו מנטור.ית אחר.ת'); end if;

  insert into public.assignments (semester_id, group_id, mentor_id, capacity_id, slot_id, source, created_by)
    values (v_sem, v_group, s.mentor_id, v_cap, s.id, 'signup', auth.uid()) returning id into v_id;
  perform private.touch_group(v_group);
  return jsonb_build_object('assignment_id', v_id, 'mentor_id', s.mentor_id);
end $$;

-- ---------- שיבוץ והחלפה (מחנך.ת או מנהלת) ----------
-- אם לקבוצה כבר יש מנטור.ית זו החלפה: חובה סיבה, והשיבוץ הקודם נסגר ונשמר בהיסטוריה.
-- p_force (מנהלת בלבד): לשבץ גם מעבר לקיבולת או למשבצת מלאה.
create or replace function public.assign_mentor(p_group uuid, p_mentor uuid, p_slot uuid default null, p_reason text default '', p_force boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_sem uuid; v_class uuid; cur record; s record; v_cap uuid; v_id uuid; v_reason text := btrim(coalesce(p_reason, ''));
begin
  select semester_id, class_id into v_sem, v_class from public.groups where id = p_group;
  if not found then perform private.fail('הקבוצה לא נמצאה'); end if;
  if not public.can_manage_class(v_class) then perform private.deny('אין הרשאה לשבץ בכיתה הזאת'); end if;
  if coalesce(p_force, false) and not public.is_admin() then perform private.deny('רק המנהלת יכולה לשבץ מעבר לקיבולת'); end if;
  if not exists (select 1 from public.mentors where id = p_mentor and active) then perform private.fail('המנטור.ית לא נמצא.ה'); end if;
  if p_slot is not null and not exists (select 1 from public.mentor_slots where id = p_slot and mentor_id = p_mentor and semester_id = v_sem) then
    perform private.fail('המשבצת לא שייכת למנטור.ית הזה.ו');
  end if;

  perform private.lock_for_assignment(v_sem, p_group, p_slot, p_mentor);

  select * into cur from public.assignments where group_id = p_group and active;
  if found then
    if cur.mentor_id = p_mentor and cur.slot_id is not distinct from p_slot then perform private.fail('הקבוצה כבר משובצת כך'); end if;
    if v_reason = '' then perform private.fail('בהחלפת מנטור.ית צריך לכתוב סיבה'); end if;
    update public.assignments set active = false, ended_at = now(), ended_by = auth.uid(), end_reason = v_reason where id = cur.id;
  end if;

  if p_slot is not null and not coalesce(p_force, false) then
    select * into s from public.mentor_slots where id = p_slot;
    if not s.active then perform private.fail('המשבצת בוטלה על ידי המנטור.ית'); end if;
    if private.slot_used(p_slot) >= s.max_pairs then perform private.fail('המשבצת מלאה'); end if;
  end if;

  v_cap := private.pick_capacity(v_sem, p_mentor, v_class);
  if v_cap is null then
    if not coalesce(p_force, false) then perform private.fail('אין מקום פנוי אצל המנטור.ית לכיתה הזאת'); end if;
    select id into v_cap from public.mentor_capacity
      where semester_id = v_sem and mentor_id = p_mentor and (class_id = v_class or class_id is null)
      order by (class_id is null), id limit 1;
    if v_cap is null then perform private.fail('למנטור.ית אין היקף שמתאים לכיתה הזאת'); end if;
  end if;

  insert into public.assignments (semester_id, group_id, mentor_id, capacity_id, slot_id, source, created_by)
    values (v_sem, p_group, p_mentor, v_cap, p_slot, 'manual', auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.end_assignment(p_group uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.can_manage_class(public.group_class(p_group)) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  if v_reason = '' then perform private.fail('צריך לכתוב סיבה'); end if;
  update public.assignments set active = false, ended_at = now(), ended_by = auth.uid(), end_reason = v_reason
    where group_id = p_group and active;
  if not found then perform private.fail('לקבוצה אין מנטור.ית'); end if;
end $$;

-- ---------- זמינות וקיבולת ----------
-- מנטור.ית מגדיר.ה משבצת שבועית (או מעדכן.ת). המנהלת יכולה גם בשם מנטור.ית (p_mentor).
create or replace function public.save_slot(p_weekday int, p_starts_at time, p_ends_at time, p_in_block boolean default true,
                                            p_max_pairs int default null, p_id uuid default null, p_mentor uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_mentor uuid; v_id uuid; v_max int;
begin
  v_mentor := case when p_mentor is not null and public.is_admin() then p_mentor else public.my_mentor_id() end;
  if v_mentor is null then perform private.deny('רק מנטור.ית מגדיר.ה זמינות'); end if;
  if p_weekday is null or p_weekday not between 0 and 6 then perform private.fail('יום לא תקין'); end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then perform private.fail('שעת הסיום צריכה להיות אחרי שעת ההתחלה'); end if;
  v_max := coalesce(p_max_pairs, (select slot_default_pairs from public.semesters where id = v_sem), 2);
  if v_max not between 1 and 10 then perform private.fail('בין 1 ל-10 זוגות במשבצת'); end if;
  if p_id is null then
    insert into public.mentor_slots (semester_id, mentor_id, weekday, starts_at, ends_at, in_block, max_pairs)
      values (v_sem, v_mentor, p_weekday, p_starts_at, p_ends_at, coalesce(p_in_block, true), v_max) returning id into v_id;
  else
    update public.mentor_slots set weekday = p_weekday, starts_at = p_starts_at, ends_at = p_ends_at,
      in_block = coalesce(p_in_block, true), max_pairs = v_max, active = true
      where id = p_id and mentor_id = v_mentor returning id into v_id;
    if v_id is null then perform private.deny('המשבצת לא שלך'); end if;
  end if;
  return v_id;
end $$;

-- ביטול משבצת: השיבוצים שעליה נשארים ומסומנים למחנך.ת (לא נעלמים). מחזיר כמה קבוצות הושפעו.
create or replace function public.cancel_slot(p_id uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.mentor_slots where id = p_id;
  if not found or not (s.mentor_id = public.my_mentor_id() or public.is_admin()) then perform private.deny('המשבצת לא שלך'); end if;
  update public.mentor_slots set active = false where id = p_id;
  return private.slot_used(p_id);
end $$;

-- כמה זוגות המנטור.ית לוקח.ת בכל מאגר. אפשר להוריד מתחת למה שכבר שובץ: השיבוצים נשארים, ההרשמה נסגרת, והמחנך.ת רואה חריגה.
create or replace function public.set_capacity(p_capacity uuid, p_pairs int) returns void
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select * into c from public.mentor_capacity where id = p_capacity;
  if not found or not (c.mentor_id = public.my_mentor_id() or public.is_admin()) then perform private.deny('אין הרשאה לשנות את הקיבולת הזאת'); end if;
  if p_pairs is null or p_pairs not between 0 and 30 then perform private.fail('בין 0 ל-30 זוגות'); end if;
  perform 1 from public.mentor_capacity where semester_id = c.semester_id and mentor_id = c.mentor_id order by id for update;
  update public.mentor_capacity set pairs = p_pairs where id = p_capacity;
end $$;

-- חלוקת המאגר השכבתי. מחנך.ת: רק המקומות השמורים לכיתה שלו.ה. מנהלת: הכול, כולל הפתוחים (p_class ריק).
create or replace function public.set_grade_pool(p_class uuid, p_seats int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_total int; v_cap int;
begin
  if p_class is null and not public.is_admin() then perform private.deny('רק המנהלת משנה את המקומות הפתוחים'); end if;
  if p_class is not null and not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  if p_seats is null or p_seats not between 0 and 200 then perform private.fail('מספר מקומות לא תקין'); end if;
  perform 1 from public.grade_pool where semester_id = v_sem order by id for update;
  insert into public.grade_pool (semester_id, class_id, seats, updated_by, updated_at) values (v_sem, p_class, p_seats, auth.uid(), now())
    on conflict (semester_id, class_id) do update set seats = excluded.seats, updated_by = excluded.updated_by, updated_at = now();
  select coalesce(sum(seats), 0) into v_total from public.grade_pool where semester_id = v_sem;
  select coalesce(sum(pairs), 0) into v_cap from public.mentor_capacity where semester_id = v_sem and class_id is null;
  if v_total > v_cap then
    perform private.fail(format('סך המקומות במאגר (%s) גדול מהקיבולת של המנטורים השכבתיים (%s)', v_total, v_cap));
  end if;
  if private.grade_overflow(v_sem) > private.pool_seats(v_sem, null) then
    perform private.fail('כבר שובצו יותר זוגות מהכיתה הזאת מהמספר החדש. אפשר להוריד רק עד מה שכבר תפוס');
  end if;
end $$;

-- ---------- תמונת הקיבולת (צוות) ----------
-- לכל כיתה: קבוצות מול קיבולת (כיתתית + מה שהמאגר מרשה), כמה פנוי בכל מאגר, ואזהרה אם הקיבולת קטנה ממספר הקבוצות.
-- לכל מנטור.ית: שורות קיבולת ומשבצות עם תפוסה, כולל משבצות שבוטלו ועדיין יש עליהן קבוצות.
create or replace function public.capacity_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.is_staff() then perform private.deny('רק לצוות'); end if;
  return jsonb_build_object(
    'semester_id', v_sem,
    'signup_deadline', (select signup_deadline from public.semesters where id = v_sem),
    'pool', jsonb_build_object(
      'grade_capacity', (select coalesce(sum(pairs), 0) from public.mentor_capacity where semester_id = v_sem and class_id is null),
      'grade_used', (select count(*) from public.assignments a join public.mentor_capacity c on c.id = a.capacity_id where a.active and a.semester_id = v_sem and c.class_id is null),
      'open_seats', private.pool_seats(v_sem, null),
      'open_used', private.grade_overflow(v_sem)
    ),
    'classes', (
      select coalesce(jsonb_agg(x order by x ->> 'name'), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', c.id,
          'name', c.name,
          'track', c.track,
          'uses_grade_pool', c.uses_grade_pool,
          'groups', (select count(*) from public.groups g where g.class_id = c.id and g.semester_id = v_sem),
          'assigned', (select count(*) from public.assignments a join public.groups g on g.id = a.group_id where a.active and g.class_id = c.id and a.semester_id = v_sem),
          'class_capacity', (select coalesce(sum(pairs), 0) from public.mentor_capacity where semester_id = v_sem and class_id = c.id),
          'class_used', (select count(*) from public.assignments a join public.mentor_capacity mc on mc.id = a.capacity_id where a.active and a.semester_id = v_sem and mc.class_id = c.id),
          'reserved', private.pool_seats(v_sem, c.id),
          'grade_used', private.grade_used(v_sem, c.id),
          'pool_left', private.pool_left(v_sem, c.id)
        ) as x
        from public.classes c
      ) t),
    'mentors', (
      select coalesce(jsonb_agg(x order by x ->> 'name'), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', m.id,
          'name', m.full_name,
          'active', m.active,
          'has_email', m.staff_email is not null,
          'caps', (select coalesce(jsonb_agg(jsonb_build_object('id', mc.id, 'class_id', mc.class_id, 'class_name', cl.name, 'pairs', mc.pairs, 'used', private.cap_used(mc.id)) order by cl.name nulls last), '[]'::jsonb)
                   from public.mentor_capacity mc left join public.classes cl on cl.id = mc.class_id where mc.mentor_id = m.id and mc.semester_id = v_sem),
          'slots', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'in_block', s.in_block,
                                     'max_pairs', s.max_pairs, 'used', private.slot_used(s.id), 'active', s.active) order by s.weekday, s.starts_at), '[]'::jsonb)
                    from public.mentor_slots s where s.mentor_id = m.id and s.semester_id = v_sem)
        ) as x
        from public.mentors m
      ) t)
  );
end $$;

-- ---------- דף הבית של הנער.ה ----------
-- הקבוצה, המנטור.ית, מצב ההרשמה, התזכורות ומצב שאלת החקר (בלי מה שגלוי רק לצוות)
create or replace function public.student_home() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_group uuid := private.my_group(); v_sem uuid := public.active_semester(); v_dead timestamptz; v_ver record;
begin
  select signup_deadline into v_dead from public.semesters where id = v_sem;
  if v_group is null then
    return jsonb_build_object('group', null, 'signup_open', v_dead is null or now() <= v_dead, 'signup_deadline', v_dead);
  end if;
  select id, version, main_question into v_ver from public.question_versions where group_id = v_group order by version desc limit 1;
  return jsonb_build_object(
    'group', public.my_group_info(),
    'signup_open', v_dead is null or now() <= v_dead,
    'signup_deadline', v_dead,
    'assignment', (
      select jsonb_build_object('mentor_name', m.full_name,
        'slot', case when s.id is null then null else jsonb_build_object('weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'in_block', s.in_block, 'active', s.active) end)
      from public.assignments a join public.mentors m on m.id = a.mentor_id left join public.mentor_slots s on s.id = a.slot_id
      where a.group_id = v_group and a.active),
    -- "הועבר למנהלת" הוא עניין פנימי של הצוות: לנערים.ות זה עדיין "ממתינה", בלי ההערה
    'question', case when v_ver.id is null then null else jsonb_build_object(
      'version', v_ver.version, 'text', v_ver.main_question,
      'state', case when private.question_state(v_ver.id) = 'escalated' then 'submitted' else private.question_state(v_ver.id) end,
      'note', (select note from public.question_reviews where version_id = v_ver.id and action = 'returned' order by seq desc limit 1)) end,
    'reminders', (
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'message', r.message, 'created_at', r.created_at, 'seen', r.seen_at is not null, 'personal', r.user_id is not null)
                     order by (r.seen_at is not null), r.created_at desc), '[]'::jsonb)
      from (select * from public.reminders where group_id = v_group and (user_id is null or user_id = auth.uid()) order by created_at desc limit 10) r)
  );
end $$;

-- ---------- הרשאות לפונקציות החדשות ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_3=`-- דשבורד מנטור.ית: תקציר משוב ה-AI בכל הגשה, "הזוגות שלי", עמוד קבוצה (משותף לכל הצוות), זמינות.
-- לולאת המשוב: קודם AI ואז מנטור.ית. הקבוצה מצרפת להגשה תקציר של מה שה-AI אמר, והמנטור.ית רואה אותו בכרטיס.

alter table public.submissions add column ai_summary text not null default '' check (char_length(ai_summary) <= 1500);

-- נער.ה מסמן.ת "בעבודה" או "הוגש", ובהגשה אפשר לצרף את תקציר משוב ה-AI
drop function public.set_my_stage_status(uuid, text);
create or replace function public.set_my_stage_status(p_stage uuid, p_status text, p_ai_summary text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group(); st record; v_now text;
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  select * into st from public.stages where id = p_stage and semester_id = public.active_semester();
  if not found or st.kind <> 'stage' then perform private.fail('השלב לא נמצא'); end if;
  if st.slug = 'question' then perform private.fail('את שאלת החקר שולחים בעמוד השאלה'); end if;
  if p_status is null or p_status not in ('in_progress', 'submitted') then perform private.fail('סטטוס לא תקין'); end if;
  if p_ai_summary is not null and char_length(p_ai_summary) > 1500 then perform private.fail('תקציר המשוב עד 1500 תווים'); end if;
  select status into v_now from public.submissions where group_id = v_group and stage_id = p_stage;
  if v_now = 'approved' then perform private.fail('השלב כבר אושר'); end if;
  perform private.put_submission(v_group, p_stage, p_status, null, null);
  if p_ai_summary is not null then
    update public.submissions set ai_summary = btrim(p_ai_summary) where group_id = v_group and stage_id = p_stage;
  end if;
  perform private.touch_group(v_group);
end $$;

-- השלב הנוכחי של קבוצה: השלב הראשון (לפי הסדר) שעוד לא אושר
create or replace function private.current_stage(g uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.stages s join public.groups gr on gr.semester_id = s.semester_id
  left join public.submissions su on su.stage_id = s.id and su.group_id = gr.id
  where gr.id = g and s.kind = 'stage' and coalesce(su.status, 'not_started') <> 'approved'
  order by s.position limit 1
$$;

-- שאלת החקר העדכנית של קבוצה: טקסט, מצב, גרסה
create or replace function private.question_summary(g uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object('version', v.version, 'text', v.main_question, 'subs', v.sub_questions,
                              'state', private.question_state(v.id), 'version_id', v.id, 'submitted_at', v.submitted_at)
    from public.question_versions v where v.group_id = g order by v.version desc limit 1),
    jsonb_build_object('state', 'none'))
$$;

create or replace function private.members_json(g uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name) order by gm.joined_at, p.full_name), '[]'::jsonb)
  from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = g
$$;

-- תאריך יעד של שלב לכיתה (דריסה לכיתה גוברת)
create or replace function private.due_on(st uuid, cls uuid) returns date
language sql stable security definer set search_path = '' as $$
  select coalesce((select due_on from public.stage_due_dates where stage_id = st and class_id = cls), (select due_on from public.stages where id = st))
$$;

revoke all on all functions in schema private from public;

-- ---------- הזוגות שלי ----------
create or replace function public.mentor_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_mentor uuid := public.my_mentor_id(); v_sem uuid := public.active_semester();
begin
  if v_mentor is null then perform private.deny('רק למנטורים.ות'); end if;
  return jsonb_build_object(
    'mentor', (select jsonb_build_object('id', m.id, 'name', m.full_name) from public.mentors m where m.id = v_mentor),
    'semester', (select jsonb_build_object('meeting_gap_days', meeting_gap_days, 'stuck_days', stuck_days) from public.semesters where id = v_sem),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'position', position, 'title', title, 'slug', slug, 'needs_approval', needs_approval) order by position), '[]'::jsonb)
               from public.stages where semester_id = v_sem and kind = 'stage'),
    'groups', (
      select coalesce(jsonb_agg(x order by x ->> 'class_name', x ->> 'first_name'), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', g.id,
          'class_name', c.name,
          'first_name', (private.members_json(g.id) -> 0 ->> 'name'),
          'members', private.members_json(g.id),
          'slot', (select jsonb_build_object('weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'active', s.active) from public.mentor_slots s where s.id = a.slot_id),
          'question', private.question_summary(g.id),
          'current_stage', private.current_stage(g.id),
          'approved_count', (select count(*) from public.submissions su join public.stages s on s.id = su.stage_id where su.group_id = g.id and su.status = 'approved' and s.kind = 'stage'),
          'waiting', (select coalesce(jsonb_agg(jsonb_build_object('stage_id', su.stage_id, 'submitted_at', su.submitted_at) order by su.submitted_at), '[]'::jsonb)
                      from public.submissions su join public.stages s on s.id = su.stage_id
                      where su.group_id = g.id and su.status = 'submitted' and not s.needs_approval),   -- מה שהמחנך.ת מאשר.ת — לא אצל המנטור.ית
          'last_submission', (select jsonb_build_object('stage_id', su.stage_id, 'status', su.status, 'at', su.submitted_at)
                              from public.submissions su where su.group_id = g.id and su.submitted_at is not null order by su.submitted_at desc limit 1),
          'ai_summary', (select jsonb_build_object('stage_id', su.stage_id, 'text', su.ai_summary, 'at', su.updated_at)
                         from public.submissions su where su.group_id = g.id and su.ai_summary <> '' order by su.updated_at desc limit 1),
          'last_meeting', (select jsonb_build_object('met_on', mt.met_on, 'status', mt.status, 'next_meeting_on', mt.next_meeting_on)
                           from public.meetings mt where mt.group_id = g.id order by mt.met_on desc, mt.created_at desc limit 1),
          'help', exists (select 1 from public.flags f where f.group_id = g.id and f.kind = 'help' and f.resolved_at is null),
          'absences', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'absent_on', a.absent_on, 'source', a.source) order by a.absent_on desc), '[]'::jsonb)
                       from public.absences a where a.group_id = g.id and a.absent_on >= current_date - 14),
          'last_activity_at', g.last_activity_at,
          'assigned_at', a.created_at
        ) as x
        from public.assignments a join public.groups g on g.id = a.group_id join public.classes c on c.id = g.class_id
        where a.mentor_id = v_mentor and a.active and a.semester_id = v_sem
      ) t)
  );
end $$;

-- ---------- עמוד קבוצה (מנטור.ית של הקבוצה, מחנך.ת של הכיתה, מנהלת) ----------
create or replace function public.group_detail(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g record; v_manager boolean;
begin
  select gr.*, c.name as class_name into g from public.groups gr join public.classes c on c.id = gr.class_id where gr.id = p_group;
  if not found or not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  v_manager := public.can_manage_class(g.class_id);
  return jsonb_build_object(
    'id', g.id,
    'class_id', g.class_id,
    'class_name', g.class_name,
    'last_activity_at', g.last_activity_at,
    'can_manage', v_manager,
    'is_mentor', public.is_group_mentor(p_group),
    'members', private.members_json(p_group),
    'assignment', (
      select jsonb_build_object('mentor_id', m.id, 'mentor_name', m.full_name, 'source', a.source, 'created_at', a.created_at,
        'slot', (select jsonb_build_object('id', s.id, 'weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'active', s.active) from public.mentor_slots s where s.id = a.slot_id))
      from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = p_group and a.active),
    'assignment_history', case when v_manager then (
      select coalesce(jsonb_agg(jsonb_build_object('mentor_name', m.full_name, 'active', a.active, 'source', a.source, 'created_at', a.created_at,
                                                  'ended_at', a.ended_at, 'end_reason', a.end_reason) order by a.created_at), '[]'::jsonb)
      from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = p_group) else null end,
    'question', private.question_summary(p_group),
    'question_history', (
      select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'version', v.version, 'text', v.main_question, 'subs', v.sub_questions, 'submitted_at', v.submitted_at,
        'reviews', (select coalesce(jsonb_agg(jsonb_build_object('action', r.action, 'note', r.note, 'checklist', r.checklist, 'at', r.reviewed_at,
                                                                 'by', coalesce((select full_name from public.staff where user_id = r.reviewed_by), '')) order by r.seq), '[]'::jsonb)
                    from public.question_reviews r where r.version_id = v.id)) order by v.version desc), '[]'::jsonb)
      from public.question_versions v where v.group_id = p_group),
    'stages', (
      select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'position', s.position, 'title', s.title, 'slug', s.slug, 'kind', s.kind,
        'needs_approval', s.needs_approval, 'due_on', private.due_on(s.id, g.class_id),
        'status', coalesce(su.status, 'not_started'), 'note', coalesce(su.note, ''), 'ai_summary', coalesce(su.ai_summary, ''),
        'submitted_at', su.submitted_at, 'decided_at', su.decided_at, 'updated_at', su.updated_at) order by s.position), '[]'::jsonb)
      from public.stages s left join public.submissions su on su.stage_id = s.id and su.group_id = p_group
      where s.semester_id = g.semester_id and s.kind = 'stage'),
    'meetings', (
      select coalesce(jsonb_agg(jsonb_build_object('id', mt.id, 'met_on', mt.met_on, 'discussed', mt.discussed, 'next_steps', mt.next_steps,
        'status', mt.status, 'next_meeting_on', mt.next_meeting_on, 'mentor_name', m.full_name) order by mt.met_on desc, mt.created_at desc), '[]'::jsonb)
      from public.meetings mt join public.mentors m on m.id = mt.mentor_id where mt.group_id = p_group),
    'flags', (
      select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'kind', f.kind, 'message', f.message, 'created_at', f.created_at, 'resolved_at', f.resolved_at,
        'by', coalesce((select full_name from public.staff where user_id = f.raised_by), '')) order by f.created_at desc), '[]'::jsonb)
      from public.flags f where f.group_id = p_group),
    'absences', (
      select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'user_id', a.user_id, 'name', p.full_name, 'absent_on', a.absent_on, 'source', a.source, 'note', a.note,
        'by', coalesce((select full_name from public.staff where user_id = a.recorded_by), '')) order by a.absent_on desc, p.full_name), '[]'::jsonb)
      from public.absences a join public.profiles p on p.user_id = a.user_id where a.group_id = p_group),
    'interviews', (
      select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'expert_name', i.expert_name, 'expert_role', i.expert_role, 'planned_at', i.planned_at,
        'place', i.place, 'parent_approval', i.parent_approval, 'status', i.status, 'decision_note', i.decision_note) order by i.created_at desc), '[]'::jsonb)
      from public.interview_requests i where i.group_id = p_group),
    'reminders', (
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'message', r.message, 'created_at', r.created_at, 'seen_at', r.seen_at,
        'to', (select full_name from public.profiles where user_id = r.user_id)) order by r.created_at desc), '[]'::jsonb)
      from public.reminders r where r.group_id = p_group),
    'rubric', jsonb_build_object(
      'criteria', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'position', c.position, 'title', c.title, 'description', c.description,
                     'applies_to', c.applies_to, 'max_score', c.max_score, 'weight', c.weight, 'levels', c.levels) order by c.position), '[]'::jsonb)
                   from public.rubric_criteria c where c.semester_id = g.semester_id),
      'scores', (select coalesce(jsonb_agg(jsonb_build_object('criterion_id', rs.criterion_id, 'student_id', rs.student_id, 'score', rs.score, 'comment', rs.comment,
                   'mine', rs.scorer_id = auth.uid(), 'by', coalesce((select full_name from public.staff where user_id = rs.scorer_id), ''), 'updated_at', rs.updated_at)), '[]'::jsonb)
                 from public.rubric_scores rs where rs.group_id = p_group))
  );
end $$;

-- ---------- הזמינות שלי ----------
create or replace function public.my_availability() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_mentor uuid := public.my_mentor_id(); v_sem uuid := public.active_semester();
begin
  if v_mentor is null then perform private.deny('רק למנטורים.ות'); end if;
  return jsonb_build_object(
    'default_pairs', (select slot_default_pairs from public.semesters where id = v_sem),
    'caps', (select coalesce(jsonb_agg(jsonb_build_object('id', mc.id, 'class_name', cl.name, 'pairs', mc.pairs, 'used', private.cap_used(mc.id)) order by cl.name nulls last), '[]'::jsonb)
             from public.mentor_capacity mc left join public.classes cl on cl.id = mc.class_id where mc.mentor_id = v_mentor and mc.semester_id = v_sem),
    'slots', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'in_block', s.in_block,
                'max_pairs', s.max_pairs, 'active', s.active, 'used', private.slot_used(s.id),
                'groups', (select coalesce(jsonb_agg(private.members_json(a.group_id)), '[]'::jsonb) from public.assignments a where a.slot_id = s.id and a.active))
              order by s.active desc, s.weekday, s.starts_at), '[]'::jsonb)
              from public.mentor_slots s where s.mentor_id = v_mentor and s.semester_id = v_sem)
  );
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_4=`-- דשבורד מחנך.ת ומסכי מנהלת: תמונת כיתה, התראות "טיפלתי", תאריכי יעד לכיתה, לוח זמנים, הגדרות סמסטר, צוות ומנטורים.

-- "טיפלתי": התראה שקטה עד שמשהו משתנה. fingerprint מתאר את המצב (למשל תאריך הפעילות האחרונה);
-- כשהמצב משתנה, ה-fingerprint משתנה וההתראה חוזרת.
create table public.alert_dismissals (
  user_id uuid not null references auth.users (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  fingerprint text not null check (char_length(fingerprint) <= 200),
  dismissed_at timestamptz not null default now(),
  primary key (user_id, group_id, kind, fingerprint)
);
alter table public.alert_dismissals enable row level security;
create policy alert_dismissals_select on public.alert_dismissals for select to authenticated using (user_id = auth.uid());
revoke all on public.alert_dismissals from anon, authenticated;
grant select on public.alert_dismissals to authenticated;
grant select, insert, update, delete on public.alert_dismissals to service_role;

-- ---------- תמונת כיתה ----------
create or replace function public.class_overview(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); c record;
begin
  select * into c from public.classes where id = p_class;
  if not found or not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return jsonb_build_object(
    'class', jsonb_build_object('id', c.id, 'name', c.name, 'track', c.track, 'uses_grade_pool', c.uses_grade_pool, 'code', (select code from public.class_codes where class_id = c.id)),
    'semester', (select jsonb_build_object('id', id, 'name', name, 'topic', topic, 'stuck_days', stuck_days, 'meeting_gap_days', meeting_gap_days,
                   'signup_deadline', signup_deadline, 'starts_on', starts_on, 'ends_on', ends_on) from public.semesters where id = v_sem),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'position', s.position, 'kind', s.kind, 'slug', s.slug, 'title', s.title,
                 'needs_approval', s.needs_approval, 'due_on', private.due_on(s.id, c.id), 'class_due', sd.due_on is not null) order by s.kind desc, s.position), '[]'::jsonb)
               from public.stages s left join public.stage_due_dates sd on sd.stage_id = s.id and sd.class_id = c.id where s.semester_id = v_sem),
    'groups', (
      select coalesce(jsonb_agg(x order by x -> 'members' -> 0 ->> 'name'), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', g.id,
          'members', private.members_json(g.id),
          'created_at', g.created_at,
          'last_activity_at', g.last_activity_at,
          'mentor', (select jsonb_build_object('id', m.id, 'name', m.full_name, 'assigned_at', a.created_at, 'source', a.source,
                       'slot', (select jsonb_build_object('id', s.id, 'weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'active', s.active) from public.mentor_slots s where s.id = a.slot_id))
                     from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = g.id and a.active),
          'question', private.question_summary(g.id),
          'submissions', (select coalesce(jsonb_object_agg(su.stage_id, jsonb_build_object('status', su.status, 'submitted_at', su.submitted_at, 'updated_at', su.updated_at, 'decided_at', su.decided_at)), '{}'::jsonb)
                          from public.submissions su where su.group_id = g.id),
          'last_meeting', (select jsonb_build_object('met_on', mt.met_on, 'status', mt.status) from public.meetings mt where mt.group_id = g.id order by mt.met_on desc, mt.created_at desc limit 1),
          'open_help', (select count(*) from public.flags f where f.group_id = g.id and f.kind = 'help' and f.resolved_at is null),
          'open_notes', (select count(*) from public.flags f where f.group_id = g.id and f.kind = 'note' and f.resolved_at is null),
          -- מי לא נמצא.ת: שבועיים אחרונים
          'absences', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'absent_on', a.absent_on, 'source', a.source, 'note', a.note) order by a.absent_on desc), '[]'::jsonb)
                       from public.absences a where a.group_id = g.id and a.absent_on >= current_date - 14),
          'interviews', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'expert_name', i.expert_name, 'expert_role', i.expert_role, 'contact', i.contact,
                           'planned_at', i.planned_at, 'place', i.place, 'parent_approval', i.parent_approval, 'status', i.status, 'decision_note', i.decision_note,
                           'created_at', i.created_at) order by i.created_at desc), '[]'::jsonb)
                         from public.interview_requests i where i.group_id = g.id)
        ) as x
        from public.groups g where g.class_id = c.id and g.semester_id = v_sem
      ) t),
    'loners', (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name) order by p.full_name), '[]'::jsonb)
               from public.profiles p where p.class_id = c.id
                 and not exists (select 1 from public.staff where user_id = p.user_id)
                 and not exists (select 1 from public.group_members gm where gm.user_id = p.user_id and gm.semester_id = v_sem)),
    'exam_results', (select coalesce(jsonb_agg(jsonb_build_object('stage_id', e.stage_id, 'user_id', e.user_id, 'taken', e.taken, 'score', e.score)), '[]'::jsonb)
                     from public.exam_results e join public.profiles p on p.user_id = e.user_id where p.class_id = c.id),
    'dismissals', (select coalesce(jsonb_agg(jsonb_build_object('group_id', d.group_id, 'kind', d.kind, 'fingerprint', d.fingerprint)), '[]'::jsonb)
                   from public.alert_dismissals d join public.groups g on g.id = d.group_id where d.user_id = auth.uid() and g.class_id = c.id)
  );
end $$;

create or replace function public.dismiss_alert(p_group uuid, p_kind text, p_fingerprint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  insert into public.alert_dismissals (user_id, group_id, kind, fingerprint) values (auth.uid(), p_group, p_kind, coalesce(p_fingerprint, ''))
    on conflict do nothing;
end $$;

-- שאלות שהועברו למנהלת, מכל הכיתות
create or replace function public.escalated_questions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק למנהלת'); end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('group_id', g.id, 'class_id', c.id, 'class_name', c.name, 'members', private.members_json(g.id),
             'question', private.question_summary(g.id),
             'note', (select r.note from public.question_reviews r where r.version_id = (private.question_summary(g.id) ->> 'version_id')::uuid order by r.seq desc limit 1),
             'by', (select s.full_name from public.question_reviews r join public.staff s on s.user_id = r.reviewed_by
                    where r.version_id = (private.question_summary(g.id) ->> 'version_id')::uuid order by r.seq desc limit 1))
           order by c.name), '[]'::jsonb)
    from public.groups g join public.classes c on c.id = g.class_id
    where g.semester_id = public.active_semester() and private.question_summary(g.id) ->> 'state' = 'escalated');
end $$;

-- ---------- תאריכי יעד לכיתה (מחנך.ת) ----------
create or replace function public.set_class_due(p_stage uuid, p_class uuid, p_due_on date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  if not exists (select 1 from public.stages where id = p_stage and semester_id = public.active_semester()) then perform private.fail('השלב לא נמצא'); end if;
  if p_due_on is null then
    delete from public.stage_due_dates where stage_id = p_stage and class_id = p_class;
  else
    insert into public.stage_due_dates (stage_id, class_id, due_on) values (p_stage, p_class, p_due_on)
      on conflict (stage_id, class_id) do update set due_on = excluded.due_on;
  end if;
end $$;

-- ---------- לוח זמנים ----------
create or replace function public.class_schedule(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return jsonb_build_object(
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'weekday', b.weekday, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'label', b.label) order by b.weekday, b.starts_at), '[]'::jsonb)
               from public.class_blocks b where b.class_id = p_class and b.semester_id = v_sem),
    -- שעות המנטורים שמלווים (או יכולים ללוות) את הכיתה
    'mentor_slots', (select coalesce(jsonb_agg(jsonb_build_object('mentor_name', m.full_name, 'weekday', s.weekday, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
                       'in_block', s.in_block, 'active', s.active, 'max_pairs', s.max_pairs, 'used', private.slot_used(s.id),
                       'class_groups', (select count(*) from public.assignments a join public.groups g on g.id = a.group_id where a.slot_id = s.id and a.active and g.class_id = p_class))
                     order by s.weekday, s.starts_at, m.full_name), '[]'::jsonb)
                     from public.mentor_slots s join public.mentors m on m.id = s.mentor_id
                     where s.semester_id = v_sem and m.active and exists (
                       select 1 from public.mentor_capacity mc where mc.mentor_id = m.id and mc.semester_id = v_sem and mc.pairs > 0
                         and (mc.class_id = p_class or (mc.class_id is null and (select uses_grade_pool from public.classes where id = p_class)))))
  );
end $$;

create or replace function public.save_class_block(p_class uuid, p_weekday int, p_starts_at time, p_ends_at time, p_label text default '', p_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  if p_weekday is null or p_weekday not between 0 and 6 then perform private.fail('יום לא תקין'); end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then perform private.fail('שעת הסיום צריכה להיות אחרי שעת ההתחלה'); end if;
  if p_id is null then
    insert into public.class_blocks (semester_id, class_id, weekday, starts_at, ends_at, label)
      values (public.active_semester(), p_class, p_weekday, p_starts_at, p_ends_at, left(btrim(coalesce(p_label, '')), 60)) returning id into v_id;
  else
    update public.class_blocks set weekday = p_weekday, starts_at = p_starts_at, ends_at = p_ends_at, label = left(btrim(coalesce(p_label, '')), 60)
      where id = p_id and class_id = p_class returning id into v_id;
    if v_id is null then perform private.fail('הבלוק לא נמצא'); end if;
  end if;
  return v_id;
end $$;

create or replace function public.delete_class_block(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_class uuid;
begin
  select class_id into v_class from public.class_blocks where id = p_id;
  if v_class is null or not public.can_manage_class(v_class) then perform private.deny('אין הרשאה'); end if;
  delete from public.class_blocks where id = p_id;
end $$;

-- ---------- מנהלת: כל הכיתות ----------
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק למנהלת'); end if;
  return jsonb_build_object(
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'track', c.track,
                  'homerooms', (select coalesce(jsonb_agg(s.full_name order by s.full_name), '[]'::jsonb) from public.class_homerooms ch join public.staff s on s.email = ch.staff_email where ch.class_id = c.id))
                order by c.name), '[]'::jsonb) from public.classes c),
    'escalated', public.escalated_questions()
  );
end $$;

-- ---------- מנהלת: הגדרות ----------
create or replace function public.admin_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.is_admin() then perform private.deny('רק למנהלת'); end if;
  return jsonb_build_object(
    'semester', (select to_jsonb(s) - 'created_at' from public.semesters s where s.id = v_sem),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'position', position, 'slug', slug, 'title', title, 'details', details,
                 'needs_approval', needs_approval, 'due_on', due_on) order by kind desc, position), '[]'::jsonb) from public.stages where semester_id = v_sem),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'track', c.track, 'uses_grade_pool', c.uses_grade_pool, 'code', cc.code) order by c.name), '[]'::jsonb)
                from public.classes c left join public.class_codes cc on cc.class_id = c.id)
  );
end $$;

create or replace function public.update_semester(p_name text, p_topic text, p_starts_on date, p_ends_on date, p_signup_deadline timestamptz,
                                                  p_stuck_days int, p_meeting_gap_days int, p_slot_default_pairs int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משנה הגדרות'); end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then perform private.fail('חסר שם לסמסטר'); end if;
  if p_starts_on is not null and p_ends_on is not null and p_ends_on < p_starts_on then perform private.fail('תאריך הסיום לפני תאריך ההתחלה'); end if;
  update public.semesters set name = btrim(p_name), topic = btrim(coalesce(p_topic, '')), starts_on = p_starts_on, ends_on = p_ends_on,
    signup_deadline = p_signup_deadline, stuck_days = p_stuck_days, meeting_gap_days = p_meeting_gap_days, slot_default_pairs = p_slot_default_pairs
    where is_active;
end $$;

-- p_needs_approval: האם המחנך.ת (ולא המנטור.ית) מאשר.ת את השלב; null = בלי שינוי. שאלת החקר תמיד דורשת אישור.
create or replace function public.save_stage(p_id uuid, p_title text, p_details text default '', p_due_on date default null, p_needs_approval boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משנה שלבים'); end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 120 then perform private.fail('חסרה כותרת לשלב'); end if;
  update public.stages set title = btrim(p_title), details = btrim(coalesce(p_details, '')), due_on = p_due_on,
    needs_approval = case when slug = 'question' then true else coalesce(p_needs_approval, needs_approval) end
  where id = p_id;
  if not found then perform private.fail('השלב לא נמצא'); end if;
end $$;

create or replace function public.regenerate_class_code(p_class uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text := private.new_code();
begin
  if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  insert into public.class_codes (class_id, code) values (p_class, v_code) on conflict (class_id) do update set code = excluded.code;
  return v_code;
end $$;

-- כיתה שמלווה רק על ידי המנטורים שלה (למשל ט2 עם רות): בלי מקומות מהמאגר השכבתי. שיבוצים קיימים נשארים.
create or replace function public.set_class_grade_pool(p_class uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משנה את זה'); end if;
  update public.classes set uses_grade_pool = coalesce(p_on, true) where id = p_class;
  if not found then perform private.fail('הכיתה לא נמצאה'); end if;
end $$;

-- שעות בית הספר לסמסטר: מערך של {n, start, end}. מספרים 0–15, שונים זה מזה, וכל שעה מסתיימת אחרי שהתחילה.
create or replace function public.save_periods(p_periods jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משנה את שעות בית הספר'); end if;
  if p_periods is null or jsonb_typeof(p_periods) <> 'array' then perform private.fail('רשימת השעות לא תקינה'); end if;
  if exists (
    select 1 from jsonb_array_elements(p_periods) e
    where jsonb_typeof(e -> 'n') <> 'number' or (e ->> 'n')::numeric not between 0 and 15 or (e ->> 'n')::numeric <> floor((e ->> 'n')::numeric)
       or coalesce(e ->> 'start', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(e ->> 'end', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or (e ->> 'end') <= (e ->> 'start')) then
    perform private.fail('כל שעה צריכה מספר (0–15), שעת התחלה ושעת סיום אחריה');
  end if;
  if (select count(distinct e ->> 'n') from jsonb_array_elements(p_periods) e) <> jsonb_array_length(p_periods) then
    perform private.fail('אותו מספר שעה מופיע פעמיים');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('n', (e ->> 'n')::int, 'start', e ->> 'start', 'end', e ->> 'end') order by (e ->> 'n')::int), '[]'::jsonb)
    into v from jsonb_array_elements(p_periods) e;
  update public.semesters set periods = v where is_active;
end $$;

-- ---------- מנהלת: צוות ומנטורים ----------
create or replace function public.admin_staff() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.is_admin() then perform private.deny('רק למנהלת'); end if;
  return jsonb_build_object(
    'staff', (select coalesce(jsonb_agg(jsonb_build_object('email', s.email, 'full_name', s.full_name, 'is_admin', s.is_admin, 'signed_in', s.user_id is not null,
                'homeroom_of', (select coalesce(jsonb_agg(ch.class_id), '[]'::jsonb) from public.class_homerooms ch where ch.staff_email = s.email),
                'mentor_id', (select m.id from public.mentors m where m.staff_email = s.email)) order by s.full_name), '[]'::jsonb) from public.staff s),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]'::jsonb) from public.classes),
    'mentors', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'full_name', m.full_name, 'email', m.staff_email, 'active', m.active,
                  'caps', (select coalesce(jsonb_agg(jsonb_build_object('class_id', mc.class_id, 'pairs', mc.pairs, 'used', private.cap_used(mc.id))), '[]'::jsonb)
                           from public.mentor_capacity mc where mc.mentor_id = m.id and mc.semester_id = v_sem)) order by m.full_name), '[]'::jsonb) from public.mentors m)
  );
end $$;

create or replace function public.save_staff(p_email text, p_full_name text, p_is_admin boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_admin() then perform private.deny('רק המנהלת מוסיפה צוות'); end if;
  if v_email !~ '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' then perform private.fail('כתובת המייל לא תקינה'); end if;
  if char_length(btrim(coalesce(p_full_name, ''))) not between 1 and 80 then perform private.fail('חסר שם'); end if;
  if v_email = (select email from public.staff where user_id = auth.uid()) and not coalesce(p_is_admin, false) then
    perform private.fail('אי אפשר להוריד לעצמך את הרשאת המנהלת');
  end if;
  insert into public.staff (email, full_name, is_admin) values (v_email, btrim(p_full_name), coalesce(p_is_admin, false))
    on conflict (email) do update set full_name = excluded.full_name, is_admin = excluded.is_admin;
end $$;

create or replace function public.set_homeroom(p_class uuid, p_email text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משייכת מחנכים.ות'); end if;
  if not exists (select 1 from public.staff where email = v_email) then perform private.fail('קודם מוסיפים את האדם לרשימת הצוות'); end if;
  if p_on then
    insert into public.class_homerooms (class_id, staff_email) values (p_class, v_email) on conflict do nothing;
  else
    delete from public.class_homerooms where class_id = p_class and staff_email = v_email;
  end if;
end $$;

create or replace function public.save_mentor(p_full_name text, p_email text default null, p_active boolean default true, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_email text := nullif(lower(btrim(coalesce(p_email, ''))), ''); v_id uuid;
begin
  if not public.is_admin() then perform private.deny('רק המנהלת מנהלת מנטורים'); end if;
  if char_length(btrim(coalesce(p_full_name, ''))) not between 1 and 80 then perform private.fail('חסר שם'); end if;
  if v_email is not null and not exists (select 1 from public.staff where email = v_email) then
    insert into public.staff (email, full_name) values (v_email, btrim(p_full_name));
  end if;
  if p_id is null then
    insert into public.mentors (full_name, staff_email, active) values (btrim(p_full_name), v_email, coalesce(p_active, true)) returning id into v_id;
  else
    update public.mentors set full_name = btrim(p_full_name), staff_email = v_email, active = coalesce(p_active, true) where id = p_id returning id into v_id;
    if v_id is null then perform private.fail('המנטור.ית לא נמצא.ה'); end if;
  end if;
  return v_id;
exception when unique_violation then
  perform private.fail('המייל הזה כבר משויך למנטור.ית אחר.ת');
  return null;
end $$;

-- היקף המנטור.ית במאגר (כיתה או שכבתי). 0 = לא לוקח.ת מהמאגר הזה.
create or replace function public.save_mentor_capacity(p_mentor uuid, p_class uuid, p_pairs int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.is_admin() then perform private.deny('רק המנהלת קובעת היקף'); end if;
  if p_pairs is null or p_pairs not between 0 and 30 then perform private.fail('בין 0 ל-30 זוגות'); end if;
  insert into public.mentor_capacity (semester_id, mentor_id, class_id, pairs) values (v_sem, p_mentor, p_class, p_pairs)
    on conflict (semester_id, mentor_id, class_id) do update set pairs = excluded.pairs;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_5=`-- הערכה: מחוון מרוכז לכל קבוצה ולכל נער.ה, מי מילא, ציון מסכם (אפשר לעקוף), וייצוא לתעודה.
-- המחוון עצמו (קריטריונים, משקלות, רמות) מוגדר על ידי המנהלת לכל סמסטר.

create or replace function public.class_grades(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); c record;
begin
  select * into c from public.classes where id = p_class;
  if not found or not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return jsonb_build_object(
    'class', jsonb_build_object('id', c.id, 'name', c.name),
    'criteria', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'position', position, 'title', title, 'description', description,
                   'applies_to', applies_to, 'max_score', max_score, 'weight', weight) order by position), '[]'::jsonb)
                 from public.rubric_criteria where semester_id = v_sem),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'members', private.members_json(g.id),
                 'mentor', (select jsonb_build_object('name', m.full_name, 'user_id', s.user_id) from public.assignments a join public.mentors m on m.id = a.mentor_id
                            left join public.staff s on s.email = m.staff_email where a.group_id = g.id and a.active)) order by g.created_at), '[]'::jsonb)
               from public.groups g where g.class_id = p_class and g.semester_id = v_sem),
    'scores', (select coalesce(jsonb_agg(jsonb_build_object('criterion_id', rs.criterion_id, 'group_id', rs.group_id, 'student_id', rs.student_id,
                 'score', rs.score, 'comment', rs.comment, 'scorer_id', rs.scorer_id,
                 'by', coalesce((select full_name from public.staff where user_id = rs.scorer_id), ''))), '[]'::jsonb)
               from public.rubric_scores rs join public.groups g on g.id = rs.group_id where g.class_id = p_class and g.semester_id = v_sem),
    'finals', (select coalesce(jsonb_agg(jsonb_build_object('user_id', f.user_id, 'grade', f.grade, 'note', f.note, 'set_at', f.set_at,
                 'by', coalesce((select full_name from public.staff where user_id = f.set_by), ''))), '[]'::jsonb)
               from public.final_grades f join public.profiles p on p.user_id = f.user_id where f.semester_id = v_sem and p.class_id = p_class)
  );
end $$;

-- ציון מסכם ידני (גובר על המחושב). p_grade ריק = חוזרים לציון המחושב.
create or replace function public.set_final_grade(p_user uuid, p_grade numeric, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if public.student_class(p_user) is null or not public.can_manage_class(public.student_class(p_user)) then perform private.deny('אין הרשאה לנער.ה הזה.ו'); end if;
  if p_grade is not null and (p_grade < 0 or p_grade > 100) then perform private.fail('הציון צריך להיות בין 0 ל-100'); end if;
  if p_grade is null then
    delete from public.final_grades where semester_id = v_sem and user_id = p_user;
  else
    insert into public.final_grades (semester_id, user_id, grade, note, set_by, set_at) values (v_sem, p_user, p_grade, btrim(coalesce(p_note, '')), auth.uid(), now())
      on conflict (semester_id, user_id) do update set grade = excluded.grade, note = excluded.note, set_by = excluded.set_by, set_at = now();
  end if;
end $$;

-- ---------- מחוון (מנהלת) ----------
create or replace function public.rubric() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'position', c.position, 'title', c.title, 'description', c.description, 'applies_to', c.applies_to,
           'max_score', c.max_score, 'weight', c.weight, 'levels', c.levels, 'scored', exists (select 1 from public.rubric_scores where criterion_id = c.id)) order by c.position), '[]'::jsonb)
  from public.rubric_criteria c where c.semester_id = public.active_semester()
$$;

create or replace function public.save_criterion(p_title text, p_applies_to text, p_max_score numeric default 4, p_weight numeric default 1,
                                                 p_description text default '', p_levels jsonb default '[]'::jsonb, p_position int default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_id uuid; v_pos int;
begin
  if not public.is_admin() then perform private.deny('רק המנהלת עורכת את המחוון'); end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 120 then perform private.fail('חסרה כותרת לקריטריון'); end if;
  if p_applies_to is null or p_applies_to not in ('group', 'student') then perform private.fail('קריטריון קבוצתי או אישי'); end if;
  if p_max_score is null or p_max_score <= 0 or p_max_score > 100 then perform private.fail('ציון מקסימלי בין 1 ל-100'); end if;
  if p_weight is null or p_weight <= 0 or p_weight > 100 then perform private.fail('משקל חיובי עד 100'); end if;
  if p_levels is null or jsonb_typeof(p_levels) <> 'array' then perform private.fail('רמות המחוון לא תקינות'); end if;
  if p_id is null then
    v_pos := coalesce(p_position, (select coalesce(max(position), 0) + 1 from public.rubric_criteria where semester_id = v_sem));
    insert into public.rubric_criteria (semester_id, position, title, description, applies_to, max_score, weight, levels)
      values (v_sem, v_pos, btrim(p_title), btrim(coalesce(p_description, '')), p_applies_to, p_max_score, p_weight, p_levels) returning id into v_id;
  else
    -- אחרי שיש ציונים לא משנים קבוצתי↔אישי (הציונים הקיימים לא יתאימו)
    if exists (select 1 from public.rubric_scores where criterion_id = p_id)
       and (select applies_to from public.rubric_criteria where id = p_id) <> p_applies_to then
      perform private.fail('כבר יש ציונים לקריטריון הזה; אי אפשר להפוך אותו מקבוצתי לאישי או להפך');
    end if;
    update public.rubric_criteria set title = btrim(p_title), description = btrim(coalesce(p_description, '')), applies_to = p_applies_to,
      max_score = p_max_score, weight = p_weight, levels = p_levels, position = coalesce(p_position, position)
      where id = p_id and semester_id = v_sem returning id into v_id;
    if v_id is null then perform private.fail('הקריטריון לא נמצא'); end if;
  end if;
  return v_id;
exception when unique_violation then
  perform private.fail('כבר יש קריטריון במיקום הזה');
  return null;
end $$;

create or replace function public.delete_criterion(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק המנהלת עורכת את המחוון'); end if;
  if exists (select 1 from public.rubric_scores where criterion_id = p_id) then perform private.fail('כבר יש ציונים לקריטריון הזה; אי אפשר למחוק אותו'); end if;
  delete from public.rubric_criteria where id = p_id;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_6=`-- אזור העבודה של הנערים.ות: כל הכתיבה של הקבוצה נשמרת באתר (שדה-שדה, אוטומטית), סימון משימות,
-- ותמונה אחת של כל מה שהקבוצה צריכה (שלבים, תאריכים, משוב, בלוקים). הצוות של הקבוצה רואה הכול לקריאה.

-- בוט המשוב של הסמסטר (למשל "זהותי" ב-MagicSchool): שם וקישור
alter table public.semesters add column ai_bot_name text not null default '' check (char_length(ai_bot_name) <= 60);
alter table public.semesters add column ai_bot_url text not null default '' check (char_length(ai_bot_url) <= 500);

-- שדה כתיבה של הקבוצה. מפתח כמו 'texts.s1.summary'; שדה אישי מסתיים ב-'.<user_id>'.
create table public.work_fields (
  group_id uuid not null references public.groups (id) on delete cascade,
  field_key text not null check (field_key ~ '^[a-z0-9_.-]{1,120}$'),
  value text not null default '' check (char_length(value) <= 20000),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (group_id, field_key)
);

-- סימון משימה בשלב (מפתח כמו 'texts.find')
create table public.task_checks (
  group_id uuid not null references public.groups (id) on delete cascade,
  task_key text not null check (task_key ~ '^[a-z0-9_.-]{1,80}$'),
  done boolean not null default true,
  done_by uuid references auth.users (id) on delete set null,
  done_at timestamptz not null default now(),
  primary key (group_id, task_key)
);

alter table public.work_fields enable row level security;
alter table public.task_checks enable row level security;
create policy work_fields_select on public.work_fields for select to authenticated using (public.can_see_group(group_id));
create policy task_checks_select on public.task_checks for select to authenticated using (public.can_see_group(group_id));
revoke all on public.work_fields, public.task_checks from anon, authenticated;
grant select on public.work_fields, public.task_checks to authenticated;
grant select, insert, update, delete on public.work_fields, public.task_checks to service_role;

-- ---------- כתיבה (נער.ה בקבוצה) ----------
create or replace function public.save_field(p_key text, p_value text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group(); v_owner text; v_at timestamptz := now();
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  if p_key is null or p_key !~ '^[a-z0-9_.-]{1,120}$' then perform private.fail('שדה לא תקין'); end if;
  if char_length(coalesce(p_value, '')) > 20000 then perform private.fail('הטקסט ארוך מדי (עד 20,000 תווים)'); end if;
  -- שדה אישי: רק הנער.ה עצמו.ה כותב.ת בו
  v_owner := substring(p_key from '\\.([0-9a-f-]{36})$');
  if v_owner is not null and v_owner <> auth.uid()::text then perform private.deny('זה השדה האישי של בן.ת הזוג'); end if;
  insert into public.work_fields (group_id, field_key, value, updated_by, updated_at) values (v_group, p_key, coalesce(p_value, ''), auth.uid(), v_at)
    on conflict (group_id, field_key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform private.touch_group(v_group);
  return v_at;
end $$;

create or replace function public.set_task(p_key text, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group();
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  if p_key is null or p_key !~ '^[a-z0-9_.-]{1,80}$' then perform private.fail('משימה לא תקינה'); end if;
  if coalesce(p_done, false) then
    insert into public.task_checks (group_id, task_key, done, done_by, done_at) values (v_group, p_key, true, auth.uid(), now())
      on conflict (group_id, task_key) do update set done = true, done_by = excluded.done_by, done_at = now();
  else
    delete from public.task_checks where group_id = v_group and task_key = p_key;
  end if;
  perform private.touch_group(v_group);
end $$;

-- ---------- קריאה: כל אזור העבודה של קבוצה ----------
create or replace function private.workspace_json(g uuid, editable boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare gr record;
begin
  select gg.*, c.name as class_name into gr from public.groups gg join public.classes c on c.id = gg.class_id where gg.id = g;
  return jsonb_build_object(
    'editable', editable,
    'group', jsonb_build_object('id', gr.id, 'invite_code', case when editable then gr.invite_code end, 'class_id', gr.class_id, 'class_name', gr.class_name,
      'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'me', p.user_id = auth.uid()) order by gm.joined_at, p.full_name), '[]'::jsonb)
                  from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = g)),
    'semester', (select jsonb_build_object('name', s.name, 'topic', s.topic, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'periods', s.periods,
                   'ai_bot_name', s.ai_bot_name, 'ai_bot_url', s.ai_bot_url) from public.semesters s where s.id = gr.semester_id),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'slug', s.slug, 'kind', s.kind, 'position', s.position, 'title', s.title, 'details', s.details,
                 'needs_approval', s.needs_approval, 'due_on', private.due_on(s.id, gr.class_id),
                 'status', coalesce(su.status, 'not_started'), 'note', coalesce(su.note, ''), 'ai_summary', coalesce(su.ai_summary, ''),
                 'submitted_at', su.submitted_at, 'decided_at', su.decided_at) order by s.kind desc, s.position), '[]'::jsonb)
               from public.stages s left join public.submissions su on su.stage_id = s.id and su.group_id = g where s.semester_id = gr.semester_id),
    'fields', (select coalesce(jsonb_object_agg(f.field_key, jsonb_build_object('value', f.value, 'at', f.updated_at,
                 'by', (select full_name from public.profiles where user_id = f.updated_by))), '{}'::jsonb)
               from public.work_fields f where f.group_id = g),
    'checks', (select coalesce(jsonb_object_agg(t.task_key, jsonb_build_object('at', t.done_at, 'by', (select full_name from public.profiles where user_id = t.done_by))), '{}'::jsonb)
               from public.task_checks t where t.group_id = g and t.done),
    'question', private.question_summary(g),
    'question_history', (select coalesce(jsonb_agg(jsonb_build_object('version', v.version, 'text', v.main_question, 'subs', v.sub_questions, 'at', v.submitted_at,
                           'reviews', (select coalesce(jsonb_agg(jsonb_build_object('action', r.action, 'note', r.note, 'at', r.reviewed_at) order by r.seq), '[]'::jsonb)
                                       from public.question_reviews r where r.version_id = v.id and r.action <> 'escalated')) order by v.version desc), '[]'::jsonb)
                         from public.question_versions v where v.group_id = g),
    'interviews', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'expert_name', i.expert_name, 'expert_role', i.expert_role, 'contact', i.contact,
                     'planned_at', i.planned_at, 'place', i.place, 'parent_approval', i.parent_approval, 'status', i.status, 'decision_note', i.decision_note) order by i.created_at desc), '[]'::jsonb)
                   from public.interview_requests i where i.group_id = g),
    'assignment', (select jsonb_build_object('mentor_name', m.full_name,
                     'slot', (select jsonb_build_object('weekday', sl.weekday, 'starts_at', sl.starts_at, 'ends_at', sl.ends_at, 'active', sl.active) from public.mentor_slots sl where sl.id = a.slot_id))
                   from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = g and a.active),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('weekday', b.weekday, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'label', b.label) order by b.weekday, b.starts_at), '[]'::jsonb)
               from public.class_blocks b where b.class_id = gr.class_id and b.semester_id = gr.semester_id),
    'reminders', case when editable then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'message', r.message, 'created_at', r.created_at, 'seen', r.seen_at is not null) order by r.created_at desc), '[]'::jsonb)
                   from (select * from public.reminders where group_id = g and (user_id is null or user_id = auth.uid()) order by created_at desc limit 5) r) else '[]'::jsonb end
  );
end $$;
revoke all on function private.workspace_json(uuid, boolean) from public;

create or replace function public.my_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_group uuid := private.my_group();
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  return private.workspace_json(v_group, true);
end $$;

-- הצוות של הקבוצה (מנטור.ית, מחנך.ת, מנהלת): אותה תמונה, לקריאה בלבד
create or replace function public.group_workspace(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  return private.workspace_json(p_group, false);
end $$;

-- מנהלת: בוט המשוב של הסמסטר
create or replace function public.save_ai_bot(p_name text, p_url text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משנה את זה'); end if;
  if coalesce(p_url, '') <> '' and p_url !~ '^https://' then perform private.fail('הקישור צריך להתחיל ב-https://'); end if;
  update public.semesters set ai_bot_name = left(btrim(coalesce(p_name, '')), 60), ai_bot_url = left(btrim(coalesce(p_url, '')), 500) where is_active;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_7=`-- חומרים לצוות: חוברות עבודה, מבחנים ותשובונים (נעמה, 8.12: "חוברת העבודה והבחינה של עיקר וטפל עבור המורים").
-- רק הצוות (מחנכים.ות, מנטורים.ות, המנהלת) קורא. נער.ה לא רואה את הטבלה ולא מריץ.ה את הפונקציה.
-- התוכן לא נמצא במיגרציה (המיגרציות רצות גם בהדגמה, בתוך הדפדפן): הוא נכנס מ-supabase/seed/staff-materials.sql.

create table public.materials (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  position int not null default 0,
  title text not null,
  kind text not null check (kind in ('workbook', 'exam')),
  stage_slug text,
  exam_position int,
  minutes int,
  summary text not null default '',
  body jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.materials enable row level security;
create policy materials_select on public.materials for select to authenticated using (public.is_staff());
grant select on public.materials to authenticated;
grant select, insert, update, delete on public.materials to service_role;

create or replace function public.staff_materials() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then perform private.deny('החומרים האלה רק לצוות'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'title', m.title, 'kind', m.kind, 'stage_slug', m.stage_slug, 'minutes', m.minutes, 'summary', m.summary, 'body', m.body,
      'stage_title', s.title, 'stage_position', s.position,
      'exam_title', e.title, 'exam_on', e.due_on
    ) order by m.position, m.id)
    from public.materials m
    left join public.stages s on s.semester_id = public.active_semester() and s.kind = 'stage' and s.slug = m.stage_slug
    left join public.stages e on e.semester_id = public.active_semester() and e.kind = 'exam' and e.position = m.exam_position
  ), '[]'::jsonb);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_8=`-- מסלול פרויקט לכל כיתה (נעמה, 11.11): ט2 עושה "העסק שלנו" (יבוא ומכירה, תוכנית עסקית ומצגת),
-- ושאר הכיתות את פרויקט החקר. לכל מסלול שלבים משלו באותו סמסטר; כיתה רואה רק את השלבים של המסלול שלה.
--   'research' — פרויקט החקר של השכבה (ברירת המחדל)
--   'business' — "העסק שלנו"
-- הפונקציות הגדולות לא מועתקות: הגרסה הקיימת עוברת ל-private בשם *_all, והחדשה מסננת אותה לפי המסלול.

alter table public.classes add column program text not null default 'research' check (program in ('research', 'business'));
alter table public.stages add column program text not null default 'research' check (program in ('research', 'business'));
alter table public.stages drop constraint stages_semester_id_kind_position_key;
alter table public.stages add constraint stages_semester_program_kind_position_key unique (semester_id, program, kind, position);

create or replace function private.group_program(g uuid) returns text
language sql stable security definer set search_path = '' as $$
  select c.program from public.groups gr join public.classes c on c.id = gr.class_id where gr.id = g
$$;

-- רק השלבים של המסלול, באותו סדר (מערך JSON של שלבים עם id)
create or replace function private.only_program(p_stages jsonb, p_program text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(t.e order by t.ord), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_stages, '[]'::jsonb)) with ordinality as t(e, ord)
  join public.stages s on s.id = (t.e ->> 'id')::uuid
  where s.program = p_program
$$;

-- מוסיף לכל שלב את המסלול שלו
create or replace function private.with_program(p_stages jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(t.e || jsonb_build_object('program', s.program) order by t.ord), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_stages, '[]'::jsonb)) with ordinality as t(e, ord)
  join public.stages s on s.id = (t.e ->> 'id')::uuid
$$;

-- השלב הנוכחי: הראשון במסלול של הקבוצה שעוד לא אושר
create or replace function private.current_stage(g uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.stages s join public.groups gr on gr.semester_id = s.semester_id
  join public.classes c on c.id = gr.class_id and c.program = s.program
  left join public.submissions su on su.stage_id = s.id and su.group_id = gr.id
  where gr.id = g and s.kind = 'stage' and coalesce(su.status, 'not_started') <> 'approved'
  order by s.position limit 1
$$;

-- ---------- קריאה ----------
alter function public.me() set schema private;
alter function private.me() rename to me_all;
create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when m -> 'class' is null or jsonb_typeof(m -> 'class') = 'null' then m
    else jsonb_set(m, '{class,program}', to_jsonb((select program from public.classes where id = (m -> 'class' ->> 'id')::uuid))) end
  from private.me_all() as m
$$;

alter function private.workspace_json(uuid, boolean) rename to workspace_json_all;
create or replace function private.workspace_json(g uuid, editable boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.workspace_json_all(g, editable); v_program text := private.group_program(g);
begin
  v := jsonb_set(v, '{stages}', private.only_program(v -> 'stages', v_program));
  return jsonb_set(v, '{group,program}', to_jsonb(v_program));
end $$;

alter function public.class_overview(uuid) set schema private;
alter function private.class_overview(uuid) rename to class_overview_all;
create or replace function public.class_overview(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.class_overview_all(p_class); v_program text := (select program from public.classes where id = p_class);
begin
  v := jsonb_set(v, '{stages}', private.only_program(v -> 'stages', v_program));
  return jsonb_set(v, '{class,program}', to_jsonb(v_program));
end $$;

alter function public.group_detail(uuid) set schema private;
alter function private.group_detail(uuid) rename to group_detail_all;
create or replace function public.group_detail(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.group_detail_all(p_group); v_program text := private.group_program(p_group);
begin
  v := jsonb_set(v, '{stages}', private.only_program(v -> 'stages', v_program));
  return v || jsonb_build_object('program', v_program);
end $$;

-- מנטור.ית יכול.ה ללוות קבוצות משני המסלולים: כל השלבים עם המסלול שלהם, ולכל קבוצה — המסלול שלה
alter function public.mentor_overview() set schema private;
alter function private.mentor_overview() rename to mentor_overview_all;
create or replace function public.mentor_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.mentor_overview_all();
begin
  v := jsonb_set(v, '{stages}', private.with_program(v -> 'stages'));
  return jsonb_set(v, '{groups}', (
    select coalesce(jsonb_agg(t.e || jsonb_build_object('program', private.group_program((t.e ->> 'id')::uuid)) order by t.ord), '[]'::jsonb)
    from jsonb_array_elements(v -> 'groups') with ordinality as t(e, ord)));
end $$;

alter function public.admin_settings() set schema private;
alter function private.admin_settings() rename to admin_settings_all;
create or replace function public.admin_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.admin_settings_all();
begin
  v := jsonb_set(v, '{stages}', private.with_program(v -> 'stages'));
  return jsonb_set(v, '{classes}', (
    select coalesce(jsonb_agg(t.e || jsonb_build_object('program', c.program) order by t.ord), '[]'::jsonb)
    from jsonb_array_elements(v -> 'classes') with ordinality as t(e, ord) join public.classes c on c.id = (t.e ->> 'id')::uuid));
end $$;

-- ---------- כתיבה: רק שלבים מהמסלול של הקבוצה ----------
alter function public.set_my_stage_status(uuid, text, text) set schema private;
alter function private.set_my_stage_status(uuid, text, text) rename to set_my_stage_status_all;
create or replace function public.set_my_stage_status(p_stage uuid, p_status text, p_ai_summary text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group();
begin
  if v_group is not null and exists (select 1 from public.stages where id = p_stage and program <> private.group_program(v_group)) then
    perform private.fail('השלב הזה לא שייך למסלול של הכיתה שלך');
  end if;
  perform private.set_my_stage_status_all(p_stage, p_status, p_ai_summary);
end $$;

alter function public.set_stage_status(uuid, uuid, text, text) set schema private;
alter function private.set_stage_status(uuid, uuid, text, text) rename to set_stage_status_all;
create or replace function public.set_stage_status(p_group uuid, p_stage uuid, p_status text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.can_staff_group(p_group) and exists (select 1 from public.stages where id = p_stage and program <> private.group_program(p_group)) then
    perform private.fail('השלב הזה לא שייך למסלול של הכיתה');
  end if;
  perform private.set_stage_status_all(p_group, p_stage, p_status, p_note);
end $$;

alter function public.set_class_due(uuid, uuid, date) set schema private;
alter function private.set_class_due(uuid, uuid, date) rename to set_class_due_all;
create or replace function public.set_class_due(p_stage uuid, p_class uuid, p_due_on date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.can_manage_class(p_class) and exists (select 1 from public.stages s join public.classes c on c.id = p_class where s.id = p_stage and s.program <> c.program) then
    perform private.fail('השלב הזה לא שייך למסלול של הכיתה');
  end if;
  perform private.set_class_due_all(p_stage, p_class, p_due_on);
end $$;

-- שאלת חקר יש רק במסלול שיש בו שלב 'question'
alter function public.submit_question(text, jsonb) set schema private;
alter function private.submit_question(text, jsonb) rename to submit_question_all;
create or replace function public.submit_question(p_main text, p_subs jsonb default '[]'::jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_group uuid := private.my_group();
begin
  if v_group is not null and not exists (
       select 1 from public.stages where semester_id = public.active_semester() and program = private.group_program(v_group) and slug = 'question') then
    perform private.fail('בכיתה שלך אין שאלת חקר לשליחה: את המוצר והשאלה הגדולה מגישים בשלב "מה נייבא?"');
  end if;
  return private.submit_question_all(p_main, p_subs);
end $$;

-- מנהלת: באיזה מסלול הכיתה. מה שהקבוצות כבר עשו נשמר, אבל מוצגים רק השלבים של המסלול החדש.
create or replace function public.set_class_program(p_class uuid, p_program text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק המנהלת משנה את זה'); end if;
  if p_program is null or p_program not in ('research', 'business') then perform private.fail('מסלול לא מוכר'); end if;
  update public.classes set program = p_program where id = p_class;
  if not found then perform private.fail('הכיתה לא נמצאה'); end if;
end $$;

-- הגרסאות שעברו ל-private לא נגישות יותר ישירות (גם לא להרשאות שניתנו להן כשהיו ב-public)
revoke all on all functions in schema private from public, anon, authenticated;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_9=`-- לוח הפרויקט, שעתיים בבית ורפלקציה יומית (נעמה, 9.12).
-- 1. ימי הפרויקט נבנים מהנתונים: תחילת הסמסטר, ימי הבלוק של הכיתה, ומה שכאן — ימים בלי בלוק (סיור, יום שיא)
--    ומספר הבלוקים לכל כיתה. נתונים לכל סמסטר, לא קוד. ביום עם has_block = true הבלוק מתקיים, וזו רק הערה
--    (למשל "צום עד 13:30", "למידה מרחוק").
-- 2. שעתיים בשבוע בבית: כל נער.ה בוחר.ת באילו ימים, כמה זמן, וביחד או לחוד (home_plans). בן.ת הזוג והצוות רואים.
-- 3. רפלקציה אישית בסוף כל יום: הנער.ה כותב.ת; רואים אותה המנטור.ית של הקבוצה, המחנך.ת של הכיתה והרכזת
--    ("שהמנטורים, מחנכים ואני נוכל לראות"). בן.ת הזוג לא רואה. במחוון יש עליה 8 נקודות ("חוברת מסע רפלקציה").

alter table public.semesters add column project_blocks int check (project_blocks between 1 and 200);   -- ריק = כל ימי הבלוק עד סוף הסמסטר

create table public.block_days_off (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,   -- ריק = לכל השכבה
  on_date date not null,
  label text not null default '' check (char_length(label) <= 60),
  has_block boolean not null default false,   -- true = הבלוק מתקיים, רק הערה ללוח
  unique nulls not distinct (semester_id, class_id, on_date)
);
create index block_days_off_sem_idx on public.block_days_off (semester_id, on_date);
alter table public.block_days_off enable row level security;
create policy block_days_off_select on public.block_days_off for select to authenticated
  using (public.is_staff() or class_id is null or class_id = public.my_class());
grant select on public.block_days_off to authenticated;
grant select, insert, update, delete on public.block_days_off to service_role;

-- ---------- שעתיים בבית ----------
create table public.home_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  minutes int not null check (minutes between 15 and 240),
  together boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, semester_id, weekday)
);
alter table public.home_plans enable row level security;
-- הנער.ה, בן.ת הזוג (כדי לתאם "ביחד") והצוות של הקבוצה
create policy home_plans_select on public.home_plans for select to authenticated using (
  user_id = auth.uid() or exists (
    select 1 from public.group_members gm where gm.user_id = home_plans.user_id and gm.semester_id = home_plans.semester_id and public.can_see_group(gm.group_id)));
grant select on public.home_plans to authenticated;
grant select, insert, update, delete on public.home_plans to service_role;

-- כל התכנית בבת אחת: [{weekday, minutes, together}]. רשימה ריקה = מחיקה.
create or replace function public.save_home_plan(p_days jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); d jsonb; v_total int := 0;
begin
  if auth.uid() is null or public.my_class() is null then perform private.deny('את התכנית כותבים אחרי ההצטרפות לכיתה'); end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 7 then perform private.fail('התכנית לא נשמרה: מבנה לא תקין'); end if;
  if (select count(distinct (x ->> 'weekday')) from jsonb_array_elements(p_days) x) <> jsonb_array_length(p_days) then
    perform private.fail('כל יום מופיע פעם אחת');
  end if;
  delete from public.home_plans where user_id = auth.uid() and semester_id = v_sem;
  for d in select * from jsonb_array_elements(p_days) loop
    if (d ->> 'weekday') is null or (d ->> 'weekday') !~ '^[0-6]$' then perform private.fail('יום לא תקין'); end if;
    if (d ->> 'minutes') is null or (d ->> 'minutes') !~ '^[0-9]{1,3}$' or (d ->> 'minutes')::int not between 15 and 240 then
      perform private.fail('בכל יום בין רבע שעה ל-4 שעות');
    end if;
    v_total := v_total + (d ->> 'minutes')::int;
    insert into public.home_plans (user_id, semester_id, weekday, minutes, together)
      values (auth.uid(), v_sem, (d ->> 'weekday')::int, (d ->> 'minutes')::int, coalesce((d ->> 'together')::boolean, false));
  end loop;
  if v_total > 600 then perform private.fail('עד 10 שעות בשבוע'); end if;
end $$;

-- ---------- רפלקציה יומית ----------
create table public.reflections (
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  on_date date not null,
  model text not null check (model in ('what', 'fiver', 'carl', 'gibbs', 'fourf', 'choose')),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (user_id, on_date)
);
alter table public.reflections enable row level security;

-- מי רואה רפלקציה של נער.ה: הנער.ה, המחנך.ת של הכיתה (והרכזת), והמנטור.ית של הקבוצה שלה.ו עכשיו
create or replace function public.can_read_reflection(u uuid, sem uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    u = auth.uid()
    or public.can_manage_class(public.student_class(u))
    or exists (select 1 from public.group_members gm where gm.user_id = u and gm.semester_id = sem and public.is_group_mentor(gm.group_id))
  )
$$;
create policy reflections_select on public.reflections for select to authenticated using (public.can_read_reflection(user_id, semester_id));
grant select on public.reflections to authenticated;
grant select, insert, update, delete on public.reflections to service_role;

-- שמירה (כל התשובות של היום, כל פעם מחדש). רק נער.ה בכיתה; רק ימים בתוך הפרויקט, ולא יום שעוד לא הגיע.
create or replace function public.save_reflection(p_date date, p_model text, p_answers jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); s record;
begin
  if auth.uid() is null or public.my_class() is null then perform private.deny('רפלקציה כותבים אחרי ההצטרפות לכיתה'); end if;
  select * into s from public.semesters where id = v_sem;
  if p_date is null or (s.starts_on is not null and p_date < s.starts_on) or (s.ends_on is not null and p_date > s.ends_on) then
    perform private.fail('התאריך הזה לא בתוך ימי הפרויקט');
  end if;
  if p_date > (now() at time zone 'Asia/Jerusalem')::date then perform private.fail('את הרפלקציה של היום הזה כותבים בסוף היום'); end if;
  if coalesce(p_model, '') not in ('what', 'fiver', 'carl', 'gibbs', 'fourf', 'choose') then perform private.fail('מודל רפלקציה לא מוכר'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then perform private.fail('התשובות לא נשמרו: מבנה לא תקין'); end if;
  if length(p_answers::text) > 20000 then perform private.fail('הרפלקציה ארוכה מדי'); end if;
  insert into public.reflections (user_id, semester_id, on_date, model, answers, updated_at)
    values (auth.uid(), v_sem, p_date, p_model, p_answers, now())
    on conflict (user_id, on_date) do update set model = excluded.model, answers = excluded.answers, updated_at = now();
end $$;

create or replace function private.reflections_of(u uuid, sem uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('on_date', r.on_date, 'model', r.model, 'answers', r.answers, 'updated_at', r.updated_at) order by r.on_date), '[]'::jsonb)
  from public.reflections r where r.user_id = u and r.semester_id = sem
$$;
revoke all on function private.reflections_of(uuid, uuid) from public;

create or replace function public.my_reflections() returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.reflections_of(auth.uid(), public.active_semester())
$$;

-- לצוות של קבוצה: הרפלקציות של כל חברי.ות הקבוצה
create or replace function public.group_reflections(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name,
            'reflections', private.reflections_of(gm.user_id, gm.semester_id)) order by gm.joined_at, p.full_name), '[]'::jsonb)
          from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = p_group);
end $$;

-- תכלול לרכזת ולמחנכים.ות: כל הנערים.ות בכיתה (או בכל השכבה, לרכזת), עם הרפלקציות שלהם.ן
create or replace function public.class_reflections(p_class uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if p_class is null and not public.is_admin() then perform private.deny('רק הרכזת רואה את כל השכבה'); end if;
  if p_class is not null and not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'class_id', p.class_id, 'class_name', c.name,
            'group_id', gm.group_id, 'reflections', private.reflections_of(p.user_id, v_sem)) order by c.name, p.full_name), '[]'::jsonb)
          from public.profiles p
          join public.classes c on c.id = p.class_id
          left join public.group_members gm on gm.user_id = p.user_id and gm.semester_id = v_sem
          where (p_class is null or p.class_id = p_class)
            and not exists (select 1 from public.staff s where s.user_id = p.user_id));
end $$;

-- אזור העבודה: גם מספר הבלוקים, הימים בלי בלוק (לכל השכבה או לכיתה של הקבוצה) ותכניות הבית של חברי.ות הקבוצה.
-- הראיונות עוברים עם כל העמודות (to_jsonb), כדי שעמודה חדשה לא תחייב לכתוב את הפונקציה מחדש.
-- שאר הפונקציה — כמו ב-20261107000000_workspace.sql. זו הגרסה המלאה (_all); המעטפת מ-20261111000000_programs.sql מסננת לפי המסלול של הכיתה.
create or replace function private.workspace_json_all(g uuid, editable boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare gr record;
begin
  select gg.*, c.name as class_name into gr from public.groups gg join public.classes c on c.id = gg.class_id where gg.id = g;
  return jsonb_build_object(
    'editable', editable,
    'group', jsonb_build_object('id', gr.id, 'invite_code', case when editable then gr.invite_code end, 'class_id', gr.class_id, 'class_name', gr.class_name,
      'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'me', p.user_id = auth.uid()) order by gm.joined_at, p.full_name), '[]'::jsonb)
                  from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = g)),
    'semester', (select jsonb_build_object('name', s.name, 'topic', s.topic, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'periods', s.periods,
                   'project_blocks', s.project_blocks, 'ai_bot_name', s.ai_bot_name, 'ai_bot_url', s.ai_bot_url) from public.semesters s where s.id = gr.semester_id),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'slug', s.slug, 'kind', s.kind, 'position', s.position, 'title', s.title, 'details', s.details,
                 'needs_approval', s.needs_approval, 'due_on', private.due_on(s.id, gr.class_id),
                 'status', coalesce(su.status, 'not_started'), 'note', coalesce(su.note, ''), 'ai_summary', coalesce(su.ai_summary, ''),
                 'submitted_at', su.submitted_at, 'decided_at', su.decided_at) order by s.kind desc, s.position), '[]'::jsonb)
               from public.stages s left join public.submissions su on su.stage_id = s.id and su.group_id = g where s.semester_id = gr.semester_id),
    'fields', (select coalesce(jsonb_object_agg(f.field_key, jsonb_build_object('value', f.value, 'at', f.updated_at,
                 'by', (select full_name from public.profiles where user_id = f.updated_by))), '{}'::jsonb)
               from public.work_fields f where f.group_id = g),
    'checks', (select coalesce(jsonb_object_agg(t.task_key, jsonb_build_object('at', t.done_at, 'by', (select full_name from public.profiles where user_id = t.done_by))), '{}'::jsonb)
               from public.task_checks t where t.group_id = g and t.done),
    'question', private.question_summary(g),
    'question_history', (select coalesce(jsonb_agg(jsonb_build_object('version', v.version, 'text', v.main_question, 'subs', v.sub_questions, 'at', v.submitted_at,
                           'reviews', (select coalesce(jsonb_agg(jsonb_build_object('action', r.action, 'note', r.note, 'at', r.reviewed_at) order by r.seq), '[]'::jsonb)
                                       from public.question_reviews r where r.version_id = v.id and r.action <> 'escalated')) order by v.version desc), '[]'::jsonb)
                         from public.question_versions v where v.group_id = g),
    'interviews', (select coalesce(jsonb_agg(to_jsonb(i) - 'group_id' - 'created_by' - 'decided_by' order by i.created_at desc), '[]'::jsonb)
                   from public.interview_requests i where i.group_id = g),
    'assignment', (select jsonb_build_object('mentor_name', m.full_name,
                     'slot', (select jsonb_build_object('weekday', sl.weekday, 'starts_at', sl.starts_at, 'ends_at', sl.ends_at, 'active', sl.active) from public.mentor_slots sl where sl.id = a.slot_id))
                   from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = g and a.active),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('weekday', b.weekday, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'label', b.label) order by b.weekday, b.starts_at), '[]'::jsonb)
               from public.class_blocks b where b.class_id = gr.class_id and b.semester_id = gr.semester_id),
    'days_off', (select coalesce(jsonb_agg(jsonb_build_object('on_date', o.on_date, 'label', o.label, 'has_block', o.has_block) order by o.on_date), '[]'::jsonb)
                 from public.block_days_off o where o.semester_id = gr.semester_id and (o.class_id is null or o.class_id = gr.class_id)),
    'home_plans', (select coalesce(jsonb_agg(jsonb_build_object('user_id', h.user_id, 'name', p.full_name, 'me', h.user_id = auth.uid(),
                     'weekday', h.weekday, 'minutes', h.minutes, 'together', h.together) order by gm.joined_at, h.weekday), '[]'::jsonb)
                   from public.group_members gm join public.profiles p on p.user_id = gm.user_id
                   join public.home_plans h on h.user_id = gm.user_id and h.semester_id = gr.semester_id where gm.group_id = g),
    'reminders', case when editable then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'message', r.message, 'created_at', r.created_at, 'seen', r.seen_at is not null) order by r.created_at desc), '[]'::jsonb)
                   from (select * from public.reminders where group_id = g and (user_id is null or user_id = auth.uid()) order by created_at desc limit 5) r) else '[]'::jsonb end
  );
end $$;
revoke all on function private.workspace_json_all(uuid, boolean) from public;

-- ---------- ימים בלי בלוק: המחנך.ת לכיתה שלו.ה, הרכזת גם לכל השכבה ----------
create or replace function public.class_days_off(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return jsonb_build_object(
    'can_grade', public.is_admin(),
    'project_blocks', (select project_blocks from public.semesters where id = v_sem),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'on_date', o.on_date, 'label', o.label, 'has_block', o.has_block,
                                                          'whole_grade', o.class_id is null) order by o.on_date), '[]'::jsonb)
             from public.block_days_off o where o.semester_id = v_sem and (o.class_id is null or o.class_id = p_class)));
end $$;

create or replace function public.save_day_off(p_class uuid, p_date date, p_label text, p_has_block boolean default false, p_whole_grade boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); s public.semesters; v_label text := btrim(coalesce(p_label, '')); v_cls uuid; v_id uuid;
begin
  if coalesce(p_whole_grade, false) then
    if not public.is_admin() then perform private.deny('רק הרכזת מוסיפה יום לכל השכבה'); end if;
  else
    if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
    v_cls := p_class;
  end if;
  select * into s from public.semesters where id = v_sem;
  if not found then perform private.fail('אין סמסטר פעיל'); end if;
  if p_date is null then perform private.fail('צריך לבחור תאריך'); end if;
  if (s.starts_on is not null and p_date < s.starts_on) or (s.ends_on is not null and p_date > s.ends_on) then
    perform private.fail('התאריך לא בתוך ימי הפרויקט');
  end if;
  if v_label = '' then perform private.fail('צריך לכתוב מה קורה ביום הזה'); end if;
  if length(v_label) > 80 then perform private.fail('עד 80 תווים'); end if;
  insert into public.block_days_off (semester_id, class_id, on_date, label, has_block)
  values (v_sem, v_cls, p_date, v_label, coalesce(p_has_block, false))
  on conflict (semester_id, class_id, on_date) do update set label = excluded.label, has_block = excluded.has_block
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.delete_day_off(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.block_days_off;
begin
  select * into o from public.block_days_off where id = p_id;
  if not found then perform private.fail('היום לא נמצא'); end if;
  if o.class_id is null then
    if not public.is_admin() then perform private.deny('רק הרכזת מוחקת יום של כל השכבה'); end if;
  elsif not public.can_manage_class(o.class_id) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  delete from public.block_days_off where id = p_id;
end $$;

-- כמה בלוקים יש בפרויקט (ריק = כל הבלוקים עד סוף הסמסטר). הבלוקים שאחרי — רזרבה.
create or replace function public.set_project_blocks(p_blocks int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then perform private.deny('רק הרכזת'); end if;
  if p_blocks is not null and p_blocks not between 1 and 200 then perform private.fail('בין 1 ל-200 בלוקים'); end if;
  update public.semesters set project_blocks = p_blocks where id = public.active_semester();
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_10=`-- יציאה מבית הספר: שלושה אישורים (נעמה, 9.12): "יציאה מבית ספר — אישור הורים, מנטור ומחנכ.ת."
-- בפרויקט יש שתי יציאות, ושתיהן בטבלה interview_requests (kind מבדיל):
--   'visit'     — שלב 5 (המקור החזותי): ביקור במוזיאון, בתערוכה, באתר. expert_name = לאן (או אצל מי), expert_role = מה רואים שם.
--   'interview' — שלב 6: פגישה עם מומחה.ית.
--
-- הבקשה "אושרה" (approved) רק כשיש את שלושת האישורים:
--   ההורים    — הקבוצה מסמנת שההורים מילאו בקשת יציאה בשחרורון (להורים אין חשבון באתר): parent_approval
--   המנטור.ית — מי שמשובצ.ת לקבוצה עכשיו (is_group_mentor): mentor_approved_*
--   המחנך.ת   — של הכיתה, או הרכזת (can_manage_class): homeroom_approved_*
-- קבוצה בלי מנטור.ית: אישור המחנך.ת נרשם גם במקום אישור המנטור.ית (mentor_stand_in), והממשק אומר את זה.
-- מי שגם המנטור.ית של הקבוצה וגם המחנך.ת שלה — אישור אחד נרשם בשני התפקידים.
-- הקבוצה משנה פרטים (לאן, מה, מתי, איפה, קשר) — אישורי הצוות מתבטלים. סימון ההורים לבד לא מבטל אותם.
-- החזרה לתיקון (המנטור.ית או המחנך.ת) — עם הערה, ומבטלת את אישורי הצוות. "התקיימה" ו"בוטלה" — המחנך.ת.

alter table public.interview_requests
  add column kind text not null default 'interview' check (kind in ('interview', 'visit')),
  add column mentor_approved_at timestamptz,
  add column mentor_approved_by uuid references auth.users (id) on delete set null,
  add column mentor_stand_in boolean not null default false,       -- המחנך.ת אישר.ה במקום המנטור.ית (לקבוצה לא היה מנטור.ית)
  add column homeroom_approved_at timestamptz,
  add column homeroom_approved_by uuid references auth.users (id) on delete set null;

-- בקשות שאושרו לפני השינוי: אז המחנך.ת החליט.ה לבד, ולכן ההחלטה נרשמת כאישור המחנך.ת וגם במקום המנטור.ית.
-- בקשה "מאושרת" בלי אישור הורים חוזרת לחכות להורים.
update public.interview_requests set
  homeroom_approved_at = coalesce(decided_at, updated_at), homeroom_approved_by = decided_by,
  mentor_approved_at = coalesce(decided_at, updated_at), mentor_approved_by = decided_by, mentor_stand_in = true
  where status in ('approved', 'done');
update public.interview_requests set status = 'requested' where status = 'approved' and not parent_approval;

alter table public.interview_requests add constraint interview_requests_three_approvals
  check (status <> 'approved' or (parent_approval and mentor_approved_at is not null and homeroom_approved_at is not null));

-- ---------- עזרים ----------
create or replace function private.group_has_mentor(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assignments where group_id = g and active)
$$;

-- בקשה פתוחה: approved כששלושת האישורים שם, אחרת requested. מחזיר את הסטטוס.
create or replace function private.settle_exit(p_id uuid) returns text
language sql security definer set search_path = '' as $$
  update public.interview_requests set
    status = case when parent_approval and mentor_approved_at is not null and homeroom_approved_at is not null then 'approved' else 'requested' end,
    updated_at = now()
  where id = p_id and status in ('requested', 'approved')
  returning status
$$;
revoke all on function private.group_has_mentor(uuid), private.settle_exit(uuid) from public;

-- ---------- הקבוצה: בקשה חדשה או תיקון ----------
-- p_kind: 'interview' (ברירת המחדל, כמו קודם) או 'visit'. אחרי אישור מלא אי אפשר לשנות (פונים למחנך.ת).
drop function public.save_interview(text, text, text, timestamptz, text, boolean, uuid);
create or replace function public.save_interview(p_expert_name text, p_expert_role text default '', p_contact text default '',
                                                 p_planned_at timestamptz default null, p_place text default '',
                                                 p_parent_approval boolean default false, p_id uuid default null,
                                                 p_kind text default 'interview')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid := private.my_group(); r record; v_id uuid; v_changed boolean;
  v_kind text := coalesce(p_kind, 'interview');
  v_name text := btrim(coalesce(p_expert_name, ''));
  v_role text := btrim(coalesce(p_expert_role, ''));
  v_contact text := btrim(coalesce(p_contact, ''));
  v_place text := btrim(coalesce(p_place, ''));
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  if v_kind not in ('interview', 'visit') then perform private.fail('סוג יציאה לא מוכר'); end if;
  if char_length(v_name) not between 1 and 120 then
    perform private.fail(case when v_kind = 'visit' then 'חסר לאן יוצאים (עד 120 תווים)' else 'חסר שם המומחה.ית (עד 120 תווים)' end);
  end if;
  if greatest(char_length(v_role), char_length(v_contact), char_length(v_place)) > 200 then perform private.fail('אחד הפרטים ארוך מדי (עד 200 תווים)'); end if;
  if p_id is null then
    insert into public.interview_requests (group_id, kind, expert_name, expert_role, contact, planned_at, place, parent_approval, created_by)
      values (v_group, v_kind, v_name, v_role, v_contact, p_planned_at, v_place, coalesce(p_parent_approval, false), auth.uid())
      returning id into v_id;
  else
    select * into r from public.interview_requests where id = p_id for update;
    if not found or r.group_id <> v_group then perform private.deny('אין הרשאה'); end if;
    if r.kind <> v_kind then perform private.fail('אי אפשר להחליף את סוג הבקשה. שלחו בקשה חדשה'); end if;
    if r.status = 'cancelled' then perform private.fail('הבקשה הזאת בוטלה. אפשר לשלוח בקשה חדשה'); end if;
    if r.status = 'done' then perform private.fail('היציאה הזאת כבר התקיימה'); end if;
    if r.status <> 'requested' and r.status <> 'returned' then perform private.fail('אחרי אישור היציאה אי אפשר לשנות את הבקשה. פנו למחנך.ת'); end if;
    -- השעה נבחרת בדקות; שניות שנשארו מהשמירה הקודמת הן לא שינוי
    v_changed := (r.expert_name, r.expert_role, r.contact, date_trunc('minute', r.planned_at), r.place)
      is distinct from (v_name, v_role, v_contact, date_trunc('minute', p_planned_at), v_place);
    update public.interview_requests set
      expert_name = v_name, expert_role = v_role, contact = v_contact, planned_at = p_planned_at, place = v_place,
      parent_approval = coalesce(p_parent_approval, false),
      mentor_approved_at = case when v_changed then null else mentor_approved_at end,
      mentor_approved_by = case when v_changed then null else mentor_approved_by end,
      mentor_stand_in = case when v_changed then false else mentor_stand_in end,
      homeroom_approved_at = case when v_changed then null else homeroom_approved_at end,
      homeroom_approved_by = case when v_changed then null else homeroom_approved_by end,
      status = 'requested', updated_at = now()
      where id = p_id;
    perform private.settle_exit(p_id);
    v_id := p_id;
  end if;
  perform private.touch_group(v_group);
  return v_id;
end $$;

-- ---------- הצוות: אישור לפי התפקיד ----------
-- המנטור.ית של הקבוצה → אישור המנטור.ית. המחנך.ת של הכיתה או הרכזת → אישור המחנך.ת
-- (ובקבוצה בלי מנטור.ית — גם במקום המנטור.ית). שני התפקידים — שניהם. מחזיר את הסטטוס אחרי האישור.
create or replace function public.approve_exit(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r record; v_mentor boolean; v_home boolean; v_stand_in boolean; v_as_mentor boolean;
begin
  select * into r from public.interview_requests where id = p_id for update;
  if not found then perform private.deny('אין הרשאה'); end if;
  v_mentor := public.is_group_mentor(r.group_id);
  v_home := public.can_manage_class(public.group_class(r.group_id));
  if not (v_mentor or v_home) then perform private.deny('את היציאה מאשרים המנטור.ית של הקבוצה והמחנך.ת של הכיתה'); end if;
  if r.status = 'returned' then perform private.fail('הבקשה הוחזרה לתיקון. מחכים לבקשה המתוקנת של הקבוצה'); end if;
  if r.status = 'approved' then perform private.fail('היציאה כבר אושרה'); end if;
  if r.status <> 'requested' then perform private.fail('הבקשה כבר סגורה'); end if;
  v_stand_in := v_home and not v_mentor and not private.group_has_mentor(r.group_id);
  v_as_mentor := r.mentor_approved_at is null and (v_mentor or v_stand_in);
  update public.interview_requests set
    mentor_approved_at = case when v_as_mentor then now() else mentor_approved_at end,
    mentor_approved_by = case when v_as_mentor then auth.uid() else mentor_approved_by end,
    mentor_stand_in = case when v_as_mentor then v_stand_in else mentor_stand_in end,
    homeroom_approved_at = case when v_home and homeroom_approved_at is null then now() else homeroom_approved_at end,
    homeroom_approved_by = case when v_home and homeroom_approved_at is null then auth.uid() else homeroom_approved_by end,
    updated_at = now()
    where id = p_id;
  return private.settle_exit(p_id);
end $$;

-- החזרה לתיקון: המנטור.ית או המחנך.ת, עם הערה. אישורי הצוות מתבטלים; הקבוצה מתקנת ושולחת שוב.
create or replace function public.return_exit(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_note text := btrim(coalesce(p_note, ''));
begin
  select * into r from public.interview_requests where id = p_id for update;
  if not found or not (public.is_group_mentor(r.group_id) or public.can_manage_class(public.group_class(r.group_id))) then
    perform private.deny('אין הרשאה');
  end if;
  if r.status not in ('requested', 'approved') then perform private.fail('אפשר להחזיר רק בקשה שמחכה לאישור או שאושרה'); end if;
  if v_note = '' then perform private.fail('כשמחזירים בקשה צריך לכתוב הערה: מה לתקן'); end if;
  if char_length(v_note) > 1000 then perform private.fail('ההערה עד 1000 תווים'); end if;
  update public.interview_requests set
    status = 'returned', decision_note = v_note, decided_by = auth.uid(), decided_at = now(),
    mentor_approved_at = null, mentor_approved_by = null, mentor_stand_in = false,
    homeroom_approved_at = null, homeroom_approved_by = null, updated_at = now()
    where id = p_id;
end $$;

-- ---------- המחנך.ת (ממשק קודם, נשמר): אישור, החזרה, התקיימה, בוטלה ----------
-- 'approved' = אישור המחנך.ת (approve_exit); 'returned' = return_exit. "התקיימה" — רק אחרי שלושת האישורים.
create or replace function public.decide_interview(p_id uuid, p_status text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_note text := btrim(coalesce(p_note, ''));
begin
  select * into r from public.interview_requests where id = p_id for update;
  if not found or not public.can_manage_class(public.group_class(r.group_id)) then perform private.deny('אין הרשאה'); end if;
  if p_status is null or p_status not in ('approved', 'returned', 'done', 'cancelled') then perform private.fail('סטטוס לא תקין'); end if;
  if p_status = 'approved' then perform public.approve_exit(p_id); return; end if;
  if p_status = 'returned' then perform public.return_exit(p_id, v_note); return; end if;
  if p_status = 'done' and r.status <> 'approved' then perform private.fail('אפשר לסמן שהיציאה התקיימה רק אחרי שלושת האישורים'); end if;
  if p_status = 'cancelled' and r.status in ('done', 'cancelled') then perform private.fail('הבקשה כבר סגורה'); end if;
  if char_length(v_note) > 1000 then perform private.fail('ההערה עד 1000 תווים'); end if;
  update public.interview_requests set status = p_status, decision_note = v_note, decided_by = auth.uid(), decided_at = now(), updated_at = now()
    where id = p_id;
end $$;

-- ---------- היציאות לצוות ----------
-- p_group: עמוד קבוצה (הצוות של הקבוצה) · p_class: לשונית "יציאות" של הכיתה (המחנך.ת, הרכזת)
-- בלי שניהם: הקבוצות שהמנטור.ית שמחובר.ת משובצ.ת אליהן עכשיו ("הזוגות שלי").
-- כל שורה: כל עמודות הבקשה (בלי מזהי משתמשים), שמות המאשרים, הקבוצה, המנטור.ית הנוכחי.ת (ריק = אין),
-- ומה מותר לי: i_mentor (אני המנטור.ית של הקבוצה), i_manage (אני המחנך.ת או הרכזת).
create or replace function public.exit_requests(p_class uuid default null, p_group uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_mentor uuid := public.my_mentor_id();
begin
  if p_group is not null then
    if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  elsif p_class is not null then
    if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  elsif v_mentor is null then
    perform private.deny('רק למנטורים.ות');
  end if;
  return (
    select coalesce(jsonb_agg(
      (to_jsonb(i) - 'created_by' - 'decided_by' - 'mentor_approved_by' - 'homeroom_approved_by') || jsonb_build_object(
        'class_id', g.class_id, 'class_name', c.name, 'program', c.program, 'members', private.members_json(g.id),
        'mentor_name', (select m.full_name from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = g.id and a.active),
        'mentor_approved_name', (select full_name from public.staff where user_id = i.mentor_approved_by),
        'homeroom_approved_name', (select full_name from public.staff where user_id = i.homeroom_approved_by),
        'decided_name', (select full_name from public.staff where user_id = i.decided_by),
        'i_mentor', public.is_group_mentor(g.id),
        'i_manage', public.can_manage_class(g.class_id))
      order by i.created_at desc), '[]'::jsonb)
    from public.interview_requests i
    join public.groups g on g.id = i.group_id
    join public.classes c on c.id = g.class_id
    where case
      when p_group is not null then i.group_id = p_group
      when p_class is not null then g.class_id = p_class and g.semester_id = v_sem
      else g.semester_id = v_sem and exists (select 1 from public.assignments a where a.group_id = g.id and a.active and a.mentor_id = v_mentor)
    end);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_11=`-- רפלקציה אישית בסוף המחצית (נעמה, 9.12): "את הרפלקציה תכניס לאתר ושהמנטורים, מחנכים ואני נוכל לראות.
-- שאני והמחנכים.ות יוכלו לראות תכלול של כולם."
--   1. שאלון אחד לכל נער.ה בכל סמסטר (docs/reflection-semester-a.md). השאלות עצמן בתוכן (src/content/semester-reflection.js);
--      כאן רק מה שהמסד צריך כדי לבדוק שליחה: מפתחות שאלות החובה (בדיקה ב-tests/semester-reflection.test.js שהם זהים לתוכן).
--   2. מי רואה: הנער.ה (גם את הטיוטה). אחרי השליחה — גם המנטור.ית של הקבוצה, המחנך.ת של הכיתה והרכזת:
--      אותו כלל כמו ברפלקציה היומית (public.can_read_reflection). בן.ת הזוג לא רואה. טיוטה שלא נשלחה — רק הנער.ה.
--      שאלות 17–21 (הצוות המלווה) גלויות גם למנטור.ית, כמו שנעמה ביקשה.
--   3. אחרי השליחה אי אפשר לשנות.
--   4. לתכלול הרפלקציה היומית: ימי הבלוק והימים בלי בלוק של כל כיתה (class_reflection_calendar).

create table public.semester_reflections (
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, semester_id)
);
alter table public.semester_reflections enable row level security;
create policy semester_reflections_select on public.semester_reflections for select to authenticated
  using (user_id = auth.uid() or (submitted_at is not null and public.can_read_reflection(user_id, semester_id)));
revoke all on public.semester_reflections from anon, authenticated;
grant select on public.semester_reflections to authenticated;
grant select, insert, update, delete on public.semester_reflections to service_role;

-- ---------- עזרים ----------
-- שאלות החובה (לפי המספור במסמך; 1–2, שם וכיתה, מגיעים מהפרופיל). 6 ו-24 — רשות.
create or replace function private.semester_reflection_required() returns text[]
language sql immutable set search_path = '' as $$
  select array['q3', 'q4', 'q5', 'q7', 'q8', 'q9', 'q10', 'q11', 'q12', 'q13', 'q14', 'q15', 'q16',
               'q17', 'q18', 'q19', 'q20', 'q21', 'q22', 'q23']
$$;

-- תשובה מלאה: טקסט לא ריק, או רשימה (תיבות סימון) לא ריקה
create or replace function private.sr_filled(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case jsonb_typeof(v) when 'string' then btrim(v #>> '{}') <> '' when 'array' then jsonb_array_length(v) > 0 else false end
$$;

-- מבנה: { q3: ['a', 'other'], q3_other: 'טקסט', q4: 'טקסט', ... } — טקסט או רשימת ערכים קצרים
create or replace function private.semester_reflection_check(a jsonb) returns void
language plpgsql set search_path = '' as $$
declare k text; v jsonb;
begin
  if a is null or jsonb_typeof(a) <> 'object' then perform private.fail('התשובות לא נשמרו: מבנה לא תקין'); end if;
  if length(a::text) > 40000 then perform private.fail('התשובות ארוכות מדי'); end if;
  for k, v in select e.key, e.value from jsonb_each(a) e loop
    if k !~ '^q[0-9]{1,2}(_other)?$' then perform private.fail('התשובות לא נשמרו: שאלה לא מוכרת'); end if;
    if jsonb_typeof(v) = 'string' then
      if length(v #>> '{}') > 4000 then perform private.fail('תשובה אחת ארוכה מדי (עד 4000 תווים)'); end if;
    elsif jsonb_typeof(v) = 'array' then
      if jsonb_array_length(v) > 20 or exists (select 1 from jsonb_array_elements(v) x where jsonb_typeof(x) <> 'string' or length(x #>> '{}') > 40) then
        perform private.fail('התשובות לא נשמרו: מבנה לא תקין');
      end if;
    else
      perform private.fail('התשובות לא נשמרו: מבנה לא תקין');
    end if;
  end loop;
end $$;

-- רק נער.ה בכיתה, בסמסטר פעיל
create or replace function private.semester_reflection_student() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if auth.uid() is null or public.my_class() is null or public.is_staff() then perform private.deny('את הרפלקציה כותבים נערים.ות, אחרי ההצטרפות לכיתה'); end if;
  if v_sem is null then perform private.fail('אין סמסטר פעיל'); end if;
  return v_sem;
end $$;

revoke all on function private.semester_reflection_required() from public;
revoke all on function private.sr_filled(jsonb) from public;
revoke all on function private.semester_reflection_check(jsonb) from public;
revoke all on function private.semester_reflection_student() from public;

-- ---------- הנער.ה ----------
-- טיוטה (שמירה אוטומטית): כל התשובות בכל פעם. אחרי השליחה — נעול.
create or replace function public.save_semester_reflection(p_answers jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := private.semester_reflection_student(); v_at timestamptz;
begin
  perform private.semester_reflection_check(p_answers);
  insert into public.semester_reflections as r (user_id, semester_id, answers, updated_at)
    values (auth.uid(), v_sem, p_answers, now())
    on conflict (user_id, semester_id) do update set answers = excluded.answers, updated_at = now() where r.submitted_at is null
    returning r.updated_at into v_at;
  if v_at is null then perform private.fail('הרפלקציה כבר נשלחה, ואחרי השליחה אי אפשר לשנות אותה'); end if;
  return v_at;
end $$;

-- שליחה: שומרים ושולחים בבת אחת (כך שטיוטה שעוד בדרך לא תדרוס). כל שאלות החובה, ו"אחר" — עם מה.
create or replace function public.submit_semester_reflection(p_answers jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := private.semester_reflection_student(); v_missing int; v_at timestamptz;
begin
  perform private.semester_reflection_check(p_answers);
  select count(*) into v_missing from unnest(private.semester_reflection_required()) k where not private.sr_filled(p_answers -> k);
  if v_missing > 0 then
    perform private.fail(case when v_missing = 1 then 'חסרה תשובה לשאלת חובה אחת. השלימו ושלחו שוב.'
                              else format('חסרות תשובות ל-%s שאלות חובה. השלימו ושלחו שוב.', v_missing) end);
  end if;
  if exists (select 1 from jsonb_each(p_answers) e
             where e.key ~ '^q[0-9]{1,2}$'
               and (e.value = '"other"'::jsonb or (jsonb_typeof(e.value) = 'array' and e.value @> '["other"]'::jsonb))
               and not private.sr_filled(p_answers -> (e.key || '_other'))) then
    perform private.fail('בחרת "אחר:" — כתבו גם מה.');
  end if;
  insert into public.semester_reflections as r (user_id, semester_id, answers, submitted_at, updated_at)
    values (auth.uid(), v_sem, p_answers, now(), now())
    on conflict (user_id, semester_id) do update set answers = excluded.answers, submitted_at = now(), updated_at = now() where r.submitted_at is null
    returning r.submitted_at into v_at;
  if v_at is null then perform private.fail('הרפלקציה כבר נשלחה'); end if;
  return v_at;
end $$;

-- התשובות שלי, ומתי השאלון "נפתח" בדף הבית: ביום היעד של פסקת ההסבר (השלב שלפני האחרון) לכיתה שלי;
-- בלי תאריך כזה — ביום היעד של שלב הרפלקציה. בלי שניהם — לא נפתח לבד (הקישור בשלב הרפלקציה תמיד שם).
create or replace function public.my_semester_reflection() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := private.semester_reflection_student(); v_class uuid := public.my_class();
begin
  return jsonb_build_object(
    'semester_name', (select name from public.semesters where id = v_sem),
    -- נפתח ביום היעד של פסקת ההסבר (שלב 9); במסלול אחר ("העסק שלנו") — ביום היעד של השלב שלפני האחרון במסלול של הכיתה
    'opens_on', coalesce(
      (select private.due_on(s.id, v_class) from public.stages s join public.classes c on c.id = v_class and c.program = s.program
        where s.semester_id = v_sem and s.kind = 'stage' and s.slug = 'explain'),
      (select private.due_on(s.id, v_class) from public.stages s join public.classes c on c.id = v_class and c.program = s.program
        where s.semester_id = v_sem and s.kind = 'stage' and s.slug = 'reflection'),
      (select private.due_on(s.id, v_class) from public.stages s join public.classes c on c.id = v_class and c.program = s.program
        where s.semester_id = v_sem and s.kind = 'stage' order by s.position desc offset 1 limit 1)),
    'answers', coalesce((select r.answers from public.semester_reflections r where r.user_id = auth.uid() and r.semester_id = v_sem), '{}'::jsonb),
    'submitted_at', (select r.submitted_at from public.semester_reflections r where r.user_id = auth.uid() and r.semester_id = v_sem),
    'updated_at', (select r.updated_at from public.semester_reflections r where r.user_id = auth.uid() and r.semester_id = v_sem)
  );
end $$;

-- ---------- הצוות ----------
-- נער.ה אחד.ת: מצב השאלון, והתשובות רק אם נשלח
create or replace function private.semester_reflection_json(u uuid, sem uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'status', case when r.submitted_at is not null then 'submitted' when r.user_id is not null then 'draft' else 'none' end,
    'submitted_at', r.submitted_at,
    'answers', case when r.submitted_at is not null then r.answers end)
  from (select 1) x left join public.semester_reflections r on r.user_id = u and r.semester_id = sem
$$;
revoke all on function private.semester_reflection_json(uuid, uuid) from public;

-- המנטור.ית של הקבוצה, המחנך.ת של הכיתה והרכזת: חברי.ות הקבוצה
create or replace function public.group_semester_reflections(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name)
            || private.semester_reflection_json(gm.user_id, gm.semester_id) order by gm.joined_at, p.full_name), '[]'::jsonb)
          from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = p_group);
end $$;

-- תכלול: המחנך.ת — הכיתה שלו.ה; הרכזת — כל כיתה, או כל השכבה (p_class ריק). עם שם המנטור.ית, לשאלות על הליווי.
create or replace function public.class_semester_reflections(p_class uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if p_class is null and not public.is_admin() then perform private.deny('רק הרכזת רואה את כל השכבה'); end if;
  if p_class is not null and not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'class_id', p.class_id, 'class_name', c.name,
            'group_id', gm.group_id,
            'mentor_name', (select m.full_name from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = gm.group_id and a.active))
            || private.semester_reflection_json(p.user_id, v_sem) order by c.name, p.full_name), '[]'::jsonb)
          from public.profiles p
          join public.classes c on c.id = p.class_id
          left join public.group_members gm on gm.user_id = p.user_id and gm.semester_id = v_sem
          where (p_class is null or p.class_id = p_class)
            and not exists (select 1 from public.staff s where s.user_id = p.user_id));
end $$;

-- ימי הפרויקט לתכלול הרפלקציה היומית: לכל כיתה — הבלוקים, והימים המיוחדים (לכל השכבה או לכיתה).
-- השורות של הימים המיוחדים עוברות עם כל העמודות (to_jsonb), כדי שעמודה חדשה (למשל has_block) תגיע בלי לכתוב מחדש.
create or replace function public.class_reflection_calendar(p_class uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if p_class is null and not public.is_admin() then perform private.deny('רק הרכזת רואה את כל השכבה'); end if;
  if p_class is not null and not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return jsonb_build_object(
    'semester', (select jsonb_build_object('name', s.name, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'project_blocks', s.project_blocks, 'periods', s.periods)
                 from public.semesters s where s.id = v_sem),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
                  'blocks', (select coalesce(jsonb_agg(jsonb_build_object('weekday', b.weekday, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'label', b.label)
                               order by b.weekday, b.starts_at), '[]'::jsonb)
                             from public.class_blocks b where b.class_id = c.id and b.semester_id = v_sem),
                  'days_off', (select coalesce(jsonb_agg(to_jsonb(o) - 'id' - 'semester_id' - 'class_id' order by o.on_date), '[]'::jsonb)
                               from public.block_days_off o where o.semester_id = v_sem and (o.class_id is null or o.class_id = c.id)))
                order by c.name), '[]'::jsonb)
                from public.classes c where p_class is null or c.id = p_class)
  );
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_12=`-- מחוון לכל מסלול (נעמה, 9.12: "כן" למחוון נפרד ל"העסק שלנו"). המחוון הכולל נכתב לפרויקט החקר; לט2 — מחוון משלה.
--   1. לכל קריטריון מסלול: 'research' (ברירת המחדל — כל מה שכבר קיים) או 'business'. המיקום ייחודי בתוך המסלול.
--   2. הקבוצה (group_detail) וההערכה של הכיתה (class_grades) מקבלות רק את הקריטריונים של המסלול של הכיתה.
--   3. ציון נשמר רק לקריטריון מהמסלול של הקבוצה. אחרי שיש ציונים — אי אפשר להעביר קריטריון למסלול אחר.

alter table public.rubric_criteria add column program text not null default 'research' check (program in ('research', 'business'));
alter table public.rubric_criteria drop constraint rubric_criteria_semester_id_position_key;
alter table public.rubric_criteria add constraint rubric_criteria_semester_program_position_key unique (semester_id, program, position);

-- רק הקריטריונים של המסלול (מערך JSON של קריטריונים עם id), ורק הציונים שלהם
create or replace function private.only_program_criteria(p_criteria jsonb, p_program text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(t.e order by t.ord), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_criteria, '[]'::jsonb)) with ordinality as t(e, ord)
  join public.rubric_criteria c on c.id = (t.e ->> 'id')::uuid
  where c.program = p_program
$$;
create or replace function private.only_program_scores(p_scores jsonb, p_program text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(t.e order by t.ord), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_scores, '[]'::jsonb)) with ordinality as t(e, ord)
  join public.rubric_criteria c on c.id = (t.e ->> 'criterion_id')::uuid
  where c.program = p_program
$$;

-- ---------- קריאה ----------
-- המעטפת של group_detail (מ-programs) מסננת עכשיו גם את המחוון
create or replace function public.group_detail(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.group_detail_all(p_group); v_program text := private.group_program(p_group);
begin
  v := jsonb_set(v, '{stages}', private.only_program(v -> 'stages', v_program));
  if v ? 'rubric' then
    v := jsonb_set(v, '{rubric,criteria}', private.only_program_criteria(v -> 'rubric' -> 'criteria', v_program));
    v := jsonb_set(v, '{rubric,scores}', private.only_program_scores(v -> 'rubric' -> 'scores', v_program));
  end if;
  return v || jsonb_build_object('program', v_program);
end $$;

alter function public.class_grades(uuid) set schema private;
alter function private.class_grades(uuid) rename to class_grades_all;
create or replace function public.class_grades(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := private.class_grades_all(p_class); v_program text := (select program from public.classes where id = p_class);
begin
  v := jsonb_set(v, '{criteria}', private.only_program_criteria(v -> 'criteria', v_program));
  v := jsonb_set(v, '{scores}', private.only_program_scores(v -> 'scores', v_program));
  return jsonb_set(v, '{class,program}', to_jsonb(v_program));
end $$;

-- המחוון לעריכה (מנהלת): כל הקריטריונים, עם המסלול
create or replace function public.rubric() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'position', c.position, 'title', c.title, 'description', c.description, 'applies_to', c.applies_to,
           'max_score', c.max_score, 'weight', c.weight, 'levels', c.levels, 'program', c.program,
           'scored', exists (select 1 from public.rubric_scores where criterion_id = c.id)) order by c.program desc, c.position), '[]'::jsonb)
  from public.rubric_criteria c where c.semester_id = public.active_semester()
$$;

-- ---------- כתיבה ----------
drop function public.save_criterion(text, text, numeric, numeric, text, jsonb, int, uuid);
create or replace function public.save_criterion(p_title text, p_applies_to text, p_max_score numeric default 4, p_weight numeric default 1,
                                                 p_description text default '', p_levels jsonb default '[]'::jsonb, p_position int default null, p_id uuid default null,
                                                 p_program text default 'research')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_id uuid; v_pos int; v_scored boolean;
begin
  if not public.is_admin() then perform private.deny('רק המנהלת עורכת את המחוון'); end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 120 then perform private.fail('חסרה כותרת לקריטריון'); end if;
  if p_applies_to is null or p_applies_to not in ('group', 'student') then perform private.fail('קריטריון קבוצתי או אישי'); end if;
  if p_max_score is null or p_max_score <= 0 or p_max_score > 100 then perform private.fail('ציון מקסימלי בין 1 ל-100'); end if;
  if p_weight is null or p_weight <= 0 or p_weight > 100 then perform private.fail('משקל חיובי עד 100'); end if;
  if p_levels is null or jsonb_typeof(p_levels) <> 'array' then perform private.fail('רמות המחוון לא תקינות'); end if;
  if p_program is null or p_program not in ('research', 'business') then perform private.fail('מסלול לא מוכר'); end if;
  if p_id is null then
    v_pos := coalesce(p_position, (select coalesce(max(position), 0) + 1 from public.rubric_criteria where semester_id = v_sem and program = p_program));
    insert into public.rubric_criteria (semester_id, program, position, title, description, applies_to, max_score, weight, levels)
      values (v_sem, p_program, v_pos, btrim(p_title), btrim(coalesce(p_description, '')), p_applies_to, p_max_score, p_weight, p_levels) returning id into v_id;
  else
    v_scored := exists (select 1 from public.rubric_scores where criterion_id = p_id);
    -- אחרי שיש ציונים לא משנים קבוצתי↔אישי ולא מעבירים למסלול אחר (הציונים הקיימים לא יתאימו)
    if v_scored and (select applies_to from public.rubric_criteria where id = p_id) <> p_applies_to then
      perform private.fail('כבר יש ציונים לקריטריון הזה; אי אפשר להפוך אותו מקבוצתי לאישי או להפך');
    end if;
    if v_scored and (select program from public.rubric_criteria where id = p_id) <> p_program then
      perform private.fail('כבר יש ציונים לקריטריון הזה; אי אפשר להעביר אותו למסלול אחר');
    end if;
    update public.rubric_criteria set title = btrim(p_title), description = btrim(coalesce(p_description, '')), applies_to = p_applies_to,
      max_score = p_max_score, weight = p_weight, levels = p_levels, program = p_program,
      position = coalesce(p_position, case when program = p_program then position
                                           else (select coalesce(max(position), 0) + 1 from public.rubric_criteria where semester_id = v_sem and program = p_program) end)
      where id = p_id and semester_id = v_sem returning id into v_id;
    if v_id is null then perform private.fail('הקריטריון לא נמצא'); end if;
  end if;
  return v_id;
exception when unique_violation then
  perform private.fail('כבר יש קריטריון במיקום הזה');
  return null;
end $$;

-- ציון רק לקריטריון מהמסלול של הקבוצה
create or replace function public.save_score(p_criterion uuid, p_group uuid, p_score numeric, p_student uuid default null, p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  select * into c from public.rubric_criteria where id = p_criterion;
  if not found or c.semester_id <> (select semester_id from public.groups where id = p_group) then perform private.fail('הקריטריון לא נמצא'); end if;
  if c.program <> private.group_program(p_group) then perform private.fail('הקריטריון הזה לא שייך למסלול של הכיתה'); end if;
  if c.applies_to = 'group' and p_student is not null then perform private.fail('זה קריטריון קבוצתי'); end if;
  if c.applies_to = 'student' and (p_student is null or not exists (
       select 1 from public.group_members where group_id = p_group and user_id = p_student)) then
    perform private.fail('הנער.ה לא בקבוצה הזאת');
  end if;
  if p_score is null or p_score < 0 or p_score > c.max_score then perform private.fail('הציון מחוץ לטווח של הקריטריון'); end if;
  insert into public.rubric_scores (criterion_id, group_id, student_id, scorer_id, score, comment, updated_at)
    values (p_criterion, p_group, p_student, auth.uid(), p_score, btrim(coalesce(p_comment, '')), now())
  on conflict (criterion_id, group_id, student_id, scorer_id) do update set
    score = excluded.score, comment = excluded.comment, updated_at = now();
end $$;

-- הגרסה שעברה ל-private לא נגישה ישירות
revoke all on all functions in schema private from public, anon, authenticated;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_13=`-- חומרים לצוות: עוד שלושה סוגים — מערך שיעור (lesson), דף לנערים.ות (handout) ופוסטר (poster).
-- בשביל שיעורי ההכנה (נעמה, 9.12). התוכן — ב-src/content/materials-prep.js, ונכנס למסד
-- מ-supabase/seed/staff-materials.sql (באתר האמיתי: להריץ אותו שוב אחרי המיגרציה הזו).

alter table public.materials drop constraint materials_kind_check;
alter table public.materials add constraint materials_kind_check
  check (kind in ('workbook', 'exam', 'lesson', 'handout', 'poster'));

do $$
declare f record;
begin
  -- פרויקט Supabase משותף עם "המרחב שלי": לא נוגעים בפונקציות hub_* ובפונקציות של הרחבות
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_14=`-- יציאות מבית הספר — ההחלטות של נעמה אחרי בדיקת Mini-Naama (9.12):
-- 1. ראיון בטלפון, בווידאו או אחרי הלימודים לא צריך בקשת יציאה. רק יציאה מבית הספר בשעות הלימודים (mode = 'outing')
--    צריכה את שלושת האישורים. ביקור (kind = 'visit') הוא תמיד יציאה.
--    ראיון שהוא לא יציאה נרשם כמו בקשה (מי, מתי, איפה), ומסומן מיד "אושר": אין מה לאשר.
-- 2. את השחרורון בודק.ת המחנך.ת: אישור המחנך.ת (או הרכזת) רושם גם שבקשת ההורים נמצאת בשחרורון (parent_approval).
--    הסימון של הקבוצה ("ההורים מילאו") נשאר: הוא אומר למחנך.ת שאפשר לבדוק.
-- 3. הקבוצה משנה פרטים (לאן, מה, מתי, איפה, קשר, סוג) — גם סימון ההורים מתבטל, כי צריך לעדכן גם את הבקשה בשחרורון.

alter table public.interview_requests
  add column mode text not null default 'outing' check (mode in ('outing', 'remote', 'after_school'));
alter table public.interview_requests add constraint interview_requests_visit_outing check (kind <> 'visit' or mode = 'outing');
alter table public.interview_requests drop constraint interview_requests_three_approvals;
alter table public.interview_requests add constraint interview_requests_three_approvals
  check (status <> 'approved' or mode <> 'outing'
         or (parent_approval and mentor_approved_at is not null and homeroom_approved_at is not null));

-- בקשה פתוחה: approved כשאין צורך באישורים (לא יציאה) או כששלושת האישורים שם; אחרת requested
create or replace function private.settle_exit(p_id uuid) returns text
language sql security definer set search_path = '' as $$
  update public.interview_requests set
    status = case when mode <> 'outing'
                    or (parent_approval and mentor_approved_at is not null and homeroom_approved_at is not null)
                  then 'approved' else 'requested' end,
    updated_at = now()
  where id = p_id and status in ('requested', 'approved')
  returning status
$$;
revoke all on function private.settle_exit(uuid) from public;

-- ---------- הקבוצה: בקשה חדשה או תיקון (עכשיו עם p_mode) ----------
drop function public.save_interview(text, text, text, timestamptz, text, boolean, uuid, text);
create or replace function public.save_interview(p_expert_name text, p_expert_role text default '', p_contact text default '',
                                                 p_planned_at timestamptz default null, p_place text default '',
                                                 p_parent_approval boolean default false, p_id uuid default null,
                                                 p_kind text default 'interview', p_mode text default 'outing')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid := private.my_group(); r record; v_id uuid; v_changed boolean;
  v_kind text := coalesce(p_kind, 'interview');
  v_mode text := case when coalesce(p_kind, 'interview') = 'visit' then 'outing' else coalesce(p_mode, 'outing') end;
  v_name text := btrim(coalesce(p_expert_name, ''));
  v_role text := btrim(coalesce(p_expert_role, ''));
  v_contact text := btrim(coalesce(p_contact, ''));
  v_place text := btrim(coalesce(p_place, ''));
  v_parents boolean;
begin
  if v_group is null then perform private.fail('אין לך עדיין קבוצה'); end if;
  if v_kind not in ('interview', 'visit') then perform private.fail('סוג יציאה לא מוכר'); end if;
  if v_mode not in ('outing', 'remote', 'after_school') then perform private.fail('לא ברור איך ומתי הראיון'); end if;
  if char_length(v_name) not between 1 and 120 then
    perform private.fail(case when v_kind = 'visit' then 'חסר לאן יוצאים (עד 120 תווים)' else 'חסר שם המרואיין.ת (עד 120 תווים)' end);
  end if;
  if greatest(char_length(v_role), char_length(v_contact), char_length(v_place)) > 200 then perform private.fail('אחד הפרטים ארוך מדי (עד 200 תווים)'); end if;
  -- סימון ההורים — רק ביציאה
  v_parents := v_mode = 'outing' and coalesce(p_parent_approval, false);
  if p_id is null then
    insert into public.interview_requests (group_id, kind, mode, expert_name, expert_role, contact, planned_at, place, parent_approval, created_by)
      values (v_group, v_kind, v_mode, v_name, v_role, v_contact, p_planned_at, v_place, v_parents, auth.uid())
      returning id into v_id;
    perform private.settle_exit(v_id);
  else
    select * into r from public.interview_requests where id = p_id for update;
    if not found or r.group_id <> v_group then perform private.deny('אין הרשאה'); end if;
    if r.kind <> v_kind then perform private.fail('אי אפשר להחליף את סוג הבקשה. שלחו בקשה חדשה'); end if;
    if r.status = 'cancelled' then perform private.fail('הבקשה הזאת בוטלה. אפשר לשלוח בקשה חדשה'); end if;
    if r.status = 'done' then perform private.fail('היציאה הזאת כבר התקיימה'); end if;
    -- יציאה שאושרה נעולה (פונים למחנך.ת). ראיון שלא דרש יציאה — אפשר לתקן
    if r.mode = 'outing' and r.status <> 'requested' and r.status <> 'returned' then
      perform private.fail('אחרי אישור היציאה אי אפשר לשנות את הבקשה. פנו למחנך.ת');
    end if;
    -- השעה נבחרת בדקות; שניות שנשארו מהשמירה הקודמת הן לא שינוי
    v_changed := (r.expert_name, r.expert_role, r.contact, date_trunc('minute', r.planned_at), r.place, r.mode)
      is distinct from (v_name, v_role, v_contact, date_trunc('minute', p_planned_at), v_place, v_mode);
    update public.interview_requests set
      expert_name = v_name, expert_role = v_role, contact = v_contact, planned_at = p_planned_at, place = v_place, mode = v_mode,
      -- פרטים השתנו: גם הבקשה בשחרורון צריכה עדכון, ולכן סימון ההורים מתבטל
      -- (בלי שינוי: מה שהמחנך.ת כבר בדק.ה בשחרורון לא נמחק כשהקבוצה שומרת שוב)
      parent_approval = case when v_changed then false else (v_parents or (r.homeroom_approved_at is not null and r.parent_approval)) end,
      mentor_approved_at = case when v_changed then null else mentor_approved_at end,
      mentor_approved_by = case when v_changed then null else mentor_approved_by end,
      mentor_stand_in = case when v_changed then false else mentor_stand_in end,
      homeroom_approved_at = case when v_changed then null else homeroom_approved_at end,
      homeroom_approved_by = case when v_changed then null else homeroom_approved_by end,
      status = 'requested', updated_at = now()
      where id = p_id;
    perform private.settle_exit(p_id);
    v_id := p_id;
  end if;
  perform private.touch_group(v_group);
  return v_id;
end $$;

-- ---------- הצוות: אישור לפי התפקיד ----------
-- כמו קודם, ועוד: אישור המחנך.ת (או הרכזת) רושם גם את ההורים — המחנך.ת בודק.ת בשחרורון לפני שמאשר.ת.
create or replace function public.approve_exit(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r record; v_mentor boolean; v_home boolean; v_stand_in boolean; v_as_mentor boolean;
begin
  select * into r from public.interview_requests where id = p_id for update;
  if not found then perform private.deny('אין הרשאה'); end if;
  v_mentor := public.is_group_mentor(r.group_id);
  v_home := public.can_manage_class(public.group_class(r.group_id));
  if not (v_mentor or v_home) then perform private.deny('את היציאה מאשרים המנטור.ית של הקבוצה והמחנך.ת של הכיתה'); end if;
  if r.mode <> 'outing' then perform private.fail('הראיון הזה לא דורש יציאה מבית הספר, ולכן אין מה לאשר'); end if;
  if r.status = 'returned' then perform private.fail('הבקשה הוחזרה לתיקון. מחכים לבקשה המתוקנת של הקבוצה'); end if;
  if r.status = 'approved' then perform private.fail('היציאה כבר אושרה'); end if;
  if r.status <> 'requested' then perform private.fail('הבקשה כבר סגורה'); end if;
  v_stand_in := v_home and not v_mentor and not private.group_has_mentor(r.group_id);
  v_as_mentor := r.mentor_approved_at is null and (v_mentor or v_stand_in);
  update public.interview_requests set
    mentor_approved_at = case when v_as_mentor then now() else mentor_approved_at end,
    mentor_approved_by = case when v_as_mentor then auth.uid() else mentor_approved_by end,
    mentor_stand_in = case when v_as_mentor then v_stand_in else mentor_stand_in end,
    homeroom_approved_at = case when v_home and homeroom_approved_at is null then now() else homeroom_approved_at end,
    homeroom_approved_by = case when v_home and homeroom_approved_at is null then auth.uid() else homeroom_approved_by end,
    parent_approval = case when v_home then true else parent_approval end,
    updated_at = now()
    where id = p_id;
  return private.settle_exit(p_id);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_15=`-- "שאלה גדולה" בתוך "המרחב שלי" (shaharit-student-hub): אותו מסד נתונים ואותה כניסה עם Google (נעמה, 2026-12-09:
-- "I want this to be connected to the shaharit hub website. Build it there and have it open only to the 9th graders").
-- מי נכנס.ת לפרויקט:
--   * נער.ה ששייכ.ת במרחב שלי לכיתה בשכבה ט (hub_profiles.role = 'student', hub_classes.grade = 'ט'). הכיתה בפרויקט = הכיתה באותו שם.
--   * איש.ת צוות שבטבלה staff (לפי המייל של חשבון Google), כמו קודם.
-- כל השאר: לא נוצר להם פרופיל, ולכן אף פונקציה של הפרויקט לא נותנת להם כלום (בלי פרופיל אין כיתה, קבוצה או תפקיד).
-- מחוץ למרחב שלי (הדגמה, בדיקות) הכול כמו קודם: פרופיל בכניסה הראשונה (הטריגר), וכיתה עם קוד מהמחנך.ת.
-- כללים בגלל המסד המשותף: לא נוגעים בטבלאות ובפונקציות hub_*; אין טריגר על auth.users בתוך המרחב (שגיאה בו הייתה חוסמת את כל הכניסות).

create or replace function private.in_hub() returns boolean
language sql stable security definer set search_path = '' as $$
  select to_regclass('public.hub_profiles') is not null and to_regclass('public.hub_classes') is not null
$$;

-- הכיתה בפרויקט של נער.ה משכבה ט במרחב שלי (לפי שם הכיתה), או null
create or replace function private.hub_grade9_class(p_user uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  if not private.in_hub() then return null; end if;
  select c.id into v
    from public.hub_profiles hp
    join public.hub_classes hc on hc.id = hp.class_id
    join public.classes c on c.name = hc.name
    where hp.user_id = p_user and hp.role = 'student' and hc.grade = 'ט';
  return v;
end $$;

-- נקרא בכל כניסה לפרויקט מתוך המרחב שלי, לפני me().
-- מחזיר: 'staff' / 'student' / 'not_in_project' (לא משכבה ט ולא מהצוות) / 'standalone' (לא בתוך המרחב שלי)
create or replace function public.enter_project() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_class uuid;
  v_staff boolean;
begin
  if v_uid is null then perform private.deny('צריך להתחבר'); end if;
  if not private.in_hub() then return 'standalone'; end if;

  -- השם כמו שהמרחב שלי שומר אותו (שם פרטי ואות, בשביל הפרטיות), ובלעדיו השם הפרטי מהפרופיל שם
  select lower(coalesce(u.email, '')),
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(u.raw_user_meta_data ->> 'name'), ''))
    into v_email, v_name
    from auth.users u where u.id = v_uid;
  if v_name is null then
    select nullif(btrim(hp.first_name), '') into v_name from public.hub_profiles hp where hp.user_id = v_uid;
  end if;
  v_name := left(coalesce(v_name, ''), 80);

  v_staff := exists (select 1 from public.staff s where s.email = v_email);
  if not v_staff then v_class := private.hub_grade9_class(v_uid); end if;

  if not v_staff and v_class is null then
    -- מי שכבר נכנס.ה (לדוגמה נער.ה שעבר.ה כיתה באמצע הפרויקט) נשאר.ת עם מה שיש; לכל השאר לא יוצרים כלום
    return case when exists (select 1 from public.profiles where user_id = v_uid) then 'student' else 'not_in_project' end;
  end if;

  insert into public.profiles (user_id, email, full_name) values (v_uid, v_email, v_name)
    on conflict (user_id) do nothing;

  if v_staff then
    update public.staff set user_id = v_uid where email = v_email and user_id is null;
    return 'staff';
  end if;

  update public.profiles set class_id = v_class where user_id = v_uid and class_id is null;
  return 'student';
end $$;

revoke all on all functions in schema private from public;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'  -- לא נוגעים בפונקציות של המרחב שלי
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_16=`-- ט2 ("העסק שלנו") כותבת רפלקציה פעם בשבוע (נעמה, 9.12). התכלול של הצוות סופר שבועות, ולכן צריך לדעת את המסלול של כל כיתה.

create or replace function public.class_reflection_calendar(p_class uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if p_class is null and not public.is_admin() then perform private.deny('רק הרכזת רואה את כל השכבה'); end if;
  if p_class is not null and not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return jsonb_build_object(
    'semester', (select jsonb_build_object('name', s.name, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'project_blocks', s.project_blocks, 'periods', s.periods)
                 from public.semesters s where s.id = v_sem),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'program', c.program,
                  'blocks', (select coalesce(jsonb_agg(jsonb_build_object('weekday', b.weekday, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'label', b.label)
                               order by b.weekday, b.starts_at), '[]'::jsonb)
                             from public.class_blocks b where b.class_id = c.id and b.semester_id = v_sem),
                  'days_off', (select coalesce(jsonb_agg(to_jsonb(o) - 'id' - 'semester_id' - 'class_id' order by o.on_date), '[]'::jsonb)
                               from public.block_days_off o where o.semester_id = v_sem and (o.class_id is null or o.class_id = c.id)))
                order by c.name), '[]'::jsonb)
                from public.classes c where p_class is null or c.id = p_class)
  );
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_17=`-- השאלון של סוף המחצית: את החלק "הצוות המלווה" (q17–q21) רואה רק הרכזת (נעמה, 9.12, תשובה 6 בסקירה).
-- לא המנטור.ית ולא המחנך.ת. הנער.ה רואה את כל התשובות שלו.ה (my_semester_reflection לא משתנה).
--   1. private.semester_coordinator_keys(): המפתחות של החלק (כולל "אחר"). tests/semester-reflection.test.js בודק שהם זהים לתוכן.
--   2. private.semester_reflection_json (של הצוות): בלי המפתחות האלה, אלא אם זו הרכזת.
--   3. class_semester_reflections מחזיר גם את המסלול של הכיתה (לשאלות שהניסוח שלהן שונה בט2).
--   4. הטבלה עצמה: רק הנער.ה, והרכזת אחרי השליחה, קוראים.ות שורה. שאר הצוות קורא.ת דרך הפונקציות (בלי החלק הזה).

drop policy semester_reflections_select on public.semester_reflections;
create policy semester_reflections_select on public.semester_reflections for select to authenticated
  using (user_id = auth.uid() or (submitted_at is not null and public.is_admin()));   -- טיוטה — רק הנער.ה

create or replace function private.semester_coordinator_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array['q17', 'q17_other', 'q18', 'q18_other', 'q19', 'q20', 'q21']
$$;
revoke all on function private.semester_coordinator_keys() from public;

create or replace function private.semester_reflection_json(u uuid, sem uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'status', case when r.submitted_at is not null then 'submitted' when r.user_id is not null then 'draft' else 'none' end,
    'submitted_at', r.submitted_at,
    'answers', case when r.submitted_at is not null then
      case when public.is_admin() then r.answers else r.answers - private.semester_coordinator_keys() end end)
  from (select 1) x left join public.semester_reflections r on r.user_id = u and r.semester_id = sem
$$;
revoke all on function private.semester_reflection_json(uuid, uuid) from public;

create or replace function public.class_semester_reflections(p_class uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if p_class is null and not public.is_admin() then perform private.deny('רק הרכזת רואה את כל השכבה'); end if;
  if p_class is not null and not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'class_id', p.class_id, 'class_name', c.name,
            'program', c.program, 'group_id', gm.group_id,
            'mentor_name', (select m.full_name from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = gm.group_id and a.active))
            || private.semester_reflection_json(p.user_id, v_sem) order by c.name, p.full_name), '[]'::jsonb)
          from public.profiles p
          join public.classes c on c.id = p.class_id
          left join public.group_members gm on gm.user_id = p.user_id and gm.semester_id = v_sem
          where (p_class is null or p.class_id = p_class)
            and not exists (select 1 from public.staff s where s.user_id = p.user_id));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_18=`-- שלב 4: "בדיקת הדקה" של המנטור.ית (נעמה, 9.12, "Third round" 3).
-- האתר בוחר פסקה אקראית מהמאמר שהזוג סימן באתר ומראה את הסימונים; המנטור.ית מבקש.ת מהזוג להסביר
-- ורושמ.ת "הסבירו" או "לא". רואים ורושמים רק הצוות של הקבוצה (לא הנערים.ות).
-- המאמר והסימונים עצמם — בשדות של אזור העבודה (texts.s<n>.article / .m<i> / .n<i>), בלי שינוי במסד.

create table public.article_checks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  source smallint not null check (source in (1, 2)),
  paragraph int not null check (paragraph between 0 and 500),
  result text not null check (result in ('yes', 'no')),
  checked_by uuid references auth.users (id) on delete set null,
  checked_at timestamptz not null default now()
);
create index article_checks_group on public.article_checks (group_id, checked_at desc);
alter table public.article_checks enable row level security;
create policy article_checks_select on public.article_checks for select to authenticated using (public.can_staff_group(group_id));
revoke all on public.article_checks from anon, authenticated;
grant select on public.article_checks to authenticated;
grant select, insert, update, delete on public.article_checks to service_role;

create or replace function public.save_article_check(p_group uuid, p_source int, p_paragraph int, p_result text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.can_staff_group(p_group) then perform private.deny('רק הצוות של הקבוצה רושם את בדיקת הדקה'); end if;
  if p_source is null or p_source not in (1, 2) then perform private.fail('מקור לא תקין'); end if;
  if p_paragraph is null or p_paragraph not between 0 and 500 then perform private.fail('פסקה לא תקינה'); end if;
  if p_result is null or p_result not in ('yes', 'no') then perform private.fail('בוחרים: הסבירו, או לא'); end if;
  insert into public.article_checks (group_id, source, paragraph, result, checked_by)
    values (p_group, p_source, p_paragraph, p_result, auth.uid()) returning id into v_id;
  return v_id;
end $$;

-- הבדיקות של קבוצה, מהאחרונה, עם שם מי שבדק.ה
create or replace function public.article_checks(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'source', c.source, 'paragraph', c.paragraph, 'result', c.result,
            'at', c.checked_at, 'by', coalesce(st.full_name, p.full_name, '')) order by c.checked_at desc), '[]'::jsonb)
          from public.article_checks c
          left join public.staff st on st.user_id = c.checked_by
          left join public.profiles p on p.user_id = c.checked_by
          where c.group_id = p_group);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_19=`-- יציאה מבית הספר כשהמנטור.ית של הקבוצה הוא.היא גם המחנך.ת של הכיתה (נעמה, 10.12, C1 בסקירה של 9.12):
-- "רק המורה שהיא גם המנטורית וההורים. אז צריך רק שתי אישורים" (ט2: רות).
-- המסד כבר מטפל בזה: approve_exit של אדם בשני התפקידים רושם את שני האישורים בלחיצה אחת (20261209200000_review_exits.sql).
-- כאן רק הדגל שהממשק צריך כדי להציג "שני אישורים": mentor_homeroom ב-exit_requests ובשיבוץ (assignment) של אזור העבודה.
-- הכלל כללי (לא רק ט2): בהדגמה גם זהר ואיתמר מנטורים של הכיתה שלהם.

create or replace function private.mentor_is_homeroom(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    join public.mentors m on m.id = a.mentor_id
    join public.groups gr on gr.id = a.group_id
    join public.class_homerooms ch on ch.class_id = gr.class_id and ch.staff_email = m.staff_email
    where a.group_id = g and a.active
  )
$$;
revoke all on function private.mentor_is_homeroom(uuid) from public;

-- אזור העבודה — כמו ב-20261209000000_calendar_reflections.sql, ובשיבוץ גם mentor_homeroom.
-- זו הגרסה המלאה (_all); המעטפת מ-20261111000000_programs.sql מסננת לפי המסלול של הכיתה.
create or replace function private.workspace_json_all(g uuid, editable boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare gr record;
begin
  select gg.*, c.name as class_name into gr from public.groups gg join public.classes c on c.id = gg.class_id where gg.id = g;
  return jsonb_build_object(
    'editable', editable,
    'group', jsonb_build_object('id', gr.id, 'invite_code', case when editable then gr.invite_code end, 'class_id', gr.class_id, 'class_name', gr.class_name,
      'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'me', p.user_id = auth.uid()) order by gm.joined_at, p.full_name), '[]'::jsonb)
                  from public.group_members gm join public.profiles p on p.user_id = gm.user_id where gm.group_id = g)),
    'semester', (select jsonb_build_object('name', s.name, 'topic', s.topic, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'periods', s.periods,
                   'project_blocks', s.project_blocks, 'ai_bot_name', s.ai_bot_name, 'ai_bot_url', s.ai_bot_url) from public.semesters s where s.id = gr.semester_id),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'slug', s.slug, 'kind', s.kind, 'position', s.position, 'title', s.title, 'details', s.details,
                 'needs_approval', s.needs_approval, 'due_on', private.due_on(s.id, gr.class_id),
                 'status', coalesce(su.status, 'not_started'), 'note', coalesce(su.note, ''), 'ai_summary', coalesce(su.ai_summary, ''),
                 'submitted_at', su.submitted_at, 'decided_at', su.decided_at) order by s.kind desc, s.position), '[]'::jsonb)
               from public.stages s left join public.submissions su on su.stage_id = s.id and su.group_id = g where s.semester_id = gr.semester_id),
    'fields', (select coalesce(jsonb_object_agg(f.field_key, jsonb_build_object('value', f.value, 'at', f.updated_at,
                 'by', (select full_name from public.profiles where user_id = f.updated_by))), '{}'::jsonb)
               from public.work_fields f where f.group_id = g),
    'checks', (select coalesce(jsonb_object_agg(t.task_key, jsonb_build_object('at', t.done_at, 'by', (select full_name from public.profiles where user_id = t.done_by))), '{}'::jsonb)
               from public.task_checks t where t.group_id = g and t.done),
    'question', private.question_summary(g),
    'question_history', (select coalesce(jsonb_agg(jsonb_build_object('version', v.version, 'text', v.main_question, 'subs', v.sub_questions, 'at', v.submitted_at,
                           'reviews', (select coalesce(jsonb_agg(jsonb_build_object('action', r.action, 'note', r.note, 'at', r.reviewed_at) order by r.seq), '[]'::jsonb)
                                       from public.question_reviews r where r.version_id = v.id and r.action <> 'escalated')) order by v.version desc), '[]'::jsonb)
                         from public.question_versions v where v.group_id = g),
    'interviews', (select coalesce(jsonb_agg(to_jsonb(i) - 'group_id' - 'created_by' - 'decided_by' order by i.created_at desc), '[]'::jsonb)
                   from public.interview_requests i where i.group_id = g),
    'assignment', (select jsonb_build_object('mentor_name', m.full_name, 'mentor_homeroom', private.mentor_is_homeroom(g),
                     'slot', (select jsonb_build_object('weekday', sl.weekday, 'starts_at', sl.starts_at, 'ends_at', sl.ends_at, 'active', sl.active) from public.mentor_slots sl where sl.id = a.slot_id))
                   from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = g and a.active),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('weekday', b.weekday, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'label', b.label) order by b.weekday, b.starts_at), '[]'::jsonb)
               from public.class_blocks b where b.class_id = gr.class_id and b.semester_id = gr.semester_id),
    'days_off', (select coalesce(jsonb_agg(jsonb_build_object('on_date', o.on_date, 'label', o.label, 'has_block', o.has_block) order by o.on_date), '[]'::jsonb)
                 from public.block_days_off o where o.semester_id = gr.semester_id and (o.class_id is null or o.class_id = gr.class_id)),
    'home_plans', (select coalesce(jsonb_agg(jsonb_build_object('user_id', h.user_id, 'name', p.full_name, 'me', h.user_id = auth.uid(),
                     'weekday', h.weekday, 'minutes', h.minutes, 'together', h.together) order by gm.joined_at, h.weekday), '[]'::jsonb)
                   from public.group_members gm join public.profiles p on p.user_id = gm.user_id
                   join public.home_plans h on h.user_id = gm.user_id and h.semester_id = gr.semester_id where gm.group_id = g),
    'reminders', case when editable then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'message', r.message, 'created_at', r.created_at, 'seen', r.seen_at is not null) order by r.created_at desc), '[]'::jsonb)
                   from (select * from public.reminders where group_id = g and (user_id is null or user_id = auth.uid()) order by created_at desc limit 5) r) else '[]'::jsonb end
  );
end $$;
revoke all on function private.workspace_json_all(uuid, boolean) from public;

-- בקשות היציאה לצוות — כמו ב-20261209000100_exit_approvals.sql, ועם mentor_homeroom
create or replace function public.exit_requests(p_class uuid default null, p_group uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester(); v_mentor uuid := public.my_mentor_id();
begin
  if p_group is not null then
    if not public.can_staff_group(p_group) then perform private.deny('אין הרשאה לקבוצה הזאת'); end if;
  elsif p_class is not null then
    if not public.can_manage_class(p_class) then perform private.deny('אין הרשאה לכיתה הזאת'); end if;
  elsif v_mentor is null then
    perform private.deny('רק למנטורים.ות');
  end if;
  return (
    select coalesce(jsonb_agg(
      (to_jsonb(i) - 'created_by' - 'decided_by' - 'mentor_approved_by' - 'homeroom_approved_by') || jsonb_build_object(
        'class_id', g.class_id, 'class_name', c.name, 'program', c.program, 'members', private.members_json(g.id),
        'mentor_name', (select m.full_name from public.assignments a join public.mentors m on m.id = a.mentor_id where a.group_id = g.id and a.active),
        'mentor_approved_name', (select full_name from public.staff where user_id = i.mentor_approved_by),
        'homeroom_approved_name', (select full_name from public.staff where user_id = i.homeroom_approved_by),
        'decided_name', (select full_name from public.staff where user_id = i.decided_by),
        'mentor_homeroom', private.mentor_is_homeroom(g.id),
        'i_mentor', public.is_group_mentor(g.id),
        'i_manage', public.can_manage_class(g.class_id))
      order by i.created_at desc), '[]'::jsonb)
    from public.interview_requests i
    join public.groups g on g.id = i.group_id
    join public.classes c on c.id = g.class_id
    where case
      when p_group is not null then i.group_id = p_group
      when p_class is not null then g.class_id = p_class and g.semester_id = v_sem
      else g.semester_id = v_sem and exists (select 1 from public.assignments a where a.group_id = g.id and a.active and a.mentor_id = v_mentor)
    end);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`,__vite_glob_0_20=`-- צפייה בעיני מישהו אחר (נעמה, 10.12): המנהלת רואה את האתר בדיוק כמו שמחנך.ת, מנטור.ית או נער.ה רואים אותו.
-- רק צפייה. view_as מריצה פונקציית קריאה אחת כאילו האדם שנבחר נכנס.ה לאתר:
--   1. רק מנהלת, ורק אדם שכבר נכנס.ה לאתר (יש לו.ה פרופיל או שורת צוות עם user_id).
--   2. רק פונקציות קריאה: ב-public, stable, לא של "המרחב שלי" (hub_*). פונקציות כתיבה (volatile) נדחות.
--   3. לפני הקריאה כל העסקה עוברת ל"קריאה בלבד" (transaction_read_only), כך ש-Postgres עוצר כל כתיבה,
--      גם אם פונקציה תנסה לכתוב. ההחלפה של auth.uid() (request.jwt.claim.sub) מקומית לעסקה הזו בלבד.
--   4. השאלון של סוף המחצית: טיוטה שעוד לא נשלחה גלויה רק לנער.ה, ולכן בצפייה התשובות שלה ריקות.

create or replace function public.view_as(p_user uuid, p_fn text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_oid oid;
  v_names text[];
  v_nargs int;
  v_count int;
  v_key text;
  v_i int;
  v_type text;
  v_call text := '';
  v_res jsonb;
begin
  if not public.is_admin() then raise exception 'רק המנהלת יכולה לראות את האתר בעיני מישהו אחר'; end if;
  if p_user is null or not (exists (select 1 from public.profiles where user_id = p_user)
                            or exists (select 1 from public.staff where user_id = p_user)) then
    raise exception 'האדם הזה עוד לא נכנס.ה לאתר, ולכן אין עדיין מה לראות בעיניו.ה';
  end if;
  if p_args is null then p_args := '{}'::jsonb; end if;
  if jsonb_typeof(p_args) <> 'object' then raise exception 'פרמטרים לא תקינים'; end if;

  -- הפונקציה: אחת בדיוק בשם הזה, ב-public, לא של המרחב שלי, ורק קריאה
  select count(*) into v_count from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname not like 'hub\\_%' and p.proname = p_fn and p.prokind = 'f';
  select p.oid, p.proargnames, p.pronargs into v_oid, v_names, v_nargs
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname not like 'hub\\_%' and p.proname = p_fn and p.prokind = 'f' and p.provolatile in ('s', 'i')
      and p.proname not in ('view_as', 'view_as_people');
  if p_fn is null or p_fn !~ '^[a-z_]+$' or v_count <> 1 or v_oid is null then
    raise exception 'בצפייה בעיני מישהו אחר אפשר רק להסתכל. כדי לשנות משהו, חוזרים לתצוגה שלך.';
  end if;

  -- הפרמטרים לפי השם, כל אחד בסוג שהפונקציה מצפה לו
  for v_key in select jsonb_object_keys(p_args) loop
    v_i := array_position(v_names, v_key);
    if v_key !~ '^p_[a-z_]+$' or v_i is null or v_i > v_nargs then raise exception 'פרמטר לא מוכר: %', v_key; end if;
    select format_type(u.t, null) into v_type from pg_proc p, unnest(p.proargtypes) with ordinality u(t, i)
      where p.oid = v_oid and u.i = v_i;
    v_call := v_call || case when v_call = '' then '' else ', ' end
      || case when v_type in ('jsonb', 'json') then format('%I => ($1 -> %L)::%s', v_key, v_key, v_type)
              else format('%I => ($1 ->> %L)::%s', v_key, v_key, v_type) end;
  end loop;

  perform set_config('transaction_read_only', 'on', true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute format('select to_jsonb(public.%I(%s))', p_fn, v_call) into v_res using p_args;

  if p_fn = 'my_semester_reflection' and v_res is not null and v_res ->> 'submitted_at' is null then
    v_res := v_res || jsonb_build_object('answers', '{}'::jsonb, 'draft_hidden', true);
  end if;
  return v_res;
end $$;

-- מי אפשר לראות בעיניו.ה: מחנכים.ות, מנטורים.ות ונערים.ות. user_id ריק = עוד לא נכנס.ה לאתר.
create or replace function public.view_as_people() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sem uuid := public.active_semester();
begin
  if not public.is_admin() then raise exception 'רק למנהלת'; end if;
  return jsonb_build_object(
    'homerooms', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'name', s.full_name, 'me', s.user_id = auth.uid(),
        'classes', (select jsonb_agg(c.name order by c.name) from public.class_homerooms ch join public.classes c on c.id = ch.class_id where ch.staff_email = s.email))
        order by s.full_name)
      from public.staff s where exists (select 1 from public.class_homerooms ch where ch.staff_email = s.email)), '[]'::jsonb),
    'mentors', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'name', m.full_name, 'me', s.user_id = auth.uid(), 'has_email', m.staff_email is not null)
        order by m.full_name)
      from public.mentors m left join public.staff s on s.email = m.staff_email where m.active), '[]'::jsonb),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', p.full_name, 'class', c.name, 'class_id', c.id, 'group_id', gm.group_id)
        order by c.name, p.full_name)
      from public.profiles p join public.classes c on c.id = p.class_id
      left join public.group_members gm on gm.user_id = p.user_id and gm.semester_id = v_sem
      where not exists (select 1 from public.staff s where s.user_id = p.user_id)), '[]'::jsonb)
  );
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname not like 'hub\\_%'   -- במסד משותף עם "המרחב שלי": לא נוגעים בפונקציות שלו (hub_*)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')   -- ולא בפונקציות של הרחבות
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
`;var p=Object.create,i=Object.defineProperty,c=Object.getOwnPropertyDescriptor,f=Object.getOwnPropertyNames,l$2=Object.getPrototypeOf,s$1=Object.prototype.hasOwnProperty,a=e=>{throw TypeError(e)},_$1=(e,t,I)=>t in e?i(e,t,{enumerable:!0,configurable:!0,writable:!0,value:I}):e[t]=I,d=(e,t)=>()=>(e&&(t=e(e=0)),t),D$1=(e,t)=>()=>(t||e((t={exports:{}}).exports,t),t.exports),F$1=(e,t)=>{for(var I in t)i(e,I,{get:t[I],enumerable:!0})},g$4=(e,t,I,B)=>{if(t&&typeof t=="object"||typeof t=="function")for(let tr of f(t))!s$1.call(e,tr)&&tr!==I&&i(e,tr,{get:()=>t[tr],enumerable:!(B=c(t,tr))||B.enumerable});return e},L$2=(e,t,I)=>(I=e!=null?p(l$2(e)):{},g$4(i(I,"default",{value:e,enumerable:!0}),e)),P$2=(e,t,I)=>_$1(e,typeof t!="symbol"?t+"":t,I),n=(e,t,I)=>t.has(e)||a("Cannot "+I),h$1=(e,t,I)=>(n(e,t,"read from private field"),I?I.call(e):t.get(e)),R$2=(e,t,I)=>t.has(e)?a("Cannot add the same private member more than once"):t instanceof WeakSet?t.add(e):t.set(e,I),x$2=(e,t,I,B)=>(n(e,t,"write to private field"),t.set(e,I),I),T=(e,t,I)=>(n(e,t,"access private method"),I),U$1=(e,t,I,B)=>({set _(tr){x$2(e,t,tr)},get _(){return h$1(e,t,B)}}),u$1=d(()=>{}),hn={};F$1(hn,{ABSTIME:()=>Et,ACLITEM:()=>Vt,BIT:()=>Wt,BOOL:()=>be,BPCHAR:()=>_e$1,BYTEA:()=>ge$1,CHAR:()=>gt,CID:()=>St,CIDR:()=>Tt,CIRCLE:()=>Ut,DATE:()=>He$1,FLOAT4:()=>je$1,FLOAT8:()=>Qe$1,GTSVECTOR:()=>rn,INET:()=>kt,INT2:()=>ve,INT4:()=>Ge,INT8:()=>we,INTERVAL:()=>vt,JSON:()=>Ae$1,JSONB:()=>Ye,MACADDR:()=>Ot,MACADDR8:()=>Nt,MONEY:()=>Lt,NUMERIC:()=>Qt,OID:()=>We$1,PATH:()=>Mt,PG_DEPENDENCIES:()=>en,PG_LSN:()=>Xt,PG_NDISTINCT:()=>Zt,PG_NODE_TREE:()=>Bt,POLYGON:()=>Rt,REFCURSOR:()=>_t,REGCLASS:()=>Yt,REGCONFIG:()=>sn,REGDICTIONARY:()=>an,REGNAMESPACE:()=>on,REGOPER:()=>Ht,REGOPERATOR:()=>qt,REGPROC:()=>wt,REGPROCEDURE:()=>zt,REGROLE:()=>un,REGTYPE:()=>$t,RELTIME:()=>Ct,SMGR:()=>It,TEXT:()=>F,TID:()=>At,TIME:()=>Ft,TIMESTAMP:()=>qe$1,TIMESTAMPTZ:()=>xe,TIMETZ:()=>Gt,TINTERVAL:()=>Pt,TSQUERY:()=>nn,TSVECTOR:()=>tn,TXID_SNAPSHOT:()=>Jt,UUID:()=>Kt,VARBIT:()=>jt,VARCHAR:()=>ze,XID:()=>xt,XML:()=>Dt,arrayParser:()=>yn,arraySerializer:()=>Ke$1,parseType:()=>ue,parsers:()=>ln,serializers:()=>cn,types:()=>$e});u$1();var ht=globalThis.JSON.parse,bt=globalThis.JSON.stringify,be=16,ge$1=17,gt=18,we=20,ve=21,Ge=23,wt=24,F=25,We$1=26,At=27,xt=28,St=29,Ae$1=114,Dt=142,Bt=194,It=210,Mt=602,Rt=604,Tt=650,je$1=700,Qe$1=701,Et=702,Ct=703,Pt=704,Ut=718,Nt=774,Lt=790,Ot=829,kt=869,Vt=1033,_e$1=1042,ze=1043,He$1=1082,Ft=1083,qe$1=1114,xe=1184,vt=1186,Gt=1266,Wt=1560,jt=1562,Qt=1700,_t=1790,zt=2202,Ht=2203,qt=2204,Yt=2205,$t=2206,Kt=2950,Jt=2970,Xt=3220,Zt=3361,en=3402,tn=3614,nn=3615,rn=3642,sn=3734,an=3769,Ye=3802,on=4089,un=4096,$e={string:{to:F,from:[F,ze,_e$1],serialize:e=>{if(typeof e=="string")return e;if(typeof e=="number")return e.toString();throw new Error("Invalid input for string type")},parse:e=>e},number:{to:0,from:[ve,Ge,We$1,je$1,Qe$1],serialize:e=>e.toString(),parse:e=>+e},bigint:{to:we,from:[we],serialize:e=>e.toString(),parse:e=>{let t=BigInt(e);return t<Number.MIN_SAFE_INTEGER||t>Number.MAX_SAFE_INTEGER?t:Number(t)}},json:{to:Ae$1,from:[Ae$1,Ye],serialize:e=>typeof e=="string"?e:bt(e),parse:e=>ht(e)},boolean:{to:be,from:[be],serialize:e=>{if(typeof e!="boolean")throw new Error("Invalid input for boolean type");return e?"t":"f"},parse:e=>e==="t"},date:{to:xe,from:[He$1,qe$1,xe],serialize:e=>{if(typeof e=="string")return e;if(typeof e=="number")return new Date(e).toISOString();if(e instanceof Date)return e.toISOString();throw new Error("Invalid input for date type")},parse:e=>new Date(e)},bytea:{to:ge$1,from:[ge$1],serialize:e=>{if(!(e instanceof Uint8Array))throw new Error("Invalid input for bytea type");return"\\x"+Array.from(e).map(t=>t.toString(16).padStart(2,"0")).join("")},parse:e=>{let t=e.slice(2);return Uint8Array.from({length:t.length/2},(I,B)=>parseInt(t.substring(B*2,(B+1)*2),16))}}},Se=pn($e),ln=Se.parsers,cn=Se.serializers;function ue(e,t,I){if(e===null)return null;let B=(I==null?void 0:I[t])??Se.parsers[t];return B?B(e,t):e}function pn(e){return Object.keys(e).reduce(({parsers:t,serializers:I},B)=>{let{to:tr,from:rr,serialize:ir,parse:lr}=e[B];return I[tr]=ir,I[B]=ir,t[B]=lr,Array.isArray(rr)?rr.forEach(_r=>{t[_r]=lr,I[_r]=ir}):(t[rr]=lr,I[rr]=ir),{parsers:t,serializers:I}},{parsers:{},serializers:{}})}var dn=/\\/g,fn=/"/g;function mn(e){return e.replace(dn,"\\\\").replace(fn,'\\"')}function Ke$1(e,t,I){if(Array.isArray(e)===!1)return e;if(!e.length)return"{}";let B=e[0],tr=I===1020?";":",";return Array.isArray(B)?`{${e.map(rr=>Ke$1(rr,t,I)).join(tr)}}`:`{${e.map(rr=>(rr===void 0&&(rr=null),rr===null?"null":'"'+mn(t?t(rr):rr.toString())+'"')).join(tr)}}`}var he={i:0,char:null,str:"",quoted:!1,last:0,p:null};function yn(e,t,I){return he.i=he.last=0,Je(he,e,t,I)[0]}function Je(e,t,I,B){let tr=[],rr=B===1020?";":",";for(;e.i<t.length;e.i++){if(e.char=t[e.i],e.quoted)e.char==="\\"?e.str+=t[++e.i]:e.char==='"'?(tr.push(I?I(e.str):e.str),e.str="",e.quoted=t[e.i+1]==='"',e.last=e.i+2):e.str+=e.char;else if(e.char==='"')e.quoted=!0;else if(e.char==="{")e.last=++e.i,tr.push(Je(e,t,I,B));else if(e.char==="}"){e.quoted=!1,e.last<e.i&&tr.push(I?I(t.slice(e.last,e.i)):t.slice(e.last,e.i)),e.last=e.i+1;break}else e.char===rr&&e.p!=="}"&&e.p!=='"'&&(tr.push(I?I(t.slice(e.last,e.i)):t.slice(e.last,e.i)),e.last=e.i+1);e.p=e.char}return e.last<e.i&&tr.push(I?I(t.slice(e.last,e.i+1)):t.slice(e.last,e.i+1)),tr}var wn={};F$1(wn,{parseDescribeStatementResults:()=>De,parseResults:()=>bn});u$1();function bn(e,t,I,B){let tr=[],rr={rows:[],fields:[]},ir=0,lr={...t,...I==null?void 0:I.parsers};return e.forEach(_r=>{switch(_r.name){case"rowDescription":{let dr=_r;rr.fields=dr.fields.map(fr=>({name:fr.name,dataTypeID:fr.dataTypeID}));break}case"dataRow":{if(!rr)break;let dr=_r;(I==null?void 0:I.rowMode)==="array"?rr.rows.push(dr.fields.map((fr,wr)=>ue(fr,rr.fields[wr].dataTypeID,lr))):rr.rows.push(Object.fromEntries(dr.fields.map((fr,wr)=>[rr.fields[wr].name,ue(fr,rr.fields[wr].dataTypeID,lr)])));break}case"commandComplete":{ir+=gn(_r),tr.push({...rr,affectedRows:ir,...B?{blob:B}:{}}),rr={rows:[],fields:[]};break}}}),tr.length===0&&tr.push({affectedRows:0,rows:[],fields:[]}),tr}function gn(e){let t=e.text.split(" ");switch(t[0]){case"INSERT":return parseInt(t[2],10);case"UPDATE":case"DELETE":case"COPY":return parseInt(t[1],10);default:return 0}}function De(e){let t=e.find(I=>I.name==="parameterDescription");return t?t.dataTypeIDs:[]}var Ue$1={};F$1(Ue$1,{AuthenticationCleartextPassword:()=>G$1,AuthenticationMD5Password:()=>W$1,AuthenticationOk:()=>v,AuthenticationSASL:()=>j$1,AuthenticationSASLContinue:()=>Q,AuthenticationSASLFinal:()=>_,BackendKeyDataMessage:()=>J$1,CommandCompleteMessage:()=>ee$1,CopyDataMessage:()=>z$1,CopyResponse:()=>H$2,DataRowMessage:()=>te$1,DatabaseError:()=>E,Field:()=>q$1,NoticeMessage:()=>ne,NotificationResponseMessage:()=>X,ParameterDescriptionMessage:()=>$$1,ParameterStatusMessage:()=>K$1,ReadyForQueryMessage:()=>Z$1,RowDescriptionMessage:()=>Y$1,bindComplete:()=>Ie$1,closeComplete:()=>Me,copyDone:()=>Pe$1,emptyQuery:()=>Ce,noData:()=>Re,parseComplete:()=>Be,portalSuspended:()=>Te$1,replicationStart:()=>Ee});u$1();var Be={name:"parseComplete",length:5},Ie$1={name:"bindComplete",length:5},Me={name:"closeComplete",length:5},Re={name:"noData",length:5},Te$1={name:"portalSuspended",length:5},Ee={name:"replicationStart",length:4},Ce={name:"emptyQuery",length:4},Pe$1={name:"copyDone",length:4},v=class{constructor(e){this.length=e,this.name="authenticationOk"}},G$1=class{constructor(t){this.length=t,this.name="authenticationCleartextPassword"}},W$1=class{constructor(t,I){this.length=t,this.salt=I,this.name="authenticationMD5Password"}},j$1=class{constructor(t,I){this.length=t,this.mechanisms=I,this.name="authenticationSASL"}},Q=class{constructor(e,t){this.length=e,this.data=t,this.name="authenticationSASLContinue"}},_=class{constructor(e,t){this.length=e,this.data=t,this.name="authenticationSASLFinal"}},E=class extends Error{constructor(e,t,I){super(e),this.length=t,this.name=I}},z$1=class{constructor(t,I){this.length=t,this.chunk=I,this.name="copyData"}},H$2=class{constructor(t,I,B,tr){this.length=t,this.name=I,this.binary=B,this.columnTypes=new Array(tr)}},q$1=class{constructor(t,I,B,tr,rr,ir,lr){this.name=t,this.tableID=I,this.columnID=B,this.dataTypeID=tr,this.dataTypeSize=rr,this.dataTypeModifier=ir,this.format=lr}},Y$1=class{constructor(t,I){this.length=t,this.fieldCount=I,this.name="rowDescription",this.fields=new Array(this.fieldCount)}},$$1=class{constructor(t,I){this.length=t,this.parameterCount=I,this.name="parameterDescription",this.dataTypeIDs=new Array(this.parameterCount)}},K$1=class{constructor(t,I,B){this.length=t,this.parameterName=I,this.parameterValue=B,this.name="parameterStatus"}},J$1=class{constructor(t,I,B){this.length=t,this.processID=I,this.secretKey=B,this.name="backendKeyData"}},X=class{constructor(e,t,I,B){this.length=e,this.processId=t,this.channel=I,this.payload=B,this.name="notification"}},Z$1=class{constructor(t,I){this.length=t,this.status=I,this.name="readyForQuery"}},ee$1=class{constructor(t,I){this.length=t,this.text=I,this.name="commandComplete"}},te$1=class{constructor(t,I){this.length=t,this.fields=I,this.name="dataRow",this.fieldCount=I.length}},ne=class{constructor(e,t){this.length=e,this.message=t,this.name="notice"}},zn={};F$1(zn,{Parser:()=>ye,messages:()=>Ue$1,serialize:()=>O$1});u$1();u$1();u$1();u$1();function C$1(e){let t=e.length;for(let I=e.length-1;I>=0;I--){let B=e.charCodeAt(I);B>127&&B<=2047?t++:B>2047&&B<=65535&&(t+=2),B>=56320&&B<=57343&&I--}return t}var b$1,g$3,U,ce$2,N,x$1,le,P$1,Xe,R$1=class{constructor(t=256){this.size=t,R$2(this,x$1),R$2(this,b$1),R$2(this,g$3,5),R$2(this,U,!1),R$2(this,ce$2,new TextEncoder),R$2(this,N,0),x$2(this,b$1,T(this,x$1,le).call(this,t))}addInt32(t){return T(this,x$1,P$1).call(this,4),h$1(this,b$1).setInt32(h$1(this,g$3),t,h$1(this,U)),x$2(this,g$3,h$1(this,g$3)+4),this}addInt16(t){return T(this,x$1,P$1).call(this,2),h$1(this,b$1).setInt16(h$1(this,g$3),t,h$1(this,U)),x$2(this,g$3,h$1(this,g$3)+2),this}addCString(t){return t&&this.addString(t),T(this,x$1,P$1).call(this,1),h$1(this,b$1).setUint8(h$1(this,g$3),0),U$1(this,g$3)._++,this}addString(t=""){let I=C$1(t);return T(this,x$1,P$1).call(this,I),h$1(this,ce$2).encodeInto(t,new Uint8Array(h$1(this,b$1).buffer,h$1(this,g$3))),x$2(this,g$3,h$1(this,g$3)+I),this}add(t){return T(this,x$1,P$1).call(this,t.byteLength),new Uint8Array(h$1(this,b$1).buffer).set(new Uint8Array(t),h$1(this,g$3)),x$2(this,g$3,h$1(this,g$3)+t.byteLength),this}flush(t){let I=T(this,x$1,Xe).call(this,t);return x$2(this,g$3,5),x$2(this,b$1,T(this,x$1,le).call(this,this.size)),new Uint8Array(I)}};b$1=new WeakMap,g$3=new WeakMap,U=new WeakMap,ce$2=new WeakMap,N=new WeakMap,x$1=new WeakSet,le=function(e){return new DataView(new ArrayBuffer(e))},P$1=function(e){if(h$1(this,b$1).byteLength-h$1(this,g$3)<e){let t=h$1(this,b$1).buffer,I=t.byteLength+(t.byteLength>>1)+e;x$2(this,b$1,T(this,x$1,le).call(this,I)),new Uint8Array(h$1(this,b$1).buffer).set(new Uint8Array(t))}},Xe=function(e){if(e){h$1(this,b$1).setUint8(h$1(this,N),e);let t=h$1(this,g$3)-(h$1(this,N)+1);h$1(this,b$1).setInt32(h$1(this,N)+1,t,h$1(this,U))}return h$1(this,b$1).buffer.slice(e?0:5,h$1(this,g$3))};var m=new R$1,An=e=>{m.addInt16(3).addInt16(0);for(let B of Object.keys(e))m.addCString(B).addCString(e[B]);m.addCString("client_encoding").addCString("UTF8");let t=m.addCString("").flush(),I=t.byteLength+4;return new R$1().addInt32(I).add(t).flush()},xn=()=>{let e=new DataView(new ArrayBuffer(8));return e.setInt32(0,8,!1),e.setInt32(4,80877103,!1),new Uint8Array(e.buffer)},Sn=e=>m.addCString(e).flush(112),Dn=(e,t)=>(m.addCString(e).addInt32(C$1(t)).addString(t),m.flush(112)),Bn=e=>m.addString(e).flush(112),In=e=>m.addCString(e).flush(81),Mn=[],Rn=e=>{var B,tr;let t=e.name??"";t.length>63&&(console.error("Warning! Postgres only supports 63 characters for query names."),console.error("You supplied %s (%s)",t,t.length),console.error("This can cause conflicts and silent errors executing queries"));let I=m.addCString(t).addCString(e.text).addInt16(((B=e.types)==null?void 0:B.length)??0);return(tr=e.types)==null||tr.forEach(rr=>I.addInt32(rr)),m.flush(80)},L$1=new R$1,Tn=(e,t)=>{for(let I=0;I<e.length;I++){let B=t?t(e[I],I):e[I];if(B===null)m.addInt16(0),L$1.addInt32(-1);else if(B instanceof ArrayBuffer||ArrayBuffer.isView(B)){let tr=ArrayBuffer.isView(B)?B.buffer.slice(B.byteOffset,B.byteOffset+B.byteLength):B;m.addInt16(1),L$1.addInt32(tr.byteLength),L$1.add(tr)}else m.addInt16(0),L$1.addInt32(C$1(B)),L$1.addString(B)}},En=(e={})=>{let t=e.portal??"",I=e.statement??"",B=e.binary??!1,tr=e.values??Mn,rr=tr.length;return m.addCString(t).addCString(I),m.addInt16(rr),Tn(tr,e.valueMapper),m.addInt16(rr),m.add(L$1.flush()),m.addInt16(B?1:0),m.flush(66)},Cn=new Uint8Array([69,0,0,0,9,0,0,0,0,0]),Pn=e=>{if(!e||!e.portal&&!e.rows)return Cn;let t=e.portal??"",I=e.rows??0,B=C$1(t),tr=4+B+1+4,rr=new DataView(new ArrayBuffer(1+tr));return rr.setUint8(0,69),rr.setInt32(1,tr,!1),new TextEncoder().encodeInto(t,new Uint8Array(rr.buffer,5)),rr.setUint8(B+5,0),rr.setUint32(rr.byteLength-4,I,!1),new Uint8Array(rr.buffer)},Un=(e,t)=>{let I=new DataView(new ArrayBuffer(16));return I.setInt32(0,16,!1),I.setInt16(4,1234,!1),I.setInt16(6,5678,!1),I.setInt32(8,e,!1),I.setInt32(12,t,!1),new Uint8Array(I.buffer)},Ne=(e,t)=>{let I=new R$1;return I.addCString(t),I.flush(e)},Nn=m.addCString("P").flush(68),Ln=m.addCString("S").flush(68),On=e=>e.name?Ne(68,`${e.type}${e.name??""}`):e.type==="P"?Nn:Ln,kn=e=>{let t=`${e.type}${e.name??""}`;return Ne(67,t)},Vn=e=>m.add(e).flush(100),Fn=e=>Ne(102,e),pe$1=e=>new Uint8Array([e,0,0,0,4]),vn=pe$1(72),Gn=pe$1(83),Wn=pe$1(88),jn=pe$1(99),O$1={startup:An,password:Sn,requestSsl:xn,sendSASLInitialResponseMessage:Dn,sendSCRAMClientFinalMessage:Bn,query:In,parse:Rn,bind:En,execute:Pn,describe:On,close:kn,flush:()=>vn,sync:()=>Gn,end:()=>Wn,copyData:Vn,copyDone:()=>jn,copyFail:Fn,cancel:Un};u$1();u$1();var Le={text:0,binary:1};u$1();var Qn=new ArrayBuffer(0),M,w$1,fe,me$1,re$1,de=class{constructor(e=0){R$2(this,M,new DataView(Qn)),R$2(this,w$1),R$2(this,fe,"utf-8"),R$2(this,me$1,new TextDecoder(h$1(this,fe))),R$2(this,re$1,!1),x$2(this,w$1,e)}setBuffer(e,t){x$2(this,w$1,e),x$2(this,M,new DataView(t))}int16(){let e=h$1(this,M).getInt16(h$1(this,w$1),h$1(this,re$1));return x$2(this,w$1,h$1(this,w$1)+2),e}byte(){let e=h$1(this,M).getUint8(h$1(this,w$1));return U$1(this,w$1)._++,e}int32(){let e=h$1(this,M).getInt32(h$1(this,w$1),h$1(this,re$1));return x$2(this,w$1,h$1(this,w$1)+4),e}string(e){return h$1(this,me$1).decode(this.bytes(e))}cstring(){let e=h$1(this,w$1),t=e;for(;h$1(this,M).getUint8(t++)!==0;);let I=this.string(t-e-1);return x$2(this,w$1,t),I}bytes(e){let t=h$1(this,M).buffer.slice(h$1(this,w$1),h$1(this,w$1)+e);return x$2(this,w$1,h$1(this,w$1)+e),new Uint8Array(t)}};M=new WeakMap,w$1=new WeakMap,fe=new WeakMap,me$1=new WeakMap,re$1=new WeakMap;var Oe=1,_n=4,Ze=Oe+_n,et=new ArrayBuffer(0),A,S,D,o$1,l$1,tt,nt,rt,st,it,at,ot,ke$1,ut,lt,ct,pt,dt,ft,mt,yt,Ve$1,ye=class{constructor(){R$2(this,l$1),R$2(this,A,new DataView(et)),R$2(this,S,0),R$2(this,D,0),R$2(this,o$1,new de)}parse(e,t){T(this,l$1,tt).call(this,ArrayBuffer.isView(e)?e.buffer.slice(e.byteOffset,e.byteOffset+e.byteLength):e);let I=h$1(this,D)+h$1(this,S),B=h$1(this,D);for(;B+Ze<=I;){let tr=h$1(this,A).getUint8(B),rr=h$1(this,A).getUint32(B+Oe,!1),ir=Oe+rr;if(ir+B<=I){let lr=T(this,l$1,nt).call(this,B+Ze,tr,rr,h$1(this,A).buffer);t(lr),B+=ir}else break}B===I?(x$2(this,A,new DataView(et)),x$2(this,S,0),x$2(this,D,0)):(x$2(this,S,I-B),x$2(this,D,B))}};A=new WeakMap,S=new WeakMap,D=new WeakMap,o$1=new WeakMap,l$1=new WeakSet,tt=function(e){if(h$1(this,S)>0){let t=h$1(this,S)+e.byteLength;if(t+h$1(this,D)>h$1(this,A).byteLength){let I;if(t<=h$1(this,A).byteLength&&h$1(this,D)>=h$1(this,S))I=h$1(this,A).buffer;else{let B=h$1(this,A).byteLength*2;for(;t>=B;)B*=2;I=new ArrayBuffer(B)}new Uint8Array(I).set(new Uint8Array(h$1(this,A).buffer,h$1(this,D),h$1(this,S))),x$2(this,A,new DataView(I)),x$2(this,D,0)}new Uint8Array(h$1(this,A).buffer).set(new Uint8Array(e),h$1(this,D)+h$1(this,S)),x$2(this,S,t)}else x$2(this,A,new DataView(e)),x$2(this,D,0),x$2(this,S,e.byteLength)},nt=function(e,t,I,B){switch(t){case 50:return Ie$1;case 49:return Be;case 51:return Me;case 110:return Re;case 115:return Te$1;case 99:return Pe$1;case 87:return Ee;case 73:return Ce;case 68:return T(this,l$1,dt).call(this,e,I,B);case 67:return T(this,l$1,st).call(this,e,I,B);case 90:return T(this,l$1,rt).call(this,e,I,B);case 65:return T(this,l$1,ut).call(this,e,I,B);case 82:return T(this,l$1,yt).call(this,e,I,B);case 83:return T(this,l$1,ft).call(this,e,I,B);case 75:return T(this,l$1,mt).call(this,e,I,B);case 69:return T(this,l$1,Ve$1).call(this,e,I,B,"error");case 78:return T(this,l$1,Ve$1).call(this,e,I,B,"notice");case 84:return T(this,l$1,lt).call(this,e,I,B);case 116:return T(this,l$1,pt).call(this,e,I,B);case 71:return T(this,l$1,at).call(this,e,I,B);case 72:return T(this,l$1,ot).call(this,e,I,B);case 100:return T(this,l$1,it).call(this,e,I,B);default:return new E("received invalid response: "+t.toString(16),I,"error")}},rt=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).string(1);return new Z$1(t,B)},st=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).cstring();return new ee$1(t,B)},it=function(e,t,I){let B=I.slice(e,e+(t-4));return new z$1(t,new Uint8Array(B))},at=function(e,t,I){return T(this,l$1,ke$1).call(this,e,t,I,"copyInResponse")},ot=function(e,t,I){return T(this,l$1,ke$1).call(this,e,t,I,"copyOutResponse")},ke$1=function(e,t,I,B){h$1(this,o$1).setBuffer(e,I);let tr=h$1(this,o$1).byte()!==0,rr=h$1(this,o$1).int16(),ir=new H$2(t,B,tr,rr);for(let lr=0;lr<rr;lr++)ir.columnTypes[lr]=h$1(this,o$1).int16();return ir},ut=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).int32(),tr=h$1(this,o$1).cstring(),rr=h$1(this,o$1).cstring();return new X(t,B,tr,rr)},lt=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).int16(),tr=new Y$1(t,B);for(let rr=0;rr<B;rr++)tr.fields[rr]=T(this,l$1,ct).call(this);return tr},ct=function(){let e=h$1(this,o$1).cstring(),t=h$1(this,o$1).int32(),I=h$1(this,o$1).int16(),B=h$1(this,o$1).int32(),tr=h$1(this,o$1).int16(),rr=h$1(this,o$1).int32(),ir=h$1(this,o$1).int16()===0?Le.text:Le.binary;return new q$1(e,t,I,B,tr,rr,ir)},pt=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).int16(),tr=new $$1(t,B);for(let rr=0;rr<B;rr++)tr.dataTypeIDs[rr]=h$1(this,o$1).int32();return tr},dt=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).int16(),tr=new Array(B);for(let rr=0;rr<B;rr++){let ir=h$1(this,o$1).int32();tr[rr]=ir===-1?null:h$1(this,o$1).string(ir)}return new te$1(t,tr)},ft=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).cstring(),tr=h$1(this,o$1).cstring();return new K$1(t,B,tr)},mt=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).int32(),tr=h$1(this,o$1).int32();return new J$1(t,B,tr)},yt=function(e,t,I){h$1(this,o$1).setBuffer(e,I);let B=h$1(this,o$1).int32();switch(B){case 0:return new v(t);case 3:return new G$1(t);case 5:return new W$1(t,h$1(this,o$1).bytes(4));case 10:{let tr=[];for(;;){let rr=h$1(this,o$1).cstring();if(rr.length===0)return new j$1(t,tr);tr.push(rr)}}case 11:return new Q(t,h$1(this,o$1).string(t-8));case 12:return new _(t,h$1(this,o$1).string(t-8));default:throw new Error("Unknown authenticationOk message type "+B)}},Ve$1=function(e,t,I,B){h$1(this,o$1).setBuffer(e,I);let tr={},rr=h$1(this,o$1).string(1);for(;rr!=="\0";)tr[rr]=h$1(this,o$1).cstring(),rr=h$1(this,o$1).string(1);let ir=tr.M,lr=B==="notice"?new ne(t,ir):new E(ir,t,B);return lr.severity=tr.S,lr.code=tr.C,lr.detail=tr.D,lr.hint=tr.H,lr.position=tr.P,lr.internalPosition=tr.p,lr.internalQuery=tr.q,lr.where=tr.W,lr.schema=tr.s,lr.table=tr.t,lr.column=tr.c,lr.dataType=tr.d,lr.constraint=tr.n,lr.file=tr.F,lr.line=tr.L,lr.routine=tr.R,lr};u$1();var Fe$1=typeof process=="object"&&typeof process.versions=="object"&&typeof process.versions.node=="string",se$1;async function Rr(){if(Fe$1||se$1)return;let e=new URL("/shaharit-grade9-demo/assets/postgres-CyuUVpXN.wasm",import.meta.url);se$1=fetch(e)}var k$1;async function Tr(e,t){if(t||k$1)return WebAssembly.instantiate(t||k$1,e),{instance:await WebAssembly.instantiate(t||k$1,e),module:t||k$1};let I=new URL("/shaharit-grade9-demo/assets/postgres-CyuUVpXN.wasm",import.meta.url);if(Fe$1){let B=await(await __vitePreload(async()=>{const{readFile:ir}=await import("./__vite-browser-external-BIHI7g3E.js");return{readFile:ir}},[])).readFile(I),{module:tr,instance:rr}=await WebAssembly.instantiate(B,e);return k$1=tr,{instance:rr,module:tr}}else{se$1||(se$1=fetch(I));let B=await se$1,{module:tr,instance:rr}=await WebAssembly.instantiateStreaming(B,e);return k$1=tr,{instance:rr,module:tr}}}async function Er(){let e=new URL("/shaharit-grade9-demo/assets/postgres-CkP7QCDB.data",import.meta.url);return Fe$1?(await(await __vitePreload(async()=>{const{readFile:t}=await import("./__vite-browser-external-BIHI7g3E.js");return{readFile:t}},[])).readFile(e)).buffer:(await fetch(e)).arrayBuffer()}function Nr(e){let t;return e.startsWith('"')&&e.endsWith('"')?t=e.substring(1,e.length-1):t=e.toLowerCase(),t}u$1();var o={part:"part",container:"container"};function s(e,t,...I){let B=e.length-1,tr=I.length-1;if(tr!==-1){if(tr===0){e[B]=e[B]+I[0]+t;return}e[B]=e[B]+I[0],e.push(...I.slice(1,tr)),e.push(I[tr]+t)}}function y(e,...t){let I=[e[0]];I.raw=[e.raw[0]];let B=[];for(let tr=0;tr<t.length;tr++){let rr=t[tr],ir=tr+1;if((rr==null?void 0:rr._templateType)===o.part){s(I,e[ir],rr.str),s(I.raw,e.raw[ir],rr.str);continue}if((rr==null?void 0:rr._templateType)===o.container){s(I,e[ir],...rr.strings),s(I.raw,e.raw[ir],...rr.strings.raw),B.push(...rr.values);continue}I.push(e[ir]),I.raw.push(e.raw[ir]),B.push(rr)}return{_templateType:"container",strings:I,values:B}}function g$2(e,...t){let{strings:I,values:B}=y(e,...t);return{query:[I[0],...B.flatMap((tr,rr)=>[`$${rr+1}`,I[rr+1]])].join(""),params:B}}u$1();var b,u,r,l,g$1,h,R,z=class{constructor(){R$2(this,r),this.serializers={...cn},this.parsers={...ln},R$2(this,b,!1),R$2(this,u,!1)}async _initArrayTypes({force:e=!1}={}){if(h$1(this,b)&&!e)return;x$2(this,b,!0);let t=await this.query(`
      SELECT b.oid, b.typarray
      FROM pg_catalog.pg_type a
      LEFT JOIN pg_catalog.pg_type b ON b.oid = a.typelem
      WHERE a.typcategory = 'A'
      GROUP BY b.oid, b.typarray
      ORDER BY b.oid
    `);for(let I of t.rows)this.serializers[I.typarray]=B=>Ke$1(B,this.serializers[I.oid],I.typarray),this.parsers[I.typarray]=B=>yn(B,this.parsers[I.oid],I.typarray)}async refreshArrayTypes(){await this._initArrayTypes({force:!0})}async query(e,t,I){return await this._checkReady(),await this._runExclusiveTransaction(async()=>await T(this,r,g$1).call(this,e,t,I))}async sql(e,...t){let{query:I,params:B}=g$2(e,...t);return await this.query(I,B)}async exec(e,t){return await this._checkReady(),await this._runExclusiveTransaction(async()=>await T(this,r,h).call(this,e,t))}async describeQuery(e,t){try{await T(this,r,l).call(this,O$1.parse({text:e,types:t==null?void 0:t.paramTypes}),t);let I=await T(this,r,l).call(this,O$1.describe({type:"S"}),t),B=I.messages.find(lr=>lr.name==="parameterDescription"),tr=I.messages.find(lr=>lr.name==="rowDescription"),rr=(B==null?void 0:B.dataTypeIDs.map(lr=>({dataTypeID:lr,serializer:this.serializers[lr]})))??[],ir=(tr==null?void 0:tr.fields.map(lr=>({name:lr.name,dataTypeID:lr.dataTypeID,parser:this.parsers[lr.dataTypeID]})))??[];return{queryParams:rr,resultFields:ir}}finally{await T(this,r,l).call(this,O$1.sync(),t)}}async transaction(e){return await this._checkReady(),await this._runExclusiveTransaction(async()=>{await T(this,r,h).call(this,"BEGIN"),x$2(this,u,!0);let t=!1,I=()=>{if(t)throw new Error("Transaction is closed")},B={query:async(tr,rr,ir)=>(I(),await T(this,r,g$1).call(this,tr,rr,ir)),sql:async(tr,...rr)=>{let{query:ir,params:lr}=g$2(tr,...rr);return await T(this,r,g$1).call(this,ir,lr)},exec:async(tr,rr)=>(I(),await T(this,r,h).call(this,tr,rr)),rollback:async()=>{I(),await T(this,r,h).call(this,"ROLLBACK"),t=!0},get closed(){return t}};try{let tr=await e(B);return t||(t=!0,await T(this,r,h).call(this,"COMMIT")),x$2(this,u,!1),tr}catch(tr){throw t||await T(this,r,h).call(this,"ROLLBACK"),x$2(this,u,!1),tr}})}async runExclusive(e){return await this._runExclusiveQuery(e)}};b=new WeakMap,u=new WeakMap,r=new WeakSet,l=async function(e,t={}){return await this.execProtocol(e,{...t,syncToFs:!1})},g$1=async function(e,t=[],I){return await this._runExclusiveQuery(async()=>{T(this,r,R).call(this,"runQuery",e,t,I),await this._handleBlob(I==null?void 0:I.blob);let B;try{let{messages:rr}=await T(this,r,l).call(this,O$1.parse({text:e,types:I==null?void 0:I.paramTypes}),I),ir=De((await T(this,r,l).call(this,O$1.describe({type:"S"}),I)).messages),lr=t.map((_r,dr)=>{var xr;let fr=ir[dr];if(_r==null)return null;let wr=((xr=I==null?void 0:I.serializers)==null?void 0:xr[fr])??this.serializers[fr];return wr?wr(_r):_r.toString()});B=[...rr,...(await T(this,r,l).call(this,O$1.bind({values:lr}),I)).messages,...(await T(this,r,l).call(this,O$1.describe({type:"P"}),I)).messages,...(await T(this,r,l).call(this,O$1.execute({}),I)).messages]}finally{await T(this,r,l).call(this,O$1.sync(),I)}await this._cleanupBlob(),h$1(this,u)||await this.syncToFs();let tr=await this._getWrittenBlob();return bn(B,this.parsers,I,tr)[0]})},h=async function(e,t){return await this._runExclusiveQuery(async()=>{T(this,r,R).call(this,"runExec",e,t),await this._handleBlob(t==null?void 0:t.blob);let I;try{I=(await T(this,r,l).call(this,O$1.query(e),t)).messages}finally{await T(this,r,l).call(this,O$1.sync(),t)}this._cleanupBlob(),h$1(this,u)||await this.syncToFs();let B=await this._getWrittenBlob();return bn(I,this.parsers,t,B)})},R=function(...e){this.debug>0&&console.log(...e)};var w=D$1((e,t)=>{u$1();var I=9007199254740991,B=function(Cr){return Cr}();function tr(Cr){return Cr===B}function rr(Cr){return typeof Cr=="string"||Object.prototype.toString.call(Cr)=="[object String]"}function ir(Cr){return Object.prototype.toString.call(Cr)=="[object Date]"}function lr(Cr){return Cr!==null&&typeof Cr=="object"}function _r(Cr){return typeof Cr=="function"}function dr(Cr){return typeof Cr=="number"&&Cr>-1&&Cr%1==0&&Cr<=I}function fr(Cr){return Object.prototype.toString.call(Cr)=="[object Array]"}function wr(Cr){return lr(Cr)&&!_r(Cr)&&dr(Cr.length)}function xr(Cr){return Object.prototype.toString.call(Cr)=="[object ArrayBuffer]"}function vr(Cr,gr){return Array.prototype.map.call(Cr,gr)}function Mr(Cr,gr){var hr=B;return _r(gr)&&Array.prototype.every.call(Cr,function(yr,$r,zr){var Dr=gr(yr,$r,zr);return Dr&&(hr=yr),!Dr}),hr}function Ar(Cr){return Object.assign.apply(null,arguments)}function Ir(Cr){var gr,hr,yr;if(rr(Cr)){for(hr=Cr.length,yr=new Uint8Array(hr),gr=0;gr<hr;gr++)yr[gr]=Cr.charCodeAt(gr)&255;return yr}return xr(Cr)?new Uint8Array(Cr):lr(Cr)&&xr(Cr.buffer)?new Uint8Array(Cr.buffer):wr(Cr)?new Uint8Array(Cr):lr(Cr)&&_r(Cr.toString)?Ir(Cr.toString()):new Uint8Array}t.exports.MAX_SAFE_INTEGER=I,t.exports.isUndefined=tr,t.exports.isString=rr,t.exports.isObject=lr,t.exports.isDateTime=ir,t.exports.isFunction=_r,t.exports.isArray=fr,t.exports.isArrayLike=wr,t.exports.isArrayBuffer=xr,t.exports.map=vr,t.exports.find=Mr,t.exports.extend=Ar,t.exports.toUint8Array=Ir}),x=D$1((e,t)=>{u$1();var I="\0";t.exports={NULL_CHAR:I,TMAGIC:"ustar"+I+"00",OLDGNU_MAGIC:"ustar  "+I,REGTYPE:0,LNKTYPE:1,SYMTYPE:2,CHRTYPE:3,BLKTYPE:4,DIRTYPE:5,FIFOTYPE:6,CONTTYPE:7,TSUID:parseInt("4000",8),TSGID:parseInt("2000",8),TSVTX:parseInt("1000",8),TUREAD:parseInt("0400",8),TUWRITE:parseInt("0200",8),TUEXEC:parseInt("0100",8),TGREAD:parseInt("0040",8),TGWRITE:parseInt("0020",8),TGEXEC:parseInt("0010",8),TOREAD:parseInt("0004",8),TOWRITE:parseInt("0002",8),TOEXEC:parseInt("0001",8),TPERMALL:parseInt("0777",8),TPERMMASK:parseInt("0777",8)}}),L=D$1((e,t)=>{u$1();var I=w(),B=x(),tr=512,rr=B.TPERMALL,ir=0,lr=0,_r=[["name",100,0,function(gr,hr){return wr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Mr(gr.slice(hr,hr+yr[1]))}],["mode",8,100,function(gr,hr){var yr=gr[hr[0]]||rr;return yr=yr&B.TPERMMASK,xr(yr,hr[1],rr)},function(gr,hr,yr){var $r=Ar(gr.slice(hr,hr+yr[1]));return $r&=B.TPERMMASK,$r}],["uid",8,108,function(gr,hr){return xr(gr[hr[0]],hr[1],ir)},function(gr,hr,yr){return Ar(gr.slice(hr,hr+yr[1]))}],["gid",8,116,function(gr,hr){return xr(gr[hr[0]],hr[1],lr)},function(gr,hr,yr){return Ar(gr.slice(hr,hr+yr[1]))}],["size",12,124,function(gr,hr){return xr(gr.data.length,hr[1])},function(gr,hr,yr){return Ar(gr.slice(hr,hr+yr[1]))}],["modifyTime",12,136,function(gr,hr){return vr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Ir(gr.slice(hr,hr+yr[1]))}],["checksum",8,148,function(gr,hr){return"        "},function(gr,hr,yr){return Ar(gr.slice(hr,hr+yr[1]))}],["type",1,156,function(gr,hr){return""+(parseInt(gr[hr[0]],10)||0)%8},function(gr,hr,yr){return(parseInt(String.fromCharCode(gr[hr]),10)||0)%8}],["linkName",100,157,function(gr,hr){return""},function(gr,hr,yr){return Mr(gr.slice(hr,hr+yr[1]))}],["ustar",8,257,function(gr,hr){return B.TMAGIC},function(gr,hr,yr){return fr(Mr(gr.slice(hr,hr+yr[1]),!0))},function(gr,hr){return gr[hr[0]]==B.TMAGIC||gr[hr[0]]==B.OLDGNU_MAGIC}],["owner",32,265,function(gr,hr){return wr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Mr(gr.slice(hr,hr+yr[1]))}],["group",32,297,function(gr,hr){return wr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Mr(gr.slice(hr,hr+yr[1]))}],["majorNumber",8,329,function(gr,hr){return""},function(gr,hr,yr){return Ar(gr.slice(hr,hr+yr[1]))}],["minorNumber",8,337,function(gr,hr){return""},function(gr,hr,yr){return Ar(gr.slice(hr,hr+yr[1]))}],["prefix",131,345,function(gr,hr){return wr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Mr(gr.slice(hr,hr+yr[1]))}],["accessTime",12,476,function(gr,hr){return vr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Ir(gr.slice(hr,hr+yr[1]))}],["createTime",12,488,function(gr,hr){return vr(gr[hr[0]],hr[1])},function(gr,hr,yr){return Ir(gr.slice(hr,hr+yr[1]))}]],dr=function(gr){var hr=gr[gr.length-1];return hr[2]+hr[1]}(_r);function fr(gr){if(gr.length==8){var hr=gr.split("");if(hr[5]==B.NULL_CHAR)return(hr[6]==" "||hr[6]==B.NULL_CHAR)&&(hr[6]="0"),(hr[7]==" "||hr[7]==B.NULL_CHAR)&&(hr[7]="0"),hr=hr.join(""),hr==B.TMAGIC?hr:gr;if(hr[7]==B.NULL_CHAR)return hr[5]==B.NULL_CHAR&&(hr[5]=" "),hr[6]==B.NULL_CHAR&&(hr[6]=" "),hr==B.OLDGNU_MAGIC?hr:gr}return gr}function wr(gr,hr){return hr-=1,I.isUndefined(gr)&&(gr=""),gr=(""+gr).substr(0,hr),gr+B.NULL_CHAR}function xr(gr,hr,yr){for(yr=parseInt(yr)||0,hr-=1,gr=(parseInt(gr)||yr).toString(8).substr(-hr,hr);gr.length<hr;)gr="0"+gr;return gr+B.NULL_CHAR}function vr(gr,hr){if(I.isDateTime(gr))gr=Math.floor(1*gr/1e3);else if(gr=parseInt(gr,10),isFinite(gr)){if(gr<=0)return""}else gr=Math.floor(1*new Date/1e3);return xr(gr,hr,0)}function Mr(gr,hr){var yr=String.fromCharCode.apply(null,gr);if(hr)return yr;var $r=yr.indexOf(B.NULL_CHAR);return $r>=0?yr.substr(0,$r):yr}function Ar(gr){var hr=String.fromCharCode.apply(null,gr);return parseInt(hr.replace(/^0+$/g,""),8)||0}function Ir(gr){return gr.length==0||gr[0]==0?null:new Date(1e3*Ar(gr))}function Cr(gr,hr,yr){var $r=parseInt(hr,10)||0,zr=Math.min($r+dr,gr.length),Dr=0,es=0,rs=0;yr&&_r.every(function(Qr){return Qr[0]=="checksum"?(es=$r+Qr[2],rs=es+Qr[1],!1):!0});for(var ns=32,Or=$r;Or<zr;Or++){var Gr=Or>=es&&Or<rs?ns:gr[Or];Dr=(Dr+Gr)%262144}return Dr}t.exports.recordSize=tr,t.exports.defaultFileMode=rr,t.exports.defaultUid=ir,t.exports.defaultGid=lr,t.exports.posixHeader=_r,t.exports.effectiveHeaderSize=dr,t.exports.calculateChecksum=Cr,t.exports.formatTarString=wr,t.exports.formatTarNumber=xr,t.exports.formatTarDateTime=vr,t.exports.parseTarString=Mr,t.exports.parseTarNumber=Ar,t.exports.parseTarDateTime=Ir}),er=D$1((e,t)=>{u$1();var I=x(),B=w(),tr=L();function rr(wr){return tr.recordSize}function ir(wr){return Math.ceil(wr.data.length/tr.recordSize)*tr.recordSize}function lr(wr){var xr=0;return wr.forEach(function(vr){xr+=rr()+ir(vr)}),xr+=tr.recordSize*2,new Uint8Array(xr)}function _r(wr,xr,vr){vr=parseInt(vr)||0;var Mr=vr;tr.posixHeader.forEach(function(hr){for(var yr=hr[3](xr,hr),$r=yr.length,zr=0;zr<$r;zr+=1)wr[Mr+zr]=yr.charCodeAt(zr)&255;Mr+=hr[1]});var Ar=B.find(tr.posixHeader,function(hr){return hr[0]=="checksum"});if(Ar){var Ir=tr.calculateChecksum(wr,vr,!0),Cr=tr.formatTarNumber(Ir,Ar[1]-2)+I.NULL_CHAR+" ";Mr=vr+Ar[2];for(var gr=0;gr<Cr.length;gr+=1)wr[Mr]=Cr.charCodeAt(gr)&255,Mr++}return vr+rr()}function dr(wr,xr,vr){return vr=parseInt(vr,10)||0,wr.set(xr.data,vr),vr+ir(xr)}function fr(wr){wr=B.map(wr,function(Mr){return B.extend({},Mr,{data:B.toUint8Array(Mr.data)})});var xr=lr(wr),vr=0;return wr.forEach(function(Mr){vr=_r(xr,Mr,vr),vr=dr(xr,Mr,vr)}),xr}t.exports.tar=fr}),nr=D$1((e,t)=>{u$1();var I=x(),B=w(),tr=L(),rr={extractData:!0,checkHeader:!0,checkChecksum:!0,checkFileSize:!0},ir={size:!0,checksum:!0,ustar:!0},lr={unexpectedEndOfFile:"Unexpected end of file.",fileCorrupted:"File is corrupted.",checksumCheckFailed:"Checksum check failed."};function _r(Ar){return tr.recordSize}function dr(Ar){return Math.ceil(Ar/tr.recordSize)*tr.recordSize}function fr(Ar,Ir){for(var Cr=Ir,gr=Math.min(Ar.length,Ir+tr.recordSize*2),hr=Cr;hr<gr;hr++)if(Ar[hr]!=0)return!1;return!0}function wr(Ar,Ir,Cr){if(Ar.length-Ir<tr.recordSize){if(Cr.checkFileSize)throw new Error(lr.unexpectedEndOfFile);return null}Ir=parseInt(Ir)||0;var gr={},hr=Ir;if(tr.posixHeader.forEach(function(zr){gr[zr[0]]=zr[4](Ar,hr,zr),hr+=zr[1]}),gr.type!=0&&(gr.size=0),Cr.checkHeader&&tr.posixHeader.forEach(function(zr){if(B.isFunction(zr[5])&&!zr[5](gr,zr)){var Dr=new Error(lr.fileCorrupted);throw Dr.data={offset:Ir+zr[2],field:zr[0]},Dr}}),Cr.checkChecksum){var yr=tr.calculateChecksum(Ar,Ir,!0);if(yr!=gr.checksum){var $r=new Error(lr.checksumCheckFailed);throw $r.data={offset:Ir,header:gr,checksum:yr},$r}}return gr}function xr(Ar,Ir,Cr,gr){return gr.extractData?Cr.size<=0?new Uint8Array:Ar.slice(Ir,Ir+Cr.size):null}function vr(Ar,Ir){var Cr={};return tr.posixHeader.forEach(function(gr){var hr=gr[0];ir[hr]||(Cr[hr]=Ar[hr])}),Cr.isOldGNUFormat=Ar.ustar==I.OLDGNU_MAGIC,Ir&&(Cr.data=Ir),Cr}function Mr(Ar,Ir){Ir=B.extend({},rr,Ir);for(var Cr=[],gr=0,hr=Ar.length;hr-gr>=tr.recordSize;){Ar=B.toUint8Array(Ar);var yr=wr(Ar,gr,Ir);if(!yr)break;gr+=_r();var $r=xr(Ar,gr,yr,Ir);if(Cr.push(vr(yr,$r)),gr+=dr(yr.size),fr(Ar,gr))break}return Cr}t.exports.untar=Mr}),or=D$1((e,t)=>{u$1();var I=w(),B=x(),tr=er(),rr=nr();I.extend(t.exports,tr,rr,B)});u$1();u$1();var g=L$2(or());async function H$1(e,t,I="pgdata",B="auto"){let tr=Br(e,t),[rr,ir]=await qr(tr,B),lr=I+(ir?".tar.gz":".tar"),_r=ir?"application/x-gzip":"application/x-tar";return typeof File<"u"?new File([rr],lr,{type:_r}):new Blob([rr],{type:_r})}var Hr=["application/x-gtar","application/x-tar+gzip","application/x-gzip","application/gzip"];async function ce$1(e,t,I){let B=new Uint8Array(await t.arrayBuffer()),tr=typeof File<"u"&&t instanceof File?t.name:void 0;(Hr.includes(t.type)||tr!=null&&tr.endsWith(".tgz")||tr!=null&&tr.endsWith(".tar.gz"))&&(B=await ar(B));let rr;try{rr=(0,g.untar)(B)}catch(ir){if(ir instanceof Error&&ir.message.includes("File is corrupted"))B=await ar(B),rr=(0,g.untar)(B);else throw ir}for(let ir of rr){let lr=I+ir.name,_r=lr.split("/").slice(0,-1);for(let dr=1;dr<=_r.length;dr++){let fr=_r.slice(0,dr).join("/");e.analyzePath(fr).exists||e.mkdir(fr)}ir.type===g.REGTYPE?(e.writeFile(lr,ir.data),e.utime(lr,sr(ir.modifyTime),sr(ir.modifyTime))):ir.type===g.DIRTYPE&&e.mkdir(lr)}}function jr(e,t){let I=[],B=tr=>{e.readdir(tr).forEach(rr=>{if(rr==="."||rr==="..")return;let ir=tr+"/"+rr,lr=e.stat(ir),_r=e.isFile(lr.mode)?e.readFile(ir,{encoding:"binary"}):new Uint8Array(0);I.push({name:ir.substring(t.length),mode:lr.mode,size:lr.size,type:e.isFile(lr.mode)?g.REGTYPE:g.DIRTYPE,modifyTime:lr.mtime,data:_r}),e.isDir(lr.mode)&&B(ir)})};return B(t),I}function Br(e,t){let I=jr(e,t);return(0,g.tar)(I)}async function qr(e,t="auto"){if(t==="none")return[e,!1];if(typeof CompressionStream<"u")return[await Yr(e),!0];if(typeof process<"u"&&process.versions&&process.versions.node)return[await Wr(e),!0];if(t==="auto")return[e,!1];throw new Error("Compression not supported in this environment")}async function Yr(e){let t=new CompressionStream("gzip"),I=t.writable.getWriter(),B=t.readable.getReader();I.write(e),I.close();let tr=[];for(;;){let{value:lr,done:_r}=await B.read();if(_r)break;lr&&tr.push(lr)}let rr=new Uint8Array(tr.reduce((lr,_r)=>lr+_r.length,0)),ir=0;return tr.forEach(lr=>{rr.set(lr,ir),ir+=lr.length}),rr}async function Wr(e){let{promisify:t}=await __vitePreload(()=>import("./__vite-browser-external-BIHI7g3E.js"),[]),{gzip:I}=await __vitePreload(async()=>{const{gzip:B}=await import("./__vite-browser-external-BIHI7g3E.js");return{gzip:B}},[]);return await t(I)(e)}async function ar(e){if(typeof CompressionStream<"u")return await Xr(e);if(typeof process<"u"&&process.versions&&process.versions.node)return await Kr(e);throw new Error("Unsupported environment for decompression")}async function Xr(e){let t=new DecompressionStream("gzip"),I=t.writable.getWriter(),B=t.readable.getReader();I.write(e),I.close();let tr=[];for(;;){let{value:lr,done:_r}=await B.read();if(_r)break;lr&&tr.push(lr)}let rr=new Uint8Array(tr.reduce((lr,_r)=>lr+_r.length,0)),ir=0;return tr.forEach(lr=>{rr.set(lr,ir),ir+=lr.length}),rr}async function Kr(e){let{promisify:t}=await __vitePreload(()=>import("./__vite-browser-external-BIHI7g3E.js"),[]),{gunzip:I}=await __vitePreload(async()=>{const{gunzip:B}=await import("./__vite-browser-external-BIHI7g3E.js");return{gunzip:B}},[]);return await t(I)(e)}function sr(e){return e?typeof e=="number"?e:Math.floor(e.getTime()/1e3):Math.floor(Date.now()/1e3)}var Vr="/tmp/pglite",C=Vr+"/base",ur=class{constructor(e){this.dataDir=e}async init(e,t){return this.pg=e,{emscriptenOpts:t}}async syncToFs(e){}async initialSyncFs(){}async closeFs(){}async dumpTar(e,t){return H$1(this.pg.Module.FS,C,e,t)}},cr=class{constructor(e,{debug:t=!1}={}){this.dataDir=e,this.debug=t}async syncToFs(e){}async initialSyncFs(){}async closeFs(){}async dumpTar(e,t){return H$1(this.pg.Module.FS,C,e,t)}async init(e,t){return this.pg=e,{emscriptenOpts:{...t,preRun:[...t.preRun||[],I=>{let B=Zr(I,this);I.FS.mkdir(C),I.FS.mount(B,{},C)}]}}}},pr={EBADF:8,EBADFD:127,EEXIST:20,EINVAL:28,EISDIR:31,ENODEV:43,ENOENT:44,ENOTDIR:54,ENOTEMPTY:55},Zr=(e,t)=>{let I=e.FS,B=t.debug?console.log:null,tr={tryFSOperation(rr){try{return rr()}catch(ir){throw ir.code?ir.code==="UNKNOWN"?new I.ErrnoError(pr.EINVAL):new I.ErrnoError(ir.code):ir}},mount(rr){return tr.createNode(null,"/",16895,0)},syncfs(rr,ir,lr){},createNode(rr,ir,lr,_r){if(!I.isDir(lr)&&!I.isFile(lr))throw new I.ErrnoError(28);let dr=I.createNode(rr,ir,lr);return dr.node_ops=tr.node_ops,dr.stream_ops=tr.stream_ops,dr},getMode:function(rr){return B==null||B("getMode",rr),tr.tryFSOperation(()=>t.lstat(rr).mode)},realPath:function(rr){let ir=[];for(;rr.parent!==rr;)ir.push(rr.name),rr=rr.parent;return ir.push(rr.mount.opts.root),ir.reverse(),ir.join("/")},node_ops:{getattr(rr){B==null||B("getattr",tr.realPath(rr));let ir=tr.realPath(rr);return tr.tryFSOperation(()=>{let lr=t.lstat(ir);return{...lr,dev:0,ino:rr.id,nlink:1,rdev:rr.rdev,atime:new Date(lr.atime),mtime:new Date(lr.mtime),ctime:new Date(lr.ctime)}})},setattr(rr,ir){B==null||B("setattr",tr.realPath(rr),ir);let lr=tr.realPath(rr);tr.tryFSOperation(()=>{ir.mode!==void 0&&t.chmod(lr,ir.mode),ir.size!==void 0&&t.truncate(lr,ir.size),ir.timestamp!==void 0&&t.utimes(lr,ir.timestamp,ir.timestamp),ir.size!==void 0&&t.truncate(lr,ir.size)})},lookup(rr,ir){B==null||B("lookup",tr.realPath(rr),ir);let lr=[tr.realPath(rr),ir].join("/"),_r=tr.getMode(lr);return tr.createNode(rr,ir,_r)},mknod(rr,ir,lr,_r){B==null||B("mknod",tr.realPath(rr),ir,lr,_r);let dr=tr.createNode(rr,ir,lr,_r),fr=tr.realPath(dr);return tr.tryFSOperation(()=>(I.isDir(dr.mode)?t.mkdir(fr,{mode:lr}):t.writeFile(fr,"",{mode:lr}),dr))},rename(rr,ir,lr){B==null||B("rename",tr.realPath(rr),tr.realPath(ir),lr);let _r=tr.realPath(rr),dr=[tr.realPath(ir),lr].join("/");tr.tryFSOperation(()=>{t.rename(_r,dr)}),rr.name=lr},unlink(rr,ir){B==null||B("unlink",tr.realPath(rr),ir);let lr=[tr.realPath(rr),ir].join("/");try{t.unlink(lr)}catch{}},rmdir(rr,ir){B==null||B("rmdir",tr.realPath(rr),ir);let lr=[tr.realPath(rr),ir].join("/");return tr.tryFSOperation(()=>{t.rmdir(lr)})},readdir(rr){B==null||B("readdir",tr.realPath(rr));let ir=tr.realPath(rr);return tr.tryFSOperation(()=>t.readdir(ir))},symlink(rr,ir,lr){throw B==null||B("symlink",tr.realPath(rr),ir,lr),new I.ErrnoError(63)},readlink(rr){throw B==null||B("readlink",tr.realPath(rr)),new I.ErrnoError(63)}},stream_ops:{open(rr){B==null||B("open stream",tr.realPath(rr.node));let ir=tr.realPath(rr.node);return tr.tryFSOperation(()=>{I.isFile(rr.node.mode)&&(rr.shared.refcount=1,rr.nfd=t.open(ir))})},close(rr){return B==null||B("close stream",tr.realPath(rr.node)),tr.tryFSOperation(()=>{I.isFile(rr.node.mode)&&rr.nfd&&--rr.shared.refcount===0&&t.close(rr.nfd)})},dup(rr){B==null||B("dup stream",tr.realPath(rr.node)),rr.shared.refcount++},read(rr,ir,lr,_r,dr){return B==null||B("read stream",tr.realPath(rr.node),lr,_r,dr),_r===0?0:tr.tryFSOperation(()=>t.read(rr.nfd,ir,lr,_r,dr))},write(rr,ir,lr,_r,dr){return B==null||B("write stream",tr.realPath(rr.node),lr,_r,dr),tr.tryFSOperation(()=>t.write(rr.nfd,ir.buffer,lr,_r,dr))},llseek(rr,ir,lr){B==null||B("llseek stream",tr.realPath(rr.node),ir,lr);let _r=ir;if(lr===1?_r+=rr.position:lr===2&&I.isFile(rr.node.mode)&&tr.tryFSOperation(()=>{let dr=t.fstat(rr.nfd);_r+=dr.size}),_r<0)throw new I.ErrnoError(28);return _r},mmap(rr,ir,lr,_r,dr){if(B==null||B("mmap stream",tr.realPath(rr.node),ir,lr,_r,dr),!I.isFile(rr.node.mode))throw new I.ErrnoError(pr.ENODEV);let fr=e.mmapAlloc(ir);return tr.stream_ops.read(rr,e.HEAP8,fr,ir,lr),{ptr:fr,allocated:!0}},msync(rr,ir,lr,_r,dr){return B==null||B("msync stream",tr.realPath(rr.node),lr,_r,dr),tr.stream_ops.write(rr,ir,0,_r,lr),0}}};return tr};u$1();u$1();u$1();var He=new Error("request for lock canceled"),We=function(e,t,I,B){function tr(rr){return rr instanceof I?rr:new I(function(ir){ir(rr)})}return new(I||(I=Promise))(function(rr,ir){function lr(fr){try{dr(B.next(fr))}catch(wr){ir(wr)}}function _r(fr){try{dr(B.throw(fr))}catch(wr){ir(wr)}}function dr(fr){fr.done?rr(fr.value):tr(fr.value).then(lr,_r)}dr((B=B.apply(e,[])).next())})},ce=class{constructor(e,t=He){this._value=e,this._cancelError=t,this._weightedQueues=[],this._weightedWaiters=[]}acquire(e=1){if(e<=0)throw new Error(`invalid weight ${e}: must be positive`);return new Promise((t,I)=>{this._weightedQueues[e-1]||(this._weightedQueues[e-1]=[]),this._weightedQueues[e-1].push({resolve:t,reject:I}),this._dispatch()})}runExclusive(e,t=1){return We(this,void 0,void 0,function*(){let[I,B]=yield this.acquire(t);try{return yield e(I)}finally{B()}})}waitForUnlock(e=1){if(e<=0)throw new Error(`invalid weight ${e}: must be positive`);return new Promise(t=>{this._weightedWaiters[e-1]||(this._weightedWaiters[e-1]=[]),this._weightedWaiters[e-1].push(t),this._dispatch()})}isLocked(){return this._value<=0}getValue(){return this._value}setValue(e){this._value=e,this._dispatch()}release(e=1){if(e<=0)throw new Error(`invalid weight ${e}: must be positive`);this._value+=e,this._dispatch()}cancel(){this._weightedQueues.forEach(e=>e.forEach(t=>t.reject(this._cancelError))),this._weightedQueues=[]}_dispatch(){var e;for(let t=this._value;t>0;t--){let I=(e=this._weightedQueues[t-1])===null||e===void 0?void 0:e.shift();if(!I)continue;let B=this._value,tr=t;this._value-=t,t=this._value+1,I.resolve([B,this._newReleaser(tr)])}this._drainUnlockWaiters()}_newReleaser(e){let t=!1;return()=>{t||(t=!0,this.release(e))}}_drainUnlockWaiters(){for(let e=this._value;e>0;e--)this._weightedWaiters[e-1]&&(this._weightedWaiters[e-1].forEach(t=>t()),this._weightedWaiters[e-1]=[])}},je=function(e,t,I,B){function tr(rr){return rr instanceof I?rr:new I(function(ir){ir(rr)})}return new(I||(I=Promise))(function(rr,ir){function lr(fr){try{dr(B.next(fr))}catch(wr){ir(wr)}}function _r(fr){try{dr(B.throw(fr))}catch(wr){ir(wr)}}function dr(fr){fr.done?rr(fr.value):tr(fr.value).then(lr,_r)}dr((B=B.apply(e,[])).next())})},H=class{constructor(e){this._semaphore=new ce(1,e)}acquire(){return je(this,void 0,void 0,function*(){let[,e]=yield this._semaphore.acquire();return e})}runExclusive(e){return this._semaphore.runExclusive(()=>e())}isLocked(){return this._semaphore.isLocked()}waitForUnlock(){return this._semaphore.waitForUnlock()}release(){this._semaphore.isLocked()&&this._semaphore.release()}cancel(){return this._semaphore.cancel()}};u$1();var Ie=L$2(or());async function ge(e){if(Fe$1){let t=await __vitePreload(()=>import("./__vite-browser-external-BIHI7g3E.js"),[]),I=await __vitePreload(()=>import("./__vite-browser-external-BIHI7g3E.js"),[]),{Writable:B}=await __vitePreload(async()=>{const{Writable:lr}=await import("./__vite-browser-external-BIHI7g3E.js");return{Writable:lr}},[]),{pipeline:tr}=await __vitePreload(async()=>{const{pipeline:lr}=await import("./__vite-browser-external-BIHI7g3E.js");return{pipeline:lr}},[]);if(!t.existsSync(e))throw new Error(`Extension bundle not found: ${e}`);let rr=I.createGunzip(),ir=[];return await tr(t.createReadStream(e),rr,new B({write(lr,_r,dr){ir.push(lr),dr()}})),new Blob(ir)}else{let t=await fetch(e.toString());if(!t.ok||!t.body)return null;if(t.headers.get("Content-Encoding")==="gzip")return t.blob();{let I=new DecompressionStream("gzip");return new Response(t.body.pipeThrough(I)).blob()}}}async function Pe(e,t){for(let I in e.pg_extensions){let B;try{B=await e.pg_extensions[I]}catch(tr){console.error("Failed to fetch extension:",I,tr);continue}if(B){let tr=new Uint8Array(await B.arrayBuffer());Ve(e,I,tr,t)}else console.error("Could not get binary data for extension:",I)}}function Ve(e,t,I,B){Ie.default.untar(I).forEach(tr=>{if(!tr.name.startsWith(".")){let rr=e.WASM_PREFIX+"/"+tr.name;if(tr.name.endsWith(".so")){let ir=(..._r)=>{B("pgfs:ext OK",rr,_r)},lr=(..._r)=>{B("pgfs:ext FAIL",rr,_r)};e.FS.createPreloadedFile(Ke(rr),tr.name.split("/").pop().slice(0,-3),tr.data,!0,!0,ir,lr,!1)}else e.FS.writeFile(rr,tr.data)}})}function Ke(e){let t=e.lastIndexOf("/");return t>0?e.slice(0,t):e}u$1();u$1();var ee=class extends ur{async init(e,t){return this.pg=e,{emscriptenOpts:{...t,preRun:[...t.preRun||[],I=>{let B=I.FS.filesystems.IDBFS;I.FS.mkdir("/pglite"),I.FS.mkdir(`/pglite/${this.dataDir}`),I.FS.mount(B,{},`/pglite/${this.dataDir}`),I.FS.symlink(`/pglite/${this.dataDir}`,C)}]}}}initialSyncFs(){return new Promise((e,t)=>{this.pg.Module.FS.syncfs(!0,I=>{I?t(I):e()})})}syncToFs(e){return new Promise((t,I)=>{this.pg.Module.FS.syncfs(!1,B=>{B?I(B):t()})})}async closeFs(){let e=this.pg.Module.FS.filesystems.IDBFS.dbs[this.dataDir];e&&e.close(),this.pg.Module.FS.quit()}};u$1();var te=class extends ur{async closeFs(){this.pg.Module.FS.quit()}};function Fe(e){let t;if(e!=null&&e.startsWith("file://")){if(e=e.slice(7),!e)throw new Error("Invalid dataDir, must be a valid path");t="nodefs"}else e!=null&&e.startsWith("idb://")?(e=e.slice(6),t="idbfs"):e!=null&&e.startsWith("opfs-ahp://")?(e=e.slice(11),t="opfs-ahp"):!e||e!=null&&e.startsWith("memory://")?t="memoryfs":t="nodefs";return{dataDir:e,fsType:t}}async function Ae(e,t){let I;if(e&&t==="nodefs"){let{NodeFS:B}=await __vitePreload(()=>import("./nodefs-Cfaok8kt.js"),__vite__mapDeps([0,1,2]));I=new B(e)}else if(e&&t==="idbfs")I=new ee(e);else if(e&&t==="opfs-ahp"){let{OpfsAhpFS:B}=await __vitePreload(()=>import("./opfs-ahp-CX2DI6sE.js"),__vite__mapDeps([3,1,2]));I=new B(e)}else I=new te;return I}u$1();u$1();var Qe=(()=>{var _scriptName=import.meta.url;return async function(moduleArg={}){var moduleRtn,Module=moduleArg,readyPromiseResolve,readyPromiseReject,readyPromise=new Promise((e,t)=>{readyPromiseResolve=e,readyPromiseReject=t}),ENVIRONMENT_IS_WEB=typeof window=="object",ENVIRONMENT_IS_WORKER=typeof WorkerGlobalScope<"u",ENVIRONMENT_IS_NODE=typeof process=="object"&&typeof process.versions=="object"&&typeof process.versions.node=="string"&&process.type!="renderer";if(ENVIRONMENT_IS_NODE){let{createRequire:e}=await __vitePreload(()=>import("./__vite-browser-external-BIHI7g3E.js"),[]),t=import.meta.url;t.startsWith("data:")&&(t="/");var require=e(t)}Module.expectedDataFileDownloads??(Module.expectedDataFileDownloads=0),Module.expectedDataFileDownloads++,(()=>{var e=typeof ENVIRONMENT_IS_PTHREAD<"u"&&ENVIRONMENT_IS_PTHREAD,t=typeof ENVIRONMENT_IS_WASM_WORKER<"u"&&ENVIRONMENT_IS_WASM_WORKER;if(e||t)return;var I=typeof process=="object"&&typeof process.versions=="object"&&typeof process.versions.node=="string";function B(tr){typeof window=="object"?window.encodeURIComponent(window.location.pathname.substring(0,window.location.pathname.lastIndexOf("/"))+"/"):typeof process>"u"&&typeof location<"u"&&encodeURIComponent(location.pathname.substring(0,location.pathname.lastIndexOf("/"))+"/");var rr="postgres.data",ir="postgres.data",lr=Module.locateFile?Module.locateFile(ir,""):ir,_r=tr.remote_package_size;function dr(Mr,Ar,Ir,Cr){if(I){require("fs").readFile(Mr,(gr,hr)=>{gr?Cr(gr):Ir(hr.buffer)});return}Module.dataFileDownloads??(Module.dataFileDownloads={}),fetch(Mr).catch(gr=>Promise.reject(new Error(`Network Error: ${Mr}`,{cause:gr}))).then(gr=>{var ns;if(!gr.ok)return Promise.reject(new Error(`${gr.status}: ${gr.url}`));if(!gr.body&&gr.arrayBuffer)return gr.arrayBuffer().then(Ir);let hr=gr.body.getReader(),yr=()=>hr.read().then(rs).catch(Or=>Promise.reject(new Error(`Unexpected error while handling : ${gr.url} ${Or}`,{cause:Or}))),$r=[],zr=gr.headers,Dr=Number(zr.get("Content-Length")??Ar),es=0,rs=({done:Or,value:Gr})=>{var Qr;if(Or){let ss=new Uint8Array($r.map(as=>as.length).reduce((as,os)=>as+os,0)),ts=0;for(let as of $r)ss.set(as,ts),ts+=as.length;Ir(ss.buffer)}else{$r.push(Gr),es+=Gr.length,Module.dataFileDownloads[Mr]={loaded:es,total:Dr};let ss=0,ts=0;for(let as of Object.values(Module.dataFileDownloads))ss+=as.loaded,ts+=as.total;return(Qr=Module.setStatus)==null||Qr.call(Module,`Downloading data... (${ss}/${ts})`),yr()}};return(ns=Module.setStatus)==null||ns.call(Module,"Downloading data..."),yr()})}function fr(Mr){console.error("package error:",Mr)}var wr=null,xr=Module.getPreloadedPackage?Module.getPreloadedPackage(lr,_r):null;xr||dr(lr,_r,Mr=>{wr?(wr(Mr),wr=null):xr=Mr},fr);function vr(Mr){function Ar(yr,$r){if(!yr)throw $r+new Error().stack}Mr.FS_createPath("/","home",!0,!0),Mr.FS_createPath("/home","web_user",!0,!0),Mr.FS_createPath("/","tmp",!0,!0),Mr.FS_createPath("/tmp","pglite",!0,!0),Mr.FS_createPath("/tmp/pglite","bin",!0,!0),Mr.FS_createPath("/tmp/pglite","lib",!0,!0),Mr.FS_createPath("/tmp/pglite/lib","postgresql",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql","pgxs",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql/pgxs","config",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql/pgxs","src",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql/pgxs/src","makefiles",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql/pgxs/src","test",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql/pgxs/src/test","isolation",!0,!0),Mr.FS_createPath("/tmp/pglite/lib/postgresql/pgxs/src/test","regress",!0,!0),Mr.FS_createPath("/tmp/pglite","share",!0,!0),Mr.FS_createPath("/tmp/pglite/share","postgresql",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql","extension",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql","timezone",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Africa",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","America",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone/America","Argentina",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone/America","Indiana",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone/America","Kentucky",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone/America","North_Dakota",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Antarctica",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Arctic",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Asia",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Atlantic",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Australia",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Brazil",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Canada",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Chile",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Etc",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Europe",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Indian",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Mexico",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","Pacific",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql/timezone","US",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql","timezonesets",!0,!0),Mr.FS_createPath("/tmp/pglite/share/postgresql","tsearch_data",!0,!0);function Ir(yr,$r,zr){this.start=yr,this.end=$r,this.audio=zr}Ir.prototype={requests:{},open:function(yr,$r){this.name=$r,this.requests[$r]=this,Mr.addRunDependency(`fp ${this.name}`)},send:function(){},onload:function(){var yr=this.byteArray.subarray(this.start,this.end);this.finish(yr)},finish:function(yr){var $r=this;Mr.FS_createDataFile(this.name,null,yr,!0,!0,!0),Mr.removeRunDependency(`fp ${$r.name}`),this.requests[this.name]=null}};for(var Cr=tr.files,gr=0;gr<Cr.length;++gr)new Ir(Cr[gr].start,Cr[gr].end,Cr[gr].audio||0).open("GET",Cr[gr].filename);function hr(yr){Ar(yr,"Loading data file failed."),Ar(yr.constructor.name===ArrayBuffer.name,"bad input to processPackageData");var $r=new Uint8Array(yr);Ir.prototype.byteArray=$r;for(var zr=tr.files,Dr=0;Dr<zr.length;++Dr)Ir.prototype.requests[zr[Dr].filename].onload();Mr.removeRunDependency("datafile_postgres.data")}Mr.addRunDependency("datafile_postgres.data"),Mr.preloadResults??(Mr.preloadResults={}),Mr.preloadResults[rr]={fromCache:!1},xr?(hr(xr),xr=null):wr=hr}Module.calledRun?vr(Module):(Module.preRun??(Module.preRun=[])).push(vr)}B({files:[{filename:"/home/web_user/.pgpass",start:0,end:204},{filename:"/tmp/pglite/bin/initdb",start:204,end:216},{filename:"/tmp/pglite/bin/postgres",start:216,end:228},{filename:"/tmp/pglite/lib/postgresql/cyrillic_and_mic.so",start:228,end:20397},{filename:"/tmp/pglite/lib/postgresql/dict_snowball.so",start:20397,end:1581299},{filename:"/tmp/pglite/lib/postgresql/euc2004_sjis2004.so",start:1581299,end:1592382},{filename:"/tmp/pglite/lib/postgresql/euc_cn_and_mic.so",start:1592382,end:1599256},{filename:"/tmp/pglite/lib/postgresql/euc_jp_and_sjis.so",start:1599256,end:1622931},{filename:"/tmp/pglite/lib/postgresql/euc_kr_and_mic.so",start:1622931,end:1630057},{filename:"/tmp/pglite/lib/postgresql/euc_tw_and_big5.so",start:1630057,end:1651566},{filename:"/tmp/pglite/lib/postgresql/latin2_and_win1250.so",start:1651566,end:1660345},{filename:"/tmp/pglite/lib/postgresql/latin_and_mic.so",start:1660345,end:1668272},{filename:"/tmp/pglite/lib/postgresql/libpqwalreceiver.so",start:1668272,end:2186522},{filename:"/tmp/pglite/lib/postgresql/pgoutput.so",start:2186522,end:2303364},{filename:"/tmp/pglite/lib/postgresql/pgxs/config/install-sh",start:2303364,end:2317361},{filename:"/tmp/pglite/lib/postgresql/pgxs/config/missing",start:2317361,end:2318709},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/Makefile.global",start:2318709,end:2354956},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/Makefile.port",start:2354956,end:2355232},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/Makefile.shlib",start:2355232,end:2371270},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/makefiles/pgxs.mk",start:2371270,end:2386198},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/nls-global.mk",start:2386198,end:2393083},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/test/isolation/isolationtester.cjs",start:2393083,end:2589770},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/test/isolation/pg_isolation_regress.cjs",start:2589770,end:2742128},{filename:"/tmp/pglite/lib/postgresql/pgxs/src/test/regress/pg_regress.cjs",start:2742128,end:2894476},{filename:"/tmp/pglite/lib/postgresql/plpgsql.so",start:2894476,end:3653241},{filename:"/tmp/pglite/password",start:3653241,end:3653250},{filename:"/tmp/pglite/share/postgresql/errcodes.txt",start:3653250,end:3686708},{filename:"/tmp/pglite/share/postgresql/extension/plpgsql--1.0.sql",start:3686708,end:3687366},{filename:"/tmp/pglite/share/postgresql/extension/plpgsql.control",start:3687366,end:3687559},{filename:"/tmp/pglite/share/postgresql/fix-CVE-2024-4317.sql",start:3687559,end:3693324},{filename:"/tmp/pglite/share/postgresql/information_schema.sql",start:3693324,end:3808299},{filename:"/tmp/pglite/share/postgresql/pg_hba.conf.sample",start:3808299,end:3813924},{filename:"/tmp/pglite/share/postgresql/pg_ident.conf.sample",start:3813924,end:3816564},{filename:"/tmp/pglite/share/postgresql/pg_service.conf.sample",start:3816564,end:3817168},{filename:"/tmp/pglite/share/postgresql/postgres.bki",start:3817168,end:4761272},{filename:"/tmp/pglite/share/postgresql/postgresql.conf.sample",start:4761272,end:4790919},{filename:"/tmp/pglite/share/postgresql/psqlrc.sample",start:4790919,end:4791197},{filename:"/tmp/pglite/share/postgresql/snowball_create.sql",start:4791197,end:4835373},{filename:"/tmp/pglite/share/postgresql/sql_features.txt",start:4835373,end:4871054},{filename:"/tmp/pglite/share/postgresql/system_constraints.sql",start:4871054,end:4879949},{filename:"/tmp/pglite/share/postgresql/system_functions.sql",start:4879949,end:4903264},{filename:"/tmp/pglite/share/postgresql/system_views.sql",start:4903264,end:4953537},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Abidjan",start:4953537,end:4953667},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Accra",start:4953667,end:4953797},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Addis_Ababa",start:4953797,end:4953988},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Algiers",start:4953988,end:4954458},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Asmara",start:4954458,end:4954649},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Asmera",start:4954649,end:4954840},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Bamako",start:4954840,end:4954970},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Bangui",start:4954970,end:4955150},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Banjul",start:4955150,end:4955280},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Bissau",start:4955280,end:4955429},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Blantyre",start:4955429,end:4955560},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Brazzaville",start:4955560,end:4955740},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Bujumbura",start:4955740,end:4955871},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Cairo",start:4955871,end:4957180},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Casablanca",start:4957180,end:4959099},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Ceuta",start:4959099,end:4959661},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Conakry",start:4959661,end:4959791},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Dakar",start:4959791,end:4959921},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Dar_es_Salaam",start:4959921,end:4960112},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Djibouti",start:4960112,end:4960303},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Douala",start:4960303,end:4960483},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/El_Aaiun",start:4960483,end:4962313},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Freetown",start:4962313,end:4962443},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Gaborone",start:4962443,end:4962574},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Harare",start:4962574,end:4962705},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Johannesburg",start:4962705,end:4962895},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Juba",start:4962895,end:4963353},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Kampala",start:4963353,end:4963544},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Khartoum",start:4963544,end:4964002},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Kigali",start:4964002,end:4964133},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Kinshasa",start:4964133,end:4964313},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Lagos",start:4964313,end:4964493},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Libreville",start:4964493,end:4964673},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Lome",start:4964673,end:4964803},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Luanda",start:4964803,end:4964983},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Lubumbashi",start:4964983,end:4965114},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Lusaka",start:4965114,end:4965245},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Malabo",start:4965245,end:4965425},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Maputo",start:4965425,end:4965556},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Maseru",start:4965556,end:4965746},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Mbabane",start:4965746,end:4965936},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Mogadishu",start:4965936,end:4966127},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Monrovia",start:4966127,end:4966291},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Nairobi",start:4966291,end:4966482},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Ndjamena",start:4966482,end:4966642},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Niamey",start:4966642,end:4966822},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Nouakchott",start:4966822,end:4966952},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Ouagadougou",start:4966952,end:4967082},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Porto-Novo",start:4967082,end:4967262},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Sao_Tome",start:4967262,end:4967435},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Timbuktu",start:4967435,end:4967565},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Tripoli",start:4967565,end:4967996},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Tunis",start:4967996,end:4968445},{filename:"/tmp/pglite/share/postgresql/timezone/Africa/Windhoek",start:4968445,end:4969083},{filename:"/tmp/pglite/share/postgresql/timezone/America/Adak",start:4969083,end:4970052},{filename:"/tmp/pglite/share/postgresql/timezone/America/Anchorage",start:4970052,end:4971029},{filename:"/tmp/pglite/share/postgresql/timezone/America/Anguilla",start:4971029,end:4971206},{filename:"/tmp/pglite/share/postgresql/timezone/America/Antigua",start:4971206,end:4971383},{filename:"/tmp/pglite/share/postgresql/timezone/America/Araguaina",start:4971383,end:4971975},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Buenos_Aires",start:4971975,end:4972683},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Catamarca",start:4972683,end:4973391},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/ComodRivadavia",start:4973391,end:4974099},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Cordoba",start:4974099,end:4974807},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Jujuy",start:4974807,end:4975497},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/La_Rioja",start:4975497,end:4976214},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Mendoza",start:4976214,end:4976922},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Rio_Gallegos",start:4976922,end:4977630},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Salta",start:4977630,end:4978320},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/San_Juan",start:4978320,end:4979037},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/San_Luis",start:4979037,end:4979754},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Tucuman",start:4979754,end:4980480},{filename:"/tmp/pglite/share/postgresql/timezone/America/Argentina/Ushuaia",start:4980480,end:4981188},{filename:"/tmp/pglite/share/postgresql/timezone/America/Aruba",start:4981188,end:4981365},{filename:"/tmp/pglite/share/postgresql/timezone/America/Asuncion",start:4981365,end:4982249},{filename:"/tmp/pglite/share/postgresql/timezone/America/Atikokan",start:4982249,end:4982398},{filename:"/tmp/pglite/share/postgresql/timezone/America/Atka",start:4982398,end:4983367},{filename:"/tmp/pglite/share/postgresql/timezone/America/Bahia",start:4983367,end:4984049},{filename:"/tmp/pglite/share/postgresql/timezone/America/Bahia_Banderas",start:4984049,end:4984777},{filename:"/tmp/pglite/share/postgresql/timezone/America/Barbados",start:4984777,end:4985055},{filename:"/tmp/pglite/share/postgresql/timezone/America/Belem",start:4985055,end:4985449},{filename:"/tmp/pglite/share/postgresql/timezone/America/Belize",start:4985449,end:4986494},{filename:"/tmp/pglite/share/postgresql/timezone/America/Blanc-Sablon",start:4986494,end:4986671},{filename:"/tmp/pglite/share/postgresql/timezone/America/Boa_Vista",start:4986671,end:4987101},{filename:"/tmp/pglite/share/postgresql/timezone/America/Bogota",start:4987101,end:4987280},{filename:"/tmp/pglite/share/postgresql/timezone/America/Boise",start:4987280,end:4988279},{filename:"/tmp/pglite/share/postgresql/timezone/America/Buenos_Aires",start:4988279,end:4988987},{filename:"/tmp/pglite/share/postgresql/timezone/America/Cambridge_Bay",start:4988987,end:4989870},{filename:"/tmp/pglite/share/postgresql/timezone/America/Campo_Grande",start:4989870,end:4990822},{filename:"/tmp/pglite/share/postgresql/timezone/America/Cancun",start:4990822,end:4991351},{filename:"/tmp/pglite/share/postgresql/timezone/America/Caracas",start:4991351,end:4991541},{filename:"/tmp/pglite/share/postgresql/timezone/America/Catamarca",start:4991541,end:4992249},{filename:"/tmp/pglite/share/postgresql/timezone/America/Cayenne",start:4992249,end:4992400},{filename:"/tmp/pglite/share/postgresql/timezone/America/Cayman",start:4992400,end:4992549},{filename:"/tmp/pglite/share/postgresql/timezone/America/Chicago",start:4992549,end:4994303},{filename:"/tmp/pglite/share/postgresql/timezone/America/Chihuahua",start:4994303,end:4994994},{filename:"/tmp/pglite/share/postgresql/timezone/America/Ciudad_Juarez",start:4994994,end:4995712},{filename:"/tmp/pglite/share/postgresql/timezone/America/Coral_Harbour",start:4995712,end:4995861},{filename:"/tmp/pglite/share/postgresql/timezone/America/Cordoba",start:4995861,end:4996569},{filename:"/tmp/pglite/share/postgresql/timezone/America/Costa_Rica",start:4996569,end:4996801},{filename:"/tmp/pglite/share/postgresql/timezone/America/Creston",start:4996801,end:4997041},{filename:"/tmp/pglite/share/postgresql/timezone/America/Cuiaba",start:4997041,end:4997975},{filename:"/tmp/pglite/share/postgresql/timezone/America/Curacao",start:4997975,end:4998152},{filename:"/tmp/pglite/share/postgresql/timezone/America/Danmarkshavn",start:4998152,end:4998599},{filename:"/tmp/pglite/share/postgresql/timezone/America/Dawson",start:4998599,end:4999628},{filename:"/tmp/pglite/share/postgresql/timezone/America/Dawson_Creek",start:4999628,end:5000311},{filename:"/tmp/pglite/share/postgresql/timezone/America/Denver",start:5000311,end:5001353},{filename:"/tmp/pglite/share/postgresql/timezone/America/Detroit",start:5001353,end:5002252},{filename:"/tmp/pglite/share/postgresql/timezone/America/Dominica",start:5002252,end:5002429},{filename:"/tmp/pglite/share/postgresql/timezone/America/Edmonton",start:5002429,end:5003399},{filename:"/tmp/pglite/share/postgresql/timezone/America/Eirunepe",start:5003399,end:5003835},{filename:"/tmp/pglite/share/postgresql/timezone/America/El_Salvador",start:5003835,end:5004011},{filename:"/tmp/pglite/share/postgresql/timezone/America/Ensenada",start:5004011,end:5005036},{filename:"/tmp/pglite/share/postgresql/timezone/America/Fort_Nelson",start:5005036,end:5006484},{filename:"/tmp/pglite/share/postgresql/timezone/America/Fort_Wayne",start:5006484,end:5007015},{filename:"/tmp/pglite/share/postgresql/timezone/America/Fortaleza",start:5007015,end:5007499},{filename:"/tmp/pglite/share/postgresql/timezone/America/Glace_Bay",start:5007499,end:5008379},{filename:"/tmp/pglite/share/postgresql/timezone/America/Godthab",start:5008379,end:5009344},{filename:"/tmp/pglite/share/postgresql/timezone/America/Goose_Bay",start:5009344,end:5010924},{filename:"/tmp/pglite/share/postgresql/timezone/America/Grand_Turk",start:5010924,end:5011777},{filename:"/tmp/pglite/share/postgresql/timezone/America/Grenada",start:5011777,end:5011954},{filename:"/tmp/pglite/share/postgresql/timezone/America/Guadeloupe",start:5011954,end:5012131},{filename:"/tmp/pglite/share/postgresql/timezone/America/Guatemala",start:5012131,end:5012343},{filename:"/tmp/pglite/share/postgresql/timezone/America/Guayaquil",start:5012343,end:5012522},{filename:"/tmp/pglite/share/postgresql/timezone/America/Guyana",start:5012522,end:5012703},{filename:"/tmp/pglite/share/postgresql/timezone/America/Halifax",start:5012703,end:5014375},{filename:"/tmp/pglite/share/postgresql/timezone/America/Havana",start:5014375,end:5015492},{filename:"/tmp/pglite/share/postgresql/timezone/America/Hermosillo",start:5015492,end:5015778},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Indianapolis",start:5015778,end:5016309},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Knox",start:5016309,end:5017325},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Marengo",start:5017325,end:5017892},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Petersburg",start:5017892,end:5018575},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Tell_City",start:5018575,end:5019097},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Vevay",start:5019097,end:5019466},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Vincennes",start:5019466,end:5020024},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indiana/Winamac",start:5020024,end:5020636},{filename:"/tmp/pglite/share/postgresql/timezone/America/Indianapolis",start:5020636,end:5021167},{filename:"/tmp/pglite/share/postgresql/timezone/America/Inuvik",start:5021167,end:5021984},{filename:"/tmp/pglite/share/postgresql/timezone/America/Iqaluit",start:5021984,end:5022839},{filename:"/tmp/pglite/share/postgresql/timezone/America/Jamaica",start:5022839,end:5023178},{filename:"/tmp/pglite/share/postgresql/timezone/America/Jujuy",start:5023178,end:5023868},{filename:"/tmp/pglite/share/postgresql/timezone/America/Juneau",start:5023868,end:5024834},{filename:"/tmp/pglite/share/postgresql/timezone/America/Kentucky/Louisville",start:5024834,end:5026076},{filename:"/tmp/pglite/share/postgresql/timezone/America/Kentucky/Monticello",start:5026076,end:5027048},{filename:"/tmp/pglite/share/postgresql/timezone/America/Knox_IN",start:5027048,end:5028064},{filename:"/tmp/pglite/share/postgresql/timezone/America/Kralendijk",start:5028064,end:5028241},{filename:"/tmp/pglite/share/postgresql/timezone/America/La_Paz",start:5028241,end:5028411},{filename:"/tmp/pglite/share/postgresql/timezone/America/Lima",start:5028411,end:5028694},{filename:"/tmp/pglite/share/postgresql/timezone/America/Los_Angeles",start:5028694,end:5029988},{filename:"/tmp/pglite/share/postgresql/timezone/America/Louisville",start:5029988,end:5031230},{filename:"/tmp/pglite/share/postgresql/timezone/America/Lower_Princes",start:5031230,end:5031407},{filename:"/tmp/pglite/share/postgresql/timezone/America/Maceio",start:5031407,end:5031909},{filename:"/tmp/pglite/share/postgresql/timezone/America/Managua",start:5031909,end:5032204},{filename:"/tmp/pglite/share/postgresql/timezone/America/Manaus",start:5032204,end:5032616},{filename:"/tmp/pglite/share/postgresql/timezone/America/Marigot",start:5032616,end:5032793},{filename:"/tmp/pglite/share/postgresql/timezone/America/Martinique",start:5032793,end:5032971},{filename:"/tmp/pglite/share/postgresql/timezone/America/Matamoros",start:5032971,end:5033408},{filename:"/tmp/pglite/share/postgresql/timezone/America/Mazatlan",start:5033408,end:5034126},{filename:"/tmp/pglite/share/postgresql/timezone/America/Mendoza",start:5034126,end:5034834},{filename:"/tmp/pglite/share/postgresql/timezone/America/Menominee",start:5034834,end:5035751},{filename:"/tmp/pglite/share/postgresql/timezone/America/Merida",start:5035751,end:5036405},{filename:"/tmp/pglite/share/postgresql/timezone/America/Metlakatla",start:5036405,end:5037e3},{filename:"/tmp/pglite/share/postgresql/timezone/America/Mexico_City",start:5037e3,end:5037773},{filename:"/tmp/pglite/share/postgresql/timezone/America/Miquelon",start:5037773,end:5038323},{filename:"/tmp/pglite/share/postgresql/timezone/America/Moncton",start:5038323,end:5039816},{filename:"/tmp/pglite/share/postgresql/timezone/America/Monterrey",start:5039816,end:5040460},{filename:"/tmp/pglite/share/postgresql/timezone/America/Montevideo",start:5040460,end:5041429},{filename:"/tmp/pglite/share/postgresql/timezone/America/Montreal",start:5041429,end:5043146},{filename:"/tmp/pglite/share/postgresql/timezone/America/Montserrat",start:5043146,end:5043323},{filename:"/tmp/pglite/share/postgresql/timezone/America/Nassau",start:5043323,end:5045040},{filename:"/tmp/pglite/share/postgresql/timezone/America/New_York",start:5045040,end:5046784},{filename:"/tmp/pglite/share/postgresql/timezone/America/Nipigon",start:5046784,end:5048501},{filename:"/tmp/pglite/share/postgresql/timezone/America/Nome",start:5048501,end:5049476},{filename:"/tmp/pglite/share/postgresql/timezone/America/Noronha",start:5049476,end:5049960},{filename:"/tmp/pglite/share/postgresql/timezone/America/North_Dakota/Beulah",start:5049960,end:5051003},{filename:"/tmp/pglite/share/postgresql/timezone/America/North_Dakota/Center",start:5051003,end:5051993},{filename:"/tmp/pglite/share/postgresql/timezone/America/North_Dakota/New_Salem",start:5051993,end:5052983},{filename:"/tmp/pglite/share/postgresql/timezone/America/Nuuk",start:5052983,end:5053948},{filename:"/tmp/pglite/share/postgresql/timezone/America/Ojinaga",start:5053948,end:5054657},{filename:"/tmp/pglite/share/postgresql/timezone/America/Panama",start:5054657,end:5054806},{filename:"/tmp/pglite/share/postgresql/timezone/America/Pangnirtung",start:5054806,end:5055661},{filename:"/tmp/pglite/share/postgresql/timezone/America/Paramaribo",start:5055661,end:5055848},{filename:"/tmp/pglite/share/postgresql/timezone/America/Phoenix",start:5055848,end:5056088},{filename:"/tmp/pglite/share/postgresql/timezone/America/Port-au-Prince",start:5056088,end:5056653},{filename:"/tmp/pglite/share/postgresql/timezone/America/Port_of_Spain",start:5056653,end:5056830},{filename:"/tmp/pglite/share/postgresql/timezone/America/Porto_Acre",start:5056830,end:5057248},{filename:"/tmp/pglite/share/postgresql/timezone/America/Porto_Velho",start:5057248,end:5057642},{filename:"/tmp/pglite/share/postgresql/timezone/America/Puerto_Rico",start:5057642,end:5057819},{filename:"/tmp/pglite/share/postgresql/timezone/America/Punta_Arenas",start:5057819,end:5059037},{filename:"/tmp/pglite/share/postgresql/timezone/America/Rainy_River",start:5059037,end:5060331},{filename:"/tmp/pglite/share/postgresql/timezone/America/Rankin_Inlet",start:5060331,end:5061138},{filename:"/tmp/pglite/share/postgresql/timezone/America/Recife",start:5061138,end:5061622},{filename:"/tmp/pglite/share/postgresql/timezone/America/Regina",start:5061622,end:5062260},{filename:"/tmp/pglite/share/postgresql/timezone/America/Resolute",start:5062260,end:5063067},{filename:"/tmp/pglite/share/postgresql/timezone/America/Rio_Branco",start:5063067,end:5063485},{filename:"/tmp/pglite/share/postgresql/timezone/America/Rosario",start:5063485,end:5064193},{filename:"/tmp/pglite/share/postgresql/timezone/America/Santa_Isabel",start:5064193,end:5065218},{filename:"/tmp/pglite/share/postgresql/timezone/America/Santarem",start:5065218,end:5065627},{filename:"/tmp/pglite/share/postgresql/timezone/America/Santiago",start:5065627,end:5066981},{filename:"/tmp/pglite/share/postgresql/timezone/America/Santo_Domingo",start:5066981,end:5067298},{filename:"/tmp/pglite/share/postgresql/timezone/America/Sao_Paulo",start:5067298,end:5068250},{filename:"/tmp/pglite/share/postgresql/timezone/America/Scoresbysund",start:5068250,end:5069234},{filename:"/tmp/pglite/share/postgresql/timezone/America/Shiprock",start:5069234,end:5070276},{filename:"/tmp/pglite/share/postgresql/timezone/America/Sitka",start:5070276,end:5071232},{filename:"/tmp/pglite/share/postgresql/timezone/America/St_Barthelemy",start:5071232,end:5071409},{filename:"/tmp/pglite/share/postgresql/timezone/America/St_Johns",start:5071409,end:5073287},{filename:"/tmp/pglite/share/postgresql/timezone/America/St_Kitts",start:5073287,end:5073464},{filename:"/tmp/pglite/share/postgresql/timezone/America/St_Lucia",start:5073464,end:5073641},{filename:"/tmp/pglite/share/postgresql/timezone/America/St_Thomas",start:5073641,end:5073818},{filename:"/tmp/pglite/share/postgresql/timezone/America/St_Vincent",start:5073818,end:5073995},{filename:"/tmp/pglite/share/postgresql/timezone/America/Swift_Current",start:5073995,end:5074363},{filename:"/tmp/pglite/share/postgresql/timezone/America/Tegucigalpa",start:5074363,end:5074557},{filename:"/tmp/pglite/share/postgresql/timezone/America/Thule",start:5074557,end:5075012},{filename:"/tmp/pglite/share/postgresql/timezone/America/Thunder_Bay",start:5075012,end:5076729},{filename:"/tmp/pglite/share/postgresql/timezone/America/Tijuana",start:5076729,end:5077754},{filename:"/tmp/pglite/share/postgresql/timezone/America/Toronto",start:5077754,end:5079471},{filename:"/tmp/pglite/share/postgresql/timezone/America/Tortola",start:5079471,end:5079648},{filename:"/tmp/pglite/share/postgresql/timezone/America/Vancouver",start:5079648,end:5080978},{filename:"/tmp/pglite/share/postgresql/timezone/America/Virgin",start:5080978,end:5081155},{filename:"/tmp/pglite/share/postgresql/timezone/America/Whitehorse",start:5081155,end:5082184},{filename:"/tmp/pglite/share/postgresql/timezone/America/Winnipeg",start:5082184,end:5083478},{filename:"/tmp/pglite/share/postgresql/timezone/America/Yakutat",start:5083478,end:5084424},{filename:"/tmp/pglite/share/postgresql/timezone/America/Yellowknife",start:5084424,end:5085394},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Casey",start:5085394,end:5085681},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Davis",start:5085681,end:5085878},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/DumontDUrville",start:5085878,end:5086032},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Macquarie",start:5086032,end:5087008},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Mawson",start:5087008,end:5087160},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/McMurdo",start:5087160,end:5088203},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Palmer",start:5088203,end:5089090},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Rothera",start:5089090,end:5089222},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/South_Pole",start:5089222,end:5090265},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Syowa",start:5090265,end:5090398},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Troll",start:5090398,end:5090575},{filename:"/tmp/pglite/share/postgresql/timezone/Antarctica/Vostok",start:5090575,end:5090745},{filename:"/tmp/pglite/share/postgresql/timezone/Arctic/Longyearbyen",start:5090745,end:5091450},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Aden",start:5091450,end:5091583},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Almaty",start:5091583,end:5092201},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Amman",start:5092201,end:5093129},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Anadyr",start:5093129,end:5093872},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Aqtau",start:5093872,end:5094478},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Aqtobe",start:5094478,end:5095093},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ashgabat",start:5095093,end:5095468},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ashkhabad",start:5095468,end:5095843},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Atyrau",start:5095843,end:5096459},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Baghdad",start:5096459,end:5097089},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Bahrain",start:5097089,end:5097241},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Baku",start:5097241,end:5097985},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Bangkok",start:5097985,end:5098137},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Barnaul",start:5098137,end:5098890},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Beirut",start:5098890,end:5099622},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Bishkek",start:5099622,end:5100240},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Brunei",start:5100240,end:5100560},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Calcutta",start:5100560,end:5100780},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Chita",start:5100780,end:5101530},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Choibalsan",start:5101530,end:5102149},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Chongqing",start:5102149,end:5102542},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Chungking",start:5102542,end:5102935},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Colombo",start:5102935,end:5103182},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Dacca",start:5103182,end:5103413},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Damascus",start:5103413,end:5104647},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Dhaka",start:5104647,end:5104878},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Dili",start:5104878,end:5105048},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Dubai",start:5105048,end:5105181},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Dushanbe",start:5105181,end:5105547},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Famagusta",start:5105547,end:5106487},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Gaza",start:5106487,end:5108933},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Harbin",start:5108933,end:5109326},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Hebron",start:5109326,end:5111790},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ho_Chi_Minh",start:5111790,end:5112026},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Hong_Kong",start:5112026,end:5112801},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Hovd",start:5112801,end:5113395},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Irkutsk",start:5113395,end:5114155},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Istanbul",start:5114155,end:5115355},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Jakarta",start:5115355,end:5115603},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Jayapura",start:5115603,end:5115774},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Jerusalem",start:5115774,end:5116848},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kabul",start:5116848,end:5117007},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kamchatka",start:5117007,end:5117734},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Karachi",start:5117734,end:5118e3},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kashgar",start:5118e3,end:5118133},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kathmandu",start:5118133,end:5118294},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Katmandu",start:5118294,end:5118455},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Khandyga",start:5118455,end:5119230},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kolkata",start:5119230,end:5119450},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Krasnoyarsk",start:5119450,end:5120191},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kuala_Lumpur",start:5120191,end:5120447},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kuching",start:5120447,end:5120767},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Kuwait",start:5120767,end:5120900},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Macao",start:5120900,end:5121691},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Macau",start:5121691,end:5122482},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Magadan",start:5122482,end:5123233},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Makassar",start:5123233,end:5123423},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Manila",start:5123423,end:5123661},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Muscat",start:5123661,end:5123794},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Nicosia",start:5123794,end:5124391},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Novokuznetsk",start:5124391,end:5125117},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Novosibirsk",start:5125117,end:5125870},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Omsk",start:5125870,end:5126611},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Oral",start:5126611,end:5127236},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Phnom_Penh",start:5127236,end:5127388},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Pontianak",start:5127388,end:5127635},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Pyongyang",start:5127635,end:5127818},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Qatar",start:5127818,end:5127970},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Qostanay",start:5127970,end:5128594},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Qyzylorda",start:5128594,end:5129218},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Rangoon",start:5129218,end:5129405},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Riyadh",start:5129405,end:5129538},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Saigon",start:5129538,end:5129774},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Sakhalin",start:5129774,end:5130529},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Samarkand",start:5130529,end:5130895},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Seoul",start:5130895,end:5131310},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Shanghai",start:5131310,end:5131703},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Singapore",start:5131703,end:5131959},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Srednekolymsk",start:5131959,end:5132701},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Taipei",start:5132701,end:5133212},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Tashkent",start:5133212,end:5133578},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Tbilisi",start:5133578,end:5134207},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Tehran",start:5134207,end:5135019},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Tel_Aviv",start:5135019,end:5136093},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Thimbu",start:5136093,end:5136247},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Thimphu",start:5136247,end:5136401},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Tokyo",start:5136401,end:5136614},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Tomsk",start:5136614,end:5137367},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ujung_Pandang",start:5137367,end:5137557},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ulaanbaatar",start:5137557,end:5138151},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ulan_Bator",start:5138151,end:5138745},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Urumqi",start:5138745,end:5138878},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Ust-Nera",start:5138878,end:5139649},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Vientiane",start:5139649,end:5139801},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Vladivostok",start:5139801,end:5140543},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Yakutsk",start:5140543,end:5141284},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Yangon",start:5141284,end:5141471},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Yekaterinburg",start:5141471,end:5142231},{filename:"/tmp/pglite/share/postgresql/timezone/Asia/Yerevan",start:5142231,end:5142939},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Azores",start:5142939,end:5144392},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Bermuda",start:5144392,end:5145416},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Canary",start:5145416,end:5145894},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Cape_Verde",start:5145894,end:5146069},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Faeroe",start:5146069,end:5146510},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Faroe",start:5146510,end:5146951},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Jan_Mayen",start:5146951,end:5147656},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Madeira",start:5147656,end:5149109},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Reykjavik",start:5149109,end:5149239},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/South_Georgia",start:5149239,end:5149371},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/St_Helena",start:5149371,end:5149501},{filename:"/tmp/pglite/share/postgresql/timezone/Atlantic/Stanley",start:5149501,end:5150290},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/ACT",start:5150290,end:5151194},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Adelaide",start:5151194,end:5152115},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Brisbane",start:5152115,end:5152404},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Broken_Hill",start:5152404,end:5153345},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Canberra",start:5153345,end:5154249},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Currie",start:5154249,end:5155252},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Darwin",start:5155252,end:5155486},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Eucla",start:5155486,end:5155800},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Hobart",start:5155800,end:5156803},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/LHI",start:5156803,end:5157495},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Lindeman",start:5157495,end:5157820},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Lord_Howe",start:5157820,end:5158512},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Melbourne",start:5158512,end:5159416},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/NSW",start:5159416,end:5160320},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/North",start:5160320,end:5160554},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Perth",start:5160554,end:5160860},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Queensland",start:5160860,end:5161149},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/South",start:5161149,end:5162070},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Sydney",start:5162070,end:5162974},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Tasmania",start:5162974,end:5163977},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Victoria",start:5163977,end:5164881},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/West",start:5164881,end:5165187},{filename:"/tmp/pglite/share/postgresql/timezone/Australia/Yancowinna",start:5165187,end:5166128},{filename:"/tmp/pglite/share/postgresql/timezone/Brazil/Acre",start:5166128,end:5166546},{filename:"/tmp/pglite/share/postgresql/timezone/Brazil/DeNoronha",start:5166546,end:5167030},{filename:"/tmp/pglite/share/postgresql/timezone/Brazil/East",start:5167030,end:5167982},{filename:"/tmp/pglite/share/postgresql/timezone/Brazil/West",start:5167982,end:5168394},{filename:"/tmp/pglite/share/postgresql/timezone/CET",start:5168394,end:5169015},{filename:"/tmp/pglite/share/postgresql/timezone/CST6CDT",start:5169015,end:5169966},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Atlantic",start:5169966,end:5171638},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Central",start:5171638,end:5172932},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Eastern",start:5172932,end:5174649},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Mountain",start:5174649,end:5175619},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Newfoundland",start:5175619,end:5177497},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Pacific",start:5177497,end:5178827},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Saskatchewan",start:5178827,end:5179465},{filename:"/tmp/pglite/share/postgresql/timezone/Canada/Yukon",start:5179465,end:5180494},{filename:"/tmp/pglite/share/postgresql/timezone/Chile/Continental",start:5180494,end:5181848},{filename:"/tmp/pglite/share/postgresql/timezone/Chile/EasterIsland",start:5181848,end:5183022},{filename:"/tmp/pglite/share/postgresql/timezone/Cuba",start:5183022,end:5184139},{filename:"/tmp/pglite/share/postgresql/timezone/EET",start:5184139,end:5184636},{filename:"/tmp/pglite/share/postgresql/timezone/EST",start:5184636,end:5184747},{filename:"/tmp/pglite/share/postgresql/timezone/EST5EDT",start:5184747,end:5185698},{filename:"/tmp/pglite/share/postgresql/timezone/Egypt",start:5185698,end:5187007},{filename:"/tmp/pglite/share/postgresql/timezone/Eire",start:5187007,end:5188503},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT",start:5188503,end:5188614},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+0",start:5188614,end:5188725},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+1",start:5188725,end:5188838},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+10",start:5188838,end:5188952},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+11",start:5188952,end:5189066},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+12",start:5189066,end:5189180},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+2",start:5189180,end:5189293},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+3",start:5189293,end:5189406},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+4",start:5189406,end:5189519},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+5",start:5189519,end:5189632},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+6",start:5189632,end:5189745},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+7",start:5189745,end:5189858},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+8",start:5189858,end:5189971},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT+9",start:5189971,end:5190084},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-0",start:5190084,end:5190195},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-1",start:5190195,end:5190309},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-10",start:5190309,end:5190424},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-11",start:5190424,end:5190539},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-12",start:5190539,end:5190654},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-13",start:5190654,end:5190769},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-14",start:5190769,end:5190884},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-2",start:5190884,end:5190998},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-3",start:5190998,end:5191112},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-4",start:5191112,end:5191226},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-5",start:5191226,end:5191340},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-6",start:5191340,end:5191454},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-7",start:5191454,end:5191568},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-8",start:5191568,end:5191682},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT-9",start:5191682,end:5191796},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/GMT0",start:5191796,end:5191907},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/Greenwich",start:5191907,end:5192018},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/UCT",start:5192018,end:5192129},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/UTC",start:5192129,end:5192240},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/Universal",start:5192240,end:5192351},{filename:"/tmp/pglite/share/postgresql/timezone/Etc/Zulu",start:5192351,end:5192462},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Amsterdam",start:5192462,end:5193565},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Andorra",start:5193565,end:5193954},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Astrakhan",start:5193954,end:5194680},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Athens",start:5194680,end:5195362},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Belfast",start:5195362,end:5196961},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Belgrade",start:5196961,end:5197439},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Berlin",start:5197439,end:5198144},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Bratislava",start:5198144,end:5198867},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Brussels",start:5198867,end:5199970},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Bucharest",start:5199970,end:5200631},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Budapest",start:5200631,end:5201397},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Busingen",start:5201397,end:5201894},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Chisinau",start:5201894,end:5202649},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Copenhagen",start:5202649,end:5203354},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Dublin",start:5203354,end:5204850},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Gibraltar",start:5204850,end:5206070},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Guernsey",start:5206070,end:5207669},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Helsinki",start:5207669,end:5208150},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Isle_of_Man",start:5208150,end:5209749},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Istanbul",start:5209749,end:5210949},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Jersey",start:5210949,end:5212548},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Kaliningrad",start:5212548,end:5213452},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Kiev",start:5213452,end:5214010},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Kirov",start:5214010,end:5214745},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Kyiv",start:5214745,end:5215303},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Lisbon",start:5215303,end:5216757},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Ljubljana",start:5216757,end:5217235},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/London",start:5217235,end:5218834},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Luxembourg",start:5218834,end:5219937},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Madrid",start:5219937,end:5220834},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Malta",start:5220834,end:5221762},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Mariehamn",start:5221762,end:5222243},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Minsk",start:5222243,end:5223051},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Monaco",start:5223051,end:5224156},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Moscow",start:5224156,end:5225064},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Nicosia",start:5225064,end:5225661},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Oslo",start:5225661,end:5226366},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Paris",start:5226366,end:5227471},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Podgorica",start:5227471,end:5227949},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Prague",start:5227949,end:5228672},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Riga",start:5228672,end:5229366},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Rome",start:5229366,end:5230313},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Samara",start:5230313,end:5231045},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/San_Marino",start:5231045,end:5231992},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Sarajevo",start:5231992,end:5232470},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Saratov",start:5232470,end:5233196},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Simferopol",start:5233196,end:5234061},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Skopje",start:5234061,end:5234539},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Sofia",start:5234539,end:5235131},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Stockholm",start:5235131,end:5235836},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Tallinn",start:5235836,end:5236511},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Tirane",start:5236511,end:5237115},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Tiraspol",start:5237115,end:5237870},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Ulyanovsk",start:5237870,end:5238630},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Uzhgorod",start:5238630,end:5239188},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Vaduz",start:5239188,end:5239685},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Vatican",start:5239685,end:5240632},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Vienna",start:5240632,end:5241290},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Vilnius",start:5241290,end:5241966},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Volgograd",start:5241966,end:5242719},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Warsaw",start:5242719,end:5243642},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Zagreb",start:5243642,end:5244120},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Zaporozhye",start:5244120,end:5244678},{filename:"/tmp/pglite/share/postgresql/timezone/Europe/Zurich",start:5244678,end:5245175},{filename:"/tmp/pglite/share/postgresql/timezone/Factory",start:5245175,end:5245288},{filename:"/tmp/pglite/share/postgresql/timezone/GB",start:5245288,end:5246887},{filename:"/tmp/pglite/share/postgresql/timezone/GB-Eire",start:5246887,end:5248486},{filename:"/tmp/pglite/share/postgresql/timezone/GMT",start:5248486,end:5248597},{filename:"/tmp/pglite/share/postgresql/timezone/GMT+0",start:5248597,end:5248708},{filename:"/tmp/pglite/share/postgresql/timezone/GMT-0",start:5248708,end:5248819},{filename:"/tmp/pglite/share/postgresql/timezone/GMT0",start:5248819,end:5248930},{filename:"/tmp/pglite/share/postgresql/timezone/Greenwich",start:5248930,end:5249041},{filename:"/tmp/pglite/share/postgresql/timezone/HST",start:5249041,end:5249153},{filename:"/tmp/pglite/share/postgresql/timezone/Hongkong",start:5249153,end:5249928},{filename:"/tmp/pglite/share/postgresql/timezone/Iceland",start:5249928,end:5250058},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Antananarivo",start:5250058,end:5250249},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Chagos",start:5250249,end:5250401},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Christmas",start:5250401,end:5250553},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Cocos",start:5250553,end:5250740},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Comoro",start:5250740,end:5250931},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Kerguelen",start:5250931,end:5251083},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Mahe",start:5251083,end:5251216},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Maldives",start:5251216,end:5251368},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Mauritius",start:5251368,end:5251547},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Mayotte",start:5251547,end:5251738},{filename:"/tmp/pglite/share/postgresql/timezone/Indian/Reunion",start:5251738,end:5251871},{filename:"/tmp/pglite/share/postgresql/timezone/Iran",start:5251871,end:5252683},{filename:"/tmp/pglite/share/postgresql/timezone/Israel",start:5252683,end:5253757},{filename:"/tmp/pglite/share/postgresql/timezone/Jamaica",start:5253757,end:5254096},{filename:"/tmp/pglite/share/postgresql/timezone/Japan",start:5254096,end:5254309},{filename:"/tmp/pglite/share/postgresql/timezone/Kwajalein",start:5254309,end:5254528},{filename:"/tmp/pglite/share/postgresql/timezone/Libya",start:5254528,end:5254959},{filename:"/tmp/pglite/share/postgresql/timezone/MET",start:5254959,end:5255580},{filename:"/tmp/pglite/share/postgresql/timezone/MST",start:5255580,end:5255691},{filename:"/tmp/pglite/share/postgresql/timezone/MST7MDT",start:5255691,end:5256642},{filename:"/tmp/pglite/share/postgresql/timezone/Mexico/BajaNorte",start:5256642,end:5257667},{filename:"/tmp/pglite/share/postgresql/timezone/Mexico/BajaSur",start:5257667,end:5258385},{filename:"/tmp/pglite/share/postgresql/timezone/Mexico/General",start:5258385,end:5259158},{filename:"/tmp/pglite/share/postgresql/timezone/NZ",start:5259158,end:5260201},{filename:"/tmp/pglite/share/postgresql/timezone/NZ-CHAT",start:5260201,end:5261009},{filename:"/tmp/pglite/share/postgresql/timezone/Navajo",start:5261009,end:5262051},{filename:"/tmp/pglite/share/postgresql/timezone/PRC",start:5262051,end:5262444},{filename:"/tmp/pglite/share/postgresql/timezone/PST8PDT",start:5262444,end:5263395},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Apia",start:5263395,end:5263802},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Auckland",start:5263802,end:5264845},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Bougainville",start:5264845,end:5265046},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Chatham",start:5265046,end:5265854},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Chuuk",start:5265854,end:5266008},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Easter",start:5266008,end:5267182},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Efate",start:5267182,end:5267524},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Enderbury",start:5267524,end:5267696},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Fakaofo",start:5267696,end:5267849},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Fiji",start:5267849,end:5268245},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Funafuti",start:5268245,end:5268379},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Galapagos",start:5268379,end:5268554},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Gambier",start:5268554,end:5268686},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Guadalcanal",start:5268686,end:5268820},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Guam",start:5268820,end:5269170},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Honolulu",start:5269170,end:5269391},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Johnston",start:5269391,end:5269612},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Kanton",start:5269612,end:5269784},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Kiritimati",start:5269784,end:5269958},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Kosrae",start:5269958,end:5270200},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Kwajalein",start:5270200,end:5270419},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Majuro",start:5270419,end:5270553},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Marquesas",start:5270553,end:5270692},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Midway",start:5270692,end:5270838},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Nauru",start:5270838,end:5271021},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Niue",start:5271021,end:5271175},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Norfolk",start:5271175,end:5271422},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Noumea",start:5271422,end:5271620},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Pago_Pago",start:5271620,end:5271766},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Palau",start:5271766,end:5271914},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Pitcairn",start:5271914,end:5272067},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Pohnpei",start:5272067,end:5272201},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Ponape",start:5272201,end:5272335},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Port_Moresby",start:5272335,end:5272489},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Rarotonga",start:5272489,end:5272895},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Saipan",start:5272895,end:5273245},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Samoa",start:5273245,end:5273391},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Tahiti",start:5273391,end:5273524},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Tarawa",start:5273524,end:5273658},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Tongatapu",start:5273658,end:5273895},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Truk",start:5273895,end:5274049},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Wake",start:5274049,end:5274183},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Wallis",start:5274183,end:5274317},{filename:"/tmp/pglite/share/postgresql/timezone/Pacific/Yap",start:5274317,end:5274471},{filename:"/tmp/pglite/share/postgresql/timezone/Poland",start:5274471,end:5275394},{filename:"/tmp/pglite/share/postgresql/timezone/Portugal",start:5275394,end:5276848},{filename:"/tmp/pglite/share/postgresql/timezone/ROC",start:5276848,end:5277359},{filename:"/tmp/pglite/share/postgresql/timezone/ROK",start:5277359,end:5277774},{filename:"/tmp/pglite/share/postgresql/timezone/Singapore",start:5277774,end:5278030},{filename:"/tmp/pglite/share/postgresql/timezone/Turkey",start:5278030,end:5279230},{filename:"/tmp/pglite/share/postgresql/timezone/UCT",start:5279230,end:5279341},{filename:"/tmp/pglite/share/postgresql/timezone/US/Alaska",start:5279341,end:5280318},{filename:"/tmp/pglite/share/postgresql/timezone/US/Aleutian",start:5280318,end:5281287},{filename:"/tmp/pglite/share/postgresql/timezone/US/Arizona",start:5281287,end:5281527},{filename:"/tmp/pglite/share/postgresql/timezone/US/Central",start:5281527,end:5283281},{filename:"/tmp/pglite/share/postgresql/timezone/US/East-Indiana",start:5283281,end:5283812},{filename:"/tmp/pglite/share/postgresql/timezone/US/Eastern",start:5283812,end:5285556},{filename:"/tmp/pglite/share/postgresql/timezone/US/Hawaii",start:5285556,end:5285777},{filename:"/tmp/pglite/share/postgresql/timezone/US/Indiana-Starke",start:5285777,end:5286793},{filename:"/tmp/pglite/share/postgresql/timezone/US/Michigan",start:5286793,end:5287692},{filename:"/tmp/pglite/share/postgresql/timezone/US/Mountain",start:5287692,end:5288734},{filename:"/tmp/pglite/share/postgresql/timezone/US/Pacific",start:5288734,end:5290028},{filename:"/tmp/pglite/share/postgresql/timezone/US/Samoa",start:5290028,end:5290174},{filename:"/tmp/pglite/share/postgresql/timezone/UTC",start:5290174,end:5290285},{filename:"/tmp/pglite/share/postgresql/timezone/Universal",start:5290285,end:5290396},{filename:"/tmp/pglite/share/postgresql/timezone/W-SU",start:5290396,end:5291304},{filename:"/tmp/pglite/share/postgresql/timezone/WET",start:5291304,end:5291798},{filename:"/tmp/pglite/share/postgresql/timezone/Zulu",start:5291798,end:5291909},{filename:"/tmp/pglite/share/postgresql/timezonesets/Africa.txt",start:5291909,end:5298882},{filename:"/tmp/pglite/share/postgresql/timezonesets/America.txt",start:5298882,end:5309889},{filename:"/tmp/pglite/share/postgresql/timezonesets/Antarctica.txt",start:5309889,end:5311023},{filename:"/tmp/pglite/share/postgresql/timezonesets/Asia.txt",start:5311023,end:5319334},{filename:"/tmp/pglite/share/postgresql/timezonesets/Atlantic.txt",start:5319334,end:5322867},{filename:"/tmp/pglite/share/postgresql/timezonesets/Australia",start:5322867,end:5324002},{filename:"/tmp/pglite/share/postgresql/timezonesets/Australia.txt",start:5324002,end:5327386},{filename:"/tmp/pglite/share/postgresql/timezonesets/Default",start:5327386,end:5354636},{filename:"/tmp/pglite/share/postgresql/timezonesets/Etc.txt",start:5354636,end:5355886},{filename:"/tmp/pglite/share/postgresql/timezonesets/Europe.txt",start:5355886,end:5364668},{filename:"/tmp/pglite/share/postgresql/timezonesets/India",start:5364668,end:5365261},{filename:"/tmp/pglite/share/postgresql/timezonesets/Indian.txt",start:5365261,end:5366522},{filename:"/tmp/pglite/share/postgresql/timezonesets/Pacific.txt",start:5366522,end:5370290},{filename:"/tmp/pglite/share/postgresql/tsearch_data/danish.stop",start:5370290,end:5370714},{filename:"/tmp/pglite/share/postgresql/tsearch_data/dutch.stop",start:5370714,end:5371167},{filename:"/tmp/pglite/share/postgresql/tsearch_data/english.stop",start:5371167,end:5371789},{filename:"/tmp/pglite/share/postgresql/tsearch_data/finnish.stop",start:5371789,end:5373368},{filename:"/tmp/pglite/share/postgresql/tsearch_data/french.stop",start:5373368,end:5374173},{filename:"/tmp/pglite/share/postgresql/tsearch_data/german.stop",start:5374173,end:5375522},{filename:"/tmp/pglite/share/postgresql/tsearch_data/hungarian.stop",start:5375522,end:5376749},{filename:"/tmp/pglite/share/postgresql/tsearch_data/hunspell_sample.affix",start:5376749,end:5376992},{filename:"/tmp/pglite/share/postgresql/tsearch_data/hunspell_sample_long.affix",start:5376992,end:5377625},{filename:"/tmp/pglite/share/postgresql/tsearch_data/hunspell_sample_long.dict",start:5377625,end:5377723},{filename:"/tmp/pglite/share/postgresql/tsearch_data/hunspell_sample_num.affix",start:5377723,end:5378185},{filename:"/tmp/pglite/share/postgresql/tsearch_data/hunspell_sample_num.dict",start:5378185,end:5378314},{filename:"/tmp/pglite/share/postgresql/tsearch_data/ispell_sample.affix",start:5378314,end:5378779},{filename:"/tmp/pglite/share/postgresql/tsearch_data/ispell_sample.dict",start:5378779,end:5378860},{filename:"/tmp/pglite/share/postgresql/tsearch_data/italian.stop",start:5378860,end:5380514},{filename:"/tmp/pglite/share/postgresql/tsearch_data/nepali.stop",start:5380514,end:5384775},{filename:"/tmp/pglite/share/postgresql/tsearch_data/norwegian.stop",start:5384775,end:5385626},{filename:"/tmp/pglite/share/postgresql/tsearch_data/portuguese.stop",start:5385626,end:5386893},{filename:"/tmp/pglite/share/postgresql/tsearch_data/russian.stop",start:5386893,end:5388128},{filename:"/tmp/pglite/share/postgresql/tsearch_data/spanish.stop",start:5388128,end:5390306},{filename:"/tmp/pglite/share/postgresql/tsearch_data/swedish.stop",start:5390306,end:5390865},{filename:"/tmp/pglite/share/postgresql/tsearch_data/synonym_sample.syn",start:5390865,end:5390938},{filename:"/tmp/pglite/share/postgresql/tsearch_data/thesaurus_sample.ths",start:5390938,end:5391411},{filename:"/tmp/pglite/share/postgresql/tsearch_data/turkish.stop",start:5391411,end:5391671},{filename:"/tmp/pglite/share/postgresql/tsearch_data/unaccent.rules",start:5391671,end:5401610},{filename:"/tmp/pglite/share/postgresql/tsearch_data/xsyn_sample.rules",start:5401610,end:5401749}],remote_package_size:5401749})})();var moduleOverrides=Object.assign({},Module),arguments_=[],thisProgram="./this.program",quit_=(e,t)=>{throw t},scriptDirectory="";function locateFile(e){return Module.locateFile?Module.locateFile(e,scriptDirectory):scriptDirectory+e}var readAsync,readBinary;if(ENVIRONMENT_IS_NODE){var fs=require("fs"),nodePath=require("path");import.meta.url.startsWith("data:")||(scriptDirectory=nodePath.dirname(require("url").fileURLToPath(import.meta.url))+"/"),readBinary=e=>{e=isFileURI(e)?new URL(e):e;var t=fs.readFileSync(e);return t},readAsync=async(e,t=!0)=>{e=isFileURI(e)?new URL(e):e;var I=fs.readFileSync(e,t?void 0:"utf8");return I},!Module.thisProgram&&process.argv.length>1&&(thisProgram=process.argv[1].replace(/\\/g,"/")),arguments_=process.argv.slice(2),quit_=(e,t)=>{throw process.exitCode=e,t}}else(ENVIRONMENT_IS_WEB||ENVIRONMENT_IS_WORKER)&&(ENVIRONMENT_IS_WORKER?scriptDirectory=self.location.href:typeof document<"u"&&document.currentScript&&(scriptDirectory=document.currentScript.src),_scriptName&&(scriptDirectory=_scriptName),scriptDirectory.startsWith("blob:")?scriptDirectory="":scriptDirectory=scriptDirectory.substr(0,scriptDirectory.replace(/[?#].*/,"").lastIndexOf("/")+1),readAsync=async e=>{var t=await fetch(e,{credentials:"same-origin"});if(t.ok)return t.arrayBuffer();throw new Error(t.status+" : "+t.url)});var out=Module.print||console.log.bind(console),err=Module.printErr||console.error.bind(console);Object.assign(Module,moduleOverrides),moduleOverrides=null,Module.arguments&&(arguments_=Module.arguments),Module.thisProgram&&(thisProgram=Module.thisProgram);var dynamicLibraries=Module.dynamicLibraries||[],wasmBinary=Module.wasmBinary,wasmMemory,ABORT=!1,EXITSTATUS;function assert(e,t){e||abort(t)}var HEAP8,HEAPU8,HEAP16,HEAPU16,HEAP32,HEAPU32,HEAPF32,HEAP64,HEAPF64;function updateMemoryViews(){var e=wasmMemory.buffer;Module.HEAP8=HEAP8=new Int8Array(e),Module.HEAP16=HEAP16=new Int16Array(e),Module.HEAPU8=HEAPU8=new Uint8Array(e),Module.HEAPU16=HEAPU16=new Uint16Array(e),Module.HEAP32=HEAP32=new Int32Array(e),Module.HEAPU32=HEAPU32=new Uint32Array(e),Module.HEAPF32=HEAPF32=new Float32Array(e),Module.HEAPF64=HEAPF64=new Float64Array(e),Module.HEAP64=HEAP64=new BigInt64Array(e),Module.HEAPU64=new BigUint64Array(e)}if(Module.wasmMemory)wasmMemory=Module.wasmMemory;else{var INITIAL_MEMORY=Module.INITIAL_MEMORY||134217728;wasmMemory=new WebAssembly.Memory({initial:INITIAL_MEMORY/65536,maximum:32768})}updateMemoryViews();var __ATPRERUN__=[],__ATINIT__=[],__ATMAIN__=[],__ATPOSTRUN__=[],__RELOC_FUNCS__=[],runtimeInitialized=!1;function preRun(){if(Module.preRun)for(typeof Module.preRun=="function"&&(Module.preRun=[Module.preRun]);Module.preRun.length;)addOnPreRun(Module.preRun.shift());callRuntimeCallbacks(__ATPRERUN__)}function initRuntime(){runtimeInitialized=!0,callRuntimeCallbacks(__RELOC_FUNCS__),!Module.noFSInit&&!FS.initialized&&FS.init(),FS.ignorePermissions=!1,SOCKFS.root=FS.mount(SOCKFS,{},null),PIPEFS.root=FS.mount(PIPEFS,{},null),callRuntimeCallbacks(__ATINIT__)}function preMain(){callRuntimeCallbacks(__ATMAIN__)}function postRun(){if(Module.postRun)for(typeof Module.postRun=="function"&&(Module.postRun=[Module.postRun]);Module.postRun.length;)addOnPostRun(Module.postRun.shift());callRuntimeCallbacks(__ATPOSTRUN__)}function addOnPreRun(e){__ATPRERUN__.unshift(e)}function addOnInit(e){__ATINIT__.unshift(e)}function addOnPostRun(e){__ATPOSTRUN__.unshift(e)}var runDependencies=0,dependenciesFulfilled=null;function addRunDependency(e){var t;runDependencies++,(t=Module.monitorRunDependencies)==null||t.call(Module,runDependencies)}function removeRunDependency(e){var I;if(runDependencies--,(I=Module.monitorRunDependencies)==null||I.call(Module,runDependencies),runDependencies==0&&dependenciesFulfilled){var t=dependenciesFulfilled;dependenciesFulfilled=null,t()}}function abort(e){var I;(I=Module.onAbort)==null||I.call(Module,e),e="Aborted("+e+")",err(e),ABORT=!0,e+=". Build with -sASSERTIONS for more info.";var t=new WebAssembly.RuntimeError(e);throw readyPromiseReject(t),t}var dataURIPrefix="data:application/octet-stream;base64,",isDataURI=e=>e.startsWith(dataURIPrefix),isFileURI=e=>e.startsWith("file://");function findWasmBinary(){if(Module.locateFile){var e="postgres.wasm";return isDataURI(e)?e:locateFile(e)}return new URL("/shaharit-grade9-demo/assets/postgres-CyuUVpXN.wasm",import.meta.url).href}var wasmBinaryFile;function getBinarySync(e){if(e==wasmBinaryFile&&wasmBinary)return new Uint8Array(wasmBinary);if(readBinary)return readBinary(e);throw"both async and sync fetching of the wasm failed"}async function getWasmBinary(e){if(!wasmBinary)try{var t=await readAsync(e);return new Uint8Array(t)}catch{}return getBinarySync(e)}async function instantiateArrayBuffer(e,t){try{var I=await getWasmBinary(e),B=await WebAssembly.instantiate(I,t);return B}catch(tr){err(`failed to asynchronously prepare wasm: ${tr}`),abort(tr)}}async function instantiateAsync(e,t,I){if(!e&&typeof WebAssembly.instantiateStreaming=="function"&&!isDataURI(t)&&!ENVIRONMENT_IS_NODE&&typeof fetch=="function")try{var B=fetch(t,{credentials:"same-origin"}),tr=await WebAssembly.instantiateStreaming(B,I);return tr}catch(rr){err(`wasm streaming compile failed: ${rr}`),err("falling back to ArrayBuffer instantiation")}return instantiateArrayBuffer(t,I)}function getWasmImports(){return{env:wasmImports,wasi_snapshot_preview1:wasmImports,"GOT.mem":new Proxy(wasmImports,GOTHandler),"GOT.func":new Proxy(wasmImports,GOTHandler)}}async function createWasm(){function e(tr,rr){wasmExports=tr.exports,wasmExports=relocateExports(wasmExports,16777216);var ir=getDylinkMetadata(rr);return ir.neededDynlibs&&(dynamicLibraries=ir.neededDynlibs.concat(dynamicLibraries)),mergeLibSymbols(wasmExports),LDSO.init(),loadDylibs(),addOnInit(wasmExports.__wasm_call_ctors),__RELOC_FUNCS__.push(wasmExports.__wasm_apply_data_relocs),removeRunDependency(),wasmExports}addRunDependency();function t(tr){e(tr.instance,tr.module)}var I=getWasmImports();if(Module.instantiateWasm)try{return Module.instantiateWasm(I,e)}catch(tr){err(`Module.instantiateWasm callback failed with error: ${tr}`),readyPromiseReject(tr)}wasmBinaryFile??(wasmBinaryFile=findWasmBinary());try{var B=await instantiateAsync(wasmBinary,wasmBinaryFile,I);return t(B),B}catch(tr){readyPromiseReject(tr);return}}var ASM_CONSTS={18792944:e=>{Module.is_worker=typeof WorkerGlobalScope<"u"&&self instanceof WorkerGlobalScope,Module.FD_BUFFER_MAX=e,Module.emscripten_copy_to=console.warn},18793117:()=>{Module.postMessage=function(e){console.log("# 1252: onCustomMessage:",__FILE__,e)}},18793242:()=>{if(Module.is_worker){let e=function(t){console.log("onCustomMessage:",t)};Module.onCustomMessage=e}else Module.postMessage=function(e){switch(e.type){case"raw":{stringToUTF8(e.data,shm_rawinput,Module.FD_BUFFER_MAX);break}case"stdin":{stringToUTF8(e.data,1,Module.FD_BUFFER_MAX);break}case"rcon":{stringToUTF8(e.data,shm_rcon,Module.FD_BUFFER_MAX);break}default:console.warn("custom_postMessage?",e)}}}};function is_web_env(){try{if(window)return 1}catch{return 0}}is_web_env.sig="i";class ExitStatus{constructor(t){P$2(this,"name","ExitStatus"),this.message=`Program terminated with exit(${t})`,this.status=t}}var GOT={},currentModuleWeakSymbols=new Set([]),GOTHandler={get(e,t){var I=GOT[t];return I||(I=GOT[t]=new WebAssembly.Global({value:"i32",mutable:!0})),currentModuleWeakSymbols.has(t)||(I.required=!0),I}},callRuntimeCallbacks=e=>{for(;e.length>0;)e.shift()(Module)},UTF8Decoder=typeof TextDecoder<"u"?new TextDecoder:void 0,UTF8ArrayToString=(e,t=0,I=NaN)=>{for(var B=t+I,tr=t;e[tr]&&!(tr>=B);)++tr;if(tr-t>16&&e.buffer&&UTF8Decoder)return UTF8Decoder.decode(e.subarray(t,tr));for(var rr="";t<tr;){var ir=e[t++];if(!(ir&128)){rr+=String.fromCharCode(ir);continue}var lr=e[t++]&63;if((ir&224)==192){rr+=String.fromCharCode((ir&31)<<6|lr);continue}var _r=e[t++]&63;if((ir&240)==224?ir=(ir&15)<<12|lr<<6|_r:ir=(ir&7)<<18|lr<<12|_r<<6|e[t++]&63,ir<65536)rr+=String.fromCharCode(ir);else{var dr=ir-65536;rr+=String.fromCharCode(55296|dr>>10,56320|dr&1023)}}return rr},getDylinkMetadata=e=>{var t=0,I=0;function B(){return e[t++]}function tr(){for(var Gr=0,Qr=1;;){var ss=e[t++];if(Gr+=(ss&127)*Qr,Qr*=128,!(ss&128))break}return Gr}function rr(){var Gr=tr();return t+=Gr,UTF8ArrayToString(e,t-Gr,Gr)}function ir(Gr,Qr){if(Gr)throw new Error(Qr)}var lr="dylink.0";if(e instanceof WebAssembly.Module){var _r=WebAssembly.Module.customSections(e,lr);_r.length===0&&(lr="dylink",_r=WebAssembly.Module.customSections(e,lr)),ir(_r.length===0,"need dylink section"),e=new Uint8Array(_r[0]),I=e.length}else{var dr=new Uint32Array(new Uint8Array(e.subarray(0,24)).buffer),fr=dr[0]==1836278016;ir(!fr,"need to see wasm magic number"),ir(e[8]!==0,"need the dylink section to be first"),t=9;var wr=tr();I=t+wr,lr=rr()}var xr={neededDynlibs:[],tlsExports:new Set,weakImports:new Set};if(lr=="dylink"){xr.memorySize=tr(),xr.memoryAlign=tr(),xr.tableSize=tr(),xr.tableAlign=tr();for(var vr=tr(),Mr=0;Mr<vr;++Mr){var Ar=rr();xr.neededDynlibs.push(Ar)}}else{ir(lr!=="dylink.0");for(var Ir=1,Cr=2,gr=3,hr=4,yr=256,$r=3,zr=1;t<I;){var Dr=B(),es=tr();if(Dr===Ir)xr.memorySize=tr(),xr.memoryAlign=tr(),xr.tableSize=tr(),xr.tableAlign=tr();else if(Dr===Cr)for(var vr=tr(),Mr=0;Mr<vr;++Mr)Ar=rr(),xr.neededDynlibs.push(Ar);else if(Dr===gr)for(var rs=tr();rs--;){var ns=rr(),Or=tr();Or&yr&&xr.tlsExports.add(ns)}else if(Dr===hr)for(var rs=tr();rs--;){rr();var ns=rr(),Or=tr();(Or&$r)==zr&&xr.weakImports.add(ns)}else t+=es}}return xr};function getValue(e,t="i8"){switch(t.endsWith("*")&&(t="*"),t){case"i1":return HEAP8[e];case"i8":return HEAP8[e];case"i16":return HEAP16[e>>1];case"i32":return HEAP32[e>>2];case"i64":return HEAP64[e>>3];case"float":return HEAPF32[e>>2];case"double":return HEAPF64[e>>3];case"*":return HEAPU32[e>>2];default:abort(`invalid type for getValue: ${t}`)}}var newDSO=(e,t,I)=>{var B={refcount:1/0,name:e,exports:I,global:!0};return LDSO.loadedLibsByName[e]=B,t!=null&&(LDSO.loadedLibsByHandle[t]=B),B},LDSO={loadedLibsByName:{},loadedLibsByHandle:{},init(){newDSO("__main__",0,wasmImports)}},___heap_base=23144432,alignMemory=(e,t)=>Math.ceil(e/t)*t,getMemory=e=>{if(runtimeInitialized)return _calloc(e,1);var t=___heap_base,I=t+alignMemory(e,16);return ___heap_base=I,GOT.__heap_base.value=I,t},isInternalSym=e=>["__cpp_exception","__c_longjmp","__wasm_apply_data_relocs","__dso_handle","__tls_size","__tls_align","__set_stack_limits","_emscripten_tls_init","__wasm_init_tls","__wasm_call_ctors","__start_em_asm","__stop_em_asm","__start_em_js","__stop_em_js"].includes(e)||e.startsWith("__em_js__"),uleb128Encode=(e,t)=>{e<128?t.push(e):t.push(e%128|128,e>>7)},sigToWasmTypes=e=>{for(var t={i:"i32",j:"i64",f:"f32",d:"f64",e:"externref",p:"i32"},I={parameters:[],results:e[0]=="v"?[]:[t[e[0]]]},B=1;B<e.length;++B)I.parameters.push(t[e[B]]);return I},generateFuncType=(e,t)=>{var I=e.slice(0,1),B=e.slice(1),tr={i:127,p:127,j:126,f:125,d:124,e:111};t.push(96),uleb128Encode(B.length,t);for(var rr=0;rr<B.length;++rr)t.push(tr[B[rr]]);I=="v"?t.push(0):t.push(1,tr[I])},convertJsFunctionToWasm=(e,t)=>{if(typeof WebAssembly.Function=="function")return new WebAssembly.Function(sigToWasmTypes(t),e);var I=[1];generateFuncType(t,I);var B=[0,97,115,109,1,0,0,0,1];uleb128Encode(I.length,B),B.push(...I),B.push(2,7,1,1,101,1,102,0,0,7,5,1,1,102,0,0);var tr=new WebAssembly.Module(new Uint8Array(B)),rr=new WebAssembly.Instance(tr,{e:{f:e}}),ir=rr.exports.f;return ir},wasmTableMirror=[],wasmTable=new WebAssembly.Table({initial:5360,element:"anyfunc"}),getWasmTableEntry=e=>{var t=wasmTableMirror[e];return t||(e>=wasmTableMirror.length&&(wasmTableMirror.length=e+1),wasmTableMirror[e]=t=wasmTable.get(e)),t},updateTableMap=(e,t)=>{if(functionsInTableMap)for(var I=e;I<e+t;I++){var B=getWasmTableEntry(I);B&&functionsInTableMap.set(B,I)}},functionsInTableMap,getFunctionAddress=e=>(functionsInTableMap||(functionsInTableMap=new WeakMap,updateTableMap(0,wasmTable.length)),functionsInTableMap.get(e)||0),freeTableIndexes=[],getEmptyTableSlot=()=>{if(freeTableIndexes.length)return freeTableIndexes.pop();try{wasmTable.grow(1)}catch(e){throw e instanceof RangeError?"Unable to grow wasm table. Set ALLOW_TABLE_GROWTH.":e}return wasmTable.length-1},setWasmTableEntry=(e,t)=>{wasmTable.set(e,t),wasmTableMirror[e]=wasmTable.get(e)},addFunction=(e,t)=>{var I=getFunctionAddress(e);if(I)return I;var B=getEmptyTableSlot();try{setWasmTableEntry(B,e)}catch(rr){if(!(rr instanceof TypeError))throw rr;var tr=convertJsFunctionToWasm(e,t);setWasmTableEntry(B,tr)}return functionsInTableMap.set(e,B),B},updateGOT=(e,t)=>{for(var I in e)if(!isInternalSym(I)){var B=e[I];GOT[I]||(GOT[I]=new WebAssembly.Global({value:"i32",mutable:!0})),GOT[I].value==0&&(typeof B=="function"?GOT[I].value=addFunction(B):typeof B=="number"?GOT[I].value=B:err(`unhandled export type for '${I}': ${typeof B}`))}},relocateExports=(e,t,I)=>{var B={};for(var tr in e){var rr=e[tr];typeof rr=="object"&&(rr=rr.value),typeof rr=="number"&&(rr+=t),B[tr]=rr}return updateGOT(B),B},isSymbolDefined=e=>{var t=wasmImports[e];return!(!t||t.stub)},dynCall=(e,t,I=[])=>{var B=getWasmTableEntry(t)(...I);return B},stackSave=()=>_emscripten_stack_get_current(),stackRestore=e=>__emscripten_stack_restore(e),createInvokeFunction=e=>(t,...I)=>{var B=stackSave();try{return dynCall(e,t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;if(_setThrew(1,0),e[0]=="j")return 0n}},resolveGlobalSymbol=(e,t=!1)=>{var I;return isSymbolDefined(e)?I=wasmImports[e]:e.startsWith("invoke_")&&(I=wasmImports[e]=createInvokeFunction(e.split("_")[1])),{sym:I,name:e}},UTF8ToString=(e,t)=>e?UTF8ArrayToString(HEAPU8,e,t):"",loadWebAssemblyModule=(binary,flags,libName,localScope,handle)=>{var metadata=getDylinkMetadata(binary);currentModuleWeakSymbols=metadata.weakImports;function loadModule(){var firstLoad=!handle||!HEAP8[handle+8];if(firstLoad){var memAlign=Math.pow(2,metadata.memoryAlign),memoryBase=metadata.memorySize?alignMemory(getMemory(metadata.memorySize+memAlign),memAlign):0,tableBase=metadata.tableSize?wasmTable.length:0;handle&&(HEAP8[handle+8]=1,HEAPU32[handle+12>>2]=memoryBase,HEAP32[handle+16>>2]=metadata.memorySize,HEAPU32[handle+20>>2]=tableBase,HEAP32[handle+24>>2]=metadata.tableSize)}else memoryBase=HEAPU32[handle+12>>2],tableBase=HEAPU32[handle+20>>2];var tableGrowthNeeded=tableBase+metadata.tableSize-wasmTable.length;tableGrowthNeeded>0&&wasmTable.grow(tableGrowthNeeded);var moduleExports;function resolveSymbol(e){var t=resolveGlobalSymbol(e).sym;return!t&&localScope&&(t=localScope[e]),t||(t=moduleExports[e]),t}var proxyHandler={get(e,t){switch(t){case"__memory_base":return memoryBase;case"__table_base":return tableBase}if(t in wasmImports&&!wasmImports[t].stub)return wasmImports[t];if(!(t in e)){var I;e[t]=(...B)=>(I||(I=resolveSymbol(t)),I(...B))}return e[t]}},proxy=new Proxy({},proxyHandler),info={"GOT.mem":new Proxy({},GOTHandler),"GOT.func":new Proxy({},GOTHandler),env:proxy,wasi_snapshot_preview1:proxy};function postInstantiation(module,instance){updateTableMap(tableBase,metadata.tableSize),moduleExports=relocateExports(instance.exports,memoryBase),flags.allowUndefined||reportUndefinedSymbols();function addEmAsm(addr,body){for(var args=[],arity=0;arity<16&&body.indexOf("$"+arity)!=-1;arity++)args.push("$"+arity);args=args.join(",");var func=`(${args}) => { ${body} };`;ASM_CONSTS[start]=eval(func)}if("__start_em_asm"in moduleExports)for(var start=moduleExports.__start_em_asm,stop=moduleExports.__stop_em_asm;start<stop;){var jsString=UTF8ToString(start);addEmAsm(start,jsString),start=HEAPU8.indexOf(0,start)+1}function addEmJs(name,cSig,body){var jsArgs=[];if(cSig=cSig.slice(1,-1),cSig!="void"){cSig=cSig.split(",");for(var i in cSig){var jsArg=cSig[i].split(" ").pop();jsArgs.push(jsArg.replaceAll("*",""))}}var func=`(${jsArgs}) => ${body};`;moduleExports[name]=eval(func)}for(var name in moduleExports)if(name.startsWith("__em_js__")){var start=moduleExports[name],jsString=UTF8ToString(start),parts=jsString.split("<::>");addEmJs(name.replace("__em_js__",""),parts[0],parts[1]),delete moduleExports[name]}var applyRelocs=moduleExports.__wasm_apply_data_relocs;applyRelocs&&(runtimeInitialized?applyRelocs():__RELOC_FUNCS__.push(applyRelocs));var init=moduleExports.__wasm_call_ctors;return init&&(runtimeInitialized?init():__ATINIT__.push(init)),moduleExports}if(flags.loadAsync){if(binary instanceof WebAssembly.Module){var instance=new WebAssembly.Instance(binary,info);return Promise.resolve(postInstantiation(binary,instance))}return WebAssembly.instantiate(binary,info).then(e=>postInstantiation(e.module,e.instance))}var module=binary instanceof WebAssembly.Module?binary:new WebAssembly.Module(binary),instance=new WebAssembly.Instance(module,info);return postInstantiation(module,instance)}return flags.loadAsync?metadata.neededDynlibs.reduce((e,t)=>e.then(()=>loadDynamicLibrary(t,flags,localScope)),Promise.resolve()).then(loadModule):(metadata.neededDynlibs.forEach(e=>loadDynamicLibrary(e,flags,localScope)),loadModule())},mergeLibSymbols=(e,t)=>{for(var[I,B]of Object.entries(e)){let tr=ir=>{isSymbolDefined(ir)||(wasmImports[ir]=B)};tr(I);let rr="__main_argc_argv";I=="main"&&tr(rr),I==rr&&tr("main")}},asyncLoad=async e=>{var t=await readAsync(e);return new Uint8Array(t)},preloadPlugins=Module.preloadPlugins||[],registerWasmPlugin=()=>{var e={promiseChainEnd:Promise.resolve(),canHandle:t=>!Module.noWasmDecoding&&t.endsWith(".so"),handle:(t,I,B,tr)=>{e.promiseChainEnd=e.promiseChainEnd.then(()=>loadWebAssemblyModule(t,{loadAsync:!0,nodelete:!0},I,{})).then(rr=>{preloadedWasm[I]=rr,B(t)},rr=>{err(`failed to instantiate wasm: ${I}: ${rr}`),tr()})}};preloadPlugins.push(e)},preloadedWasm={};function loadDynamicLibrary(e,t={global:!0,nodelete:!0},I,B){var tr=LDSO.loadedLibsByName[e];if(tr)return t.global?tr.global||(tr.global=!0,mergeLibSymbols(tr.exports)):I&&Object.assign(I,tr.exports),t.nodelete&&tr.refcount!==1/0&&(tr.refcount=1/0),tr.refcount++,B&&(LDSO.loadedLibsByHandle[B]=tr),t.loadAsync?Promise.resolve(!0):!0;tr=newDSO(e,B,"loading"),tr.refcount=t.nodelete?1/0:1,tr.global=t.global;function rr(){if(B){var _r=HEAPU32[B+28>>2],dr=HEAPU32[B+32>>2];if(_r&&dr){var fr=HEAP8.slice(_r,_r+dr);return t.loadAsync?Promise.resolve(fr):fr}}var wr=locateFile(e);if(t.loadAsync)return asyncLoad(wr);if(!readBinary)throw new Error(`${wr}: file not found, and synchronous loading of external files is not available`);return readBinary(wr)}function ir(){var _r=preloadedWasm[e];return _r?t.loadAsync?Promise.resolve(_r):_r:t.loadAsync?rr().then(dr=>loadWebAssemblyModule(dr,t,e,I,B)):loadWebAssemblyModule(rr(),t,e,I,B)}function lr(_r){tr.global?mergeLibSymbols(_r):I&&Object.assign(I,_r),tr.exports=_r}return t.loadAsync?ir().then(_r=>(lr(_r),!0)):(lr(ir()),!0)}var reportUndefinedSymbols=()=>{for(var[e,t]of Object.entries(GOT))if(t.value==0){var I=resolveGlobalSymbol(e,!0).sym;if(!I&&!t.required)continue;if(typeof I=="function")t.value=addFunction(I,I.sig);else if(typeof I=="number")t.value=I;else throw new Error(`bad export type for '${e}': ${typeof I}`)}},loadDylibs=()=>{if(!dynamicLibraries.length){reportUndefinedSymbols();return}addRunDependency(),dynamicLibraries.reduce((e,t)=>e.then(()=>loadDynamicLibrary(t,{loadAsync:!0,global:!0,nodelete:!0,allowUndefined:!0})),Promise.resolve()).then(()=>{reportUndefinedSymbols(),removeRunDependency()})},noExitRuntime=Module.noExitRuntime||!0;function setValue(e,t,I="i8"){switch(I.endsWith("*")&&(I="*"),I){case"i1":HEAP8[e]=t;break;case"i8":HEAP8[e]=t;break;case"i16":HEAP16[e>>1]=t;break;case"i32":HEAP32[e>>2]=t;break;case"i64":HEAP64[e>>3]=BigInt(t);break;case"float":HEAPF32[e>>2]=t;break;case"double":HEAPF64[e>>3]=t;break;case"*":HEAPU32[e>>2]=t;break;default:abort(`invalid type for setValue: ${I}`)}}var ___assert_fail=(e,t,I,B)=>abort(`Assertion failed: ${UTF8ToString(e)}, at: `+[t?UTF8ToString(t):"unknown filename",I,B?UTF8ToString(B):"unknown function"]);___assert_fail.sig="vppip";var ___call_sighandler=(e,t)=>getWasmTableEntry(e)(t);___call_sighandler.sig="vpi";var ___memory_base=new WebAssembly.Global({value:"i32",mutable:!1},16777216),___stack_pointer=new WebAssembly.Global({value:"i32",mutable:!0},23144432),PATH={isAbs:e=>e.charAt(0)==="/",splitPath:e=>{var t=/^(\/?|)([\s\S]*?)((?:\.{1,2}|[^\/]+?|)(\.[^.\/]*|))(?:[\/]*)$/;return t.exec(e).slice(1)},normalizeArray:(e,t)=>{for(var I=0,B=e.length-1;B>=0;B--){var tr=e[B];tr==="."?e.splice(B,1):tr===".."?(e.splice(B,1),I++):I&&(e.splice(B,1),I--)}if(t)for(;I;I--)e.unshift("..");return e},normalize:e=>{var t=PATH.isAbs(e),I=e.substr(-1)==="/";return e=PATH.normalizeArray(e.split("/").filter(B=>!!B),!t).join("/"),!e&&!t&&(e="."),e&&I&&(e+="/"),(t?"/":"")+e},dirname:e=>{var t=PATH.splitPath(e),I=t[0],B=t[1];return!I&&!B?".":(B&&(B=B.substr(0,B.length-1)),I+B)},basename:e=>{if(e==="/")return"/";e=PATH.normalize(e),e=e.replace(/\/$/,"");var t=e.lastIndexOf("/");return t===-1?e:e.substr(t+1)},join:(...e)=>PATH.normalize(e.join("/")),join2:(e,t)=>PATH.normalize(e+"/"+t)},initRandomFill=()=>{if(typeof crypto=="object"&&typeof crypto.getRandomValues=="function")return B=>crypto.getRandomValues(B);if(ENVIRONMENT_IS_NODE)try{var e=require("crypto"),t=e.randomFillSync;if(t)return B=>e.randomFillSync(B);var I=e.randomBytes;return B=>(B.set(I(B.byteLength)),B)}catch{}abort("initRandomDevice")},randomFill=e=>(randomFill=initRandomFill())(e),PATH_FS={resolve:(...e)=>{for(var t="",I=!1,B=e.length-1;B>=-1&&!I;B--){var tr=B>=0?e[B]:FS.cwd();if(typeof tr!="string")throw new TypeError("Arguments to path.resolve must be strings");if(!tr)return"";t=tr+"/"+t,I=PATH.isAbs(tr)}return t=PATH.normalizeArray(t.split("/").filter(rr=>!!rr),!I).join("/"),(I?"/":"")+t||"."},relative:(e,t)=>{e=PATH_FS.resolve(e).substr(1),t=PATH_FS.resolve(t).substr(1);function I(dr){for(var fr=0;fr<dr.length&&dr[fr]==="";fr++);for(var wr=dr.length-1;wr>=0&&dr[wr]==="";wr--);return fr>wr?[]:dr.slice(fr,wr-fr+1)}for(var B=I(e.split("/")),tr=I(t.split("/")),rr=Math.min(B.length,tr.length),ir=rr,lr=0;lr<rr;lr++)if(B[lr]!==tr[lr]){ir=lr;break}for(var _r=[],lr=ir;lr<B.length;lr++)_r.push("..");return _r=_r.concat(tr.slice(ir)),_r.join("/")}},FS_stdin_getChar_buffer=[],lengthBytesUTF8=e=>{for(var t=0,I=0;I<e.length;++I){var B=e.charCodeAt(I);B<=127?t++:B<=2047?t+=2:B>=55296&&B<=57343?(t+=4,++I):t+=3}return t},stringToUTF8Array=(e,t,I,B)=>{if(!(B>0))return 0;for(var tr=I,rr=I+B-1,ir=0;ir<e.length;++ir){var lr=e.charCodeAt(ir);if(lr>=55296&&lr<=57343){var _r=e.charCodeAt(++ir);lr=65536+((lr&1023)<<10)|_r&1023}if(lr<=127){if(I>=rr)break;t[I++]=lr}else if(lr<=2047){if(I+1>=rr)break;t[I++]=192|lr>>6,t[I++]=128|lr&63}else if(lr<=65535){if(I+2>=rr)break;t[I++]=224|lr>>12,t[I++]=128|lr>>6&63,t[I++]=128|lr&63}else{if(I+3>=rr)break;t[I++]=240|lr>>18,t[I++]=128|lr>>12&63,t[I++]=128|lr>>6&63,t[I++]=128|lr&63}}return t[I]=0,I-tr};function intArrayFromString(e,t,I){var B=lengthBytesUTF8(e)+1,tr=new Array(B),rr=stringToUTF8Array(e,tr,0,tr.length);return tr.length=rr,tr}var FS_stdin_getChar=()=>{if(!FS_stdin_getChar_buffer.length){var e=null;if(ENVIRONMENT_IS_NODE){var t=256,I=Buffer.alloc(t),B=0,tr=process.stdin.fd;try{B=fs.readSync(tr,I,0,t)}catch(rr){if(rr.toString().includes("EOF"))B=0;else throw rr}B>0&&(e=I.slice(0,B).toString("utf-8"))}else typeof window<"u"&&typeof window.prompt=="function"&&(e=window.prompt("Input: "),e!==null&&(e+=`
`));if(!e)return null;FS_stdin_getChar_buffer=intArrayFromString(e)}return FS_stdin_getChar_buffer.shift()},TTY={ttys:[],init(){},shutdown(){},register(e,t){TTY.ttys[e]={input:[],output:[],ops:t},FS.registerDevice(e,TTY.stream_ops)},stream_ops:{open(e){var t=TTY.ttys[e.node.rdev];if(!t)throw new FS.ErrnoError(43);e.tty=t,e.seekable=!1},close(e){e.tty.ops.fsync(e.tty)},fsync(e){e.tty.ops.fsync(e.tty)},read(e,t,I,B,tr){if(!e.tty||!e.tty.ops.get_char)throw new FS.ErrnoError(60);for(var rr=0,ir=0;ir<B;ir++){var lr;try{lr=e.tty.ops.get_char(e.tty)}catch{throw new FS.ErrnoError(29)}if(lr===void 0&&rr===0)throw new FS.ErrnoError(6);if(lr==null)break;rr++,t[I+ir]=lr}return rr&&(e.node.atime=Date.now()),rr},write(e,t,I,B,tr){if(!e.tty||!e.tty.ops.put_char)throw new FS.ErrnoError(60);try{for(var rr=0;rr<B;rr++)e.tty.ops.put_char(e.tty,t[I+rr])}catch{throw new FS.ErrnoError(29)}return B&&(e.node.mtime=e.node.ctime=Date.now()),rr}},default_tty_ops:{get_char(e){return FS_stdin_getChar()},put_char(e,t){t===null||t===10?(out(UTF8ArrayToString(e.output)),e.output=[]):t!=0&&e.output.push(t)},fsync(e){e.output&&e.output.length>0&&(out(UTF8ArrayToString(e.output)),e.output=[])},ioctl_tcgets(e){return{c_iflag:25856,c_oflag:5,c_cflag:191,c_lflag:35387,c_cc:[3,28,127,21,4,0,1,0,17,19,26,0,18,15,23,22,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}},ioctl_tcsets(e,t,I){return 0},ioctl_tiocgwinsz(e){return[24,80]}},default_tty1_ops:{put_char(e,t){t===null||t===10?(err(UTF8ArrayToString(e.output)),e.output=[]):t!=0&&e.output.push(t)},fsync(e){e.output&&e.output.length>0&&(err(UTF8ArrayToString(e.output)),e.output=[])}}},zeroMemory=(e,t)=>{HEAPU8.fill(0,e,e+t)},mmapAlloc=e=>{e=alignMemory(e,65536);var t=_emscripten_builtin_memalign(65536,e);return t&&zeroMemory(t,e),t},MEMFS={ops_table:null,mount(e){return MEMFS.createNode(null,"/",16895,0)},createNode(e,t,I,B){if(FS.isBlkdev(I)||FS.isFIFO(I))throw new FS.ErrnoError(63);MEMFS.ops_table||(MEMFS.ops_table={dir:{node:{getattr:MEMFS.node_ops.getattr,setattr:MEMFS.node_ops.setattr,lookup:MEMFS.node_ops.lookup,mknod:MEMFS.node_ops.mknod,rename:MEMFS.node_ops.rename,unlink:MEMFS.node_ops.unlink,rmdir:MEMFS.node_ops.rmdir,readdir:MEMFS.node_ops.readdir,symlink:MEMFS.node_ops.symlink},stream:{llseek:MEMFS.stream_ops.llseek}},file:{node:{getattr:MEMFS.node_ops.getattr,setattr:MEMFS.node_ops.setattr},stream:{llseek:MEMFS.stream_ops.llseek,read:MEMFS.stream_ops.read,write:MEMFS.stream_ops.write,allocate:MEMFS.stream_ops.allocate,mmap:MEMFS.stream_ops.mmap,msync:MEMFS.stream_ops.msync}},link:{node:{getattr:MEMFS.node_ops.getattr,setattr:MEMFS.node_ops.setattr,readlink:MEMFS.node_ops.readlink},stream:{}},chrdev:{node:{getattr:MEMFS.node_ops.getattr,setattr:MEMFS.node_ops.setattr},stream:FS.chrdev_stream_ops}});var tr=FS.createNode(e,t,I,B);return FS.isDir(tr.mode)?(tr.node_ops=MEMFS.ops_table.dir.node,tr.stream_ops=MEMFS.ops_table.dir.stream,tr.contents={}):FS.isFile(tr.mode)?(tr.node_ops=MEMFS.ops_table.file.node,tr.stream_ops=MEMFS.ops_table.file.stream,tr.usedBytes=0,tr.contents=null):FS.isLink(tr.mode)?(tr.node_ops=MEMFS.ops_table.link.node,tr.stream_ops=MEMFS.ops_table.link.stream):FS.isChrdev(tr.mode)&&(tr.node_ops=MEMFS.ops_table.chrdev.node,tr.stream_ops=MEMFS.ops_table.chrdev.stream),tr.atime=tr.mtime=tr.ctime=Date.now(),e&&(e.contents[t]=tr,e.atime=e.mtime=e.ctime=tr.atime),tr},getFileDataAsTypedArray(e){return e.contents?e.contents.subarray?e.contents.subarray(0,e.usedBytes):new Uint8Array(e.contents):new Uint8Array(0)},expandFileStorage(e,t){var I=e.contents?e.contents.length:0;if(!(I>=t)){var B=1048576;t=Math.max(t,I*(I<B?2:1.125)>>>0),I!=0&&(t=Math.max(t,256));var tr=e.contents;e.contents=new Uint8Array(t),e.usedBytes>0&&e.contents.set(tr.subarray(0,e.usedBytes),0)}},resizeFileStorage(e,t){if(e.usedBytes!=t)if(t==0)e.contents=null,e.usedBytes=0;else{var I=e.contents;e.contents=new Uint8Array(t),I&&e.contents.set(I.subarray(0,Math.min(t,e.usedBytes))),e.usedBytes=t}},node_ops:{getattr(e){var t={};return t.dev=FS.isChrdev(e.mode)?e.id:1,t.ino=e.id,t.mode=e.mode,t.nlink=1,t.uid=0,t.gid=0,t.rdev=e.rdev,FS.isDir(e.mode)?t.size=4096:FS.isFile(e.mode)?t.size=e.usedBytes:FS.isLink(e.mode)?t.size=e.link.length:t.size=0,t.atime=new Date(e.atime),t.mtime=new Date(e.mtime),t.ctime=new Date(e.ctime),t.blksize=4096,t.blocks=Math.ceil(t.size/t.blksize),t},setattr(e,t){for(let I of["mode","atime","mtime","ctime"])t[I]&&(e[I]=t[I]);t.size!==void 0&&MEMFS.resizeFileStorage(e,t.size)},lookup(e,t){throw MEMFS.doesNotExistError},mknod(e,t,I,B){return MEMFS.createNode(e,t,I,B)},rename(e,t,I){var B;try{B=FS.lookupNode(t,I)}catch{}if(B){if(FS.isDir(e.mode))for(var tr in B.contents)throw new FS.ErrnoError(55);FS.hashRemoveNode(B)}delete e.parent.contents[e.name],t.contents[I]=e,e.name=I,t.ctime=t.mtime=e.parent.ctime=e.parent.mtime=Date.now()},unlink(e,t){delete e.contents[t],e.ctime=e.mtime=Date.now()},rmdir(e,t){var I=FS.lookupNode(e,t);for(var B in I.contents)throw new FS.ErrnoError(55);delete e.contents[t],e.ctime=e.mtime=Date.now()},readdir(e){return[".","..",...Object.keys(e.contents)]},symlink(e,t,I){var B=MEMFS.createNode(e,t,41471,0);return B.link=I,B},readlink(e){if(!FS.isLink(e.mode))throw new FS.ErrnoError(28);return e.link}},stream_ops:{read(e,t,I,B,tr){var rr=e.node.contents;if(tr>=e.node.usedBytes)return 0;var ir=Math.min(e.node.usedBytes-tr,B);if(ir>8&&rr.subarray)t.set(rr.subarray(tr,tr+ir),I);else for(var lr=0;lr<ir;lr++)t[I+lr]=rr[tr+lr];return ir},write(e,t,I,B,tr,rr){if(t.buffer===HEAP8.buffer&&(rr=!1),!B)return 0;var ir=e.node;if(ir.mtime=ir.ctime=Date.now(),t.subarray&&(!ir.contents||ir.contents.subarray)){if(rr)return ir.contents=t.subarray(I,I+B),ir.usedBytes=B,B;if(ir.usedBytes===0&&tr===0)return ir.contents=t.slice(I,I+B),ir.usedBytes=B,B;if(tr+B<=ir.usedBytes)return ir.contents.set(t.subarray(I,I+B),tr),B}if(MEMFS.expandFileStorage(ir,tr+B),ir.contents.subarray&&t.subarray)ir.contents.set(t.subarray(I,I+B),tr);else for(var lr=0;lr<B;lr++)ir.contents[tr+lr]=t[I+lr];return ir.usedBytes=Math.max(ir.usedBytes,tr+B),B},llseek(e,t,I){var B=t;if(I===1?B+=e.position:I===2&&FS.isFile(e.node.mode)&&(B+=e.node.usedBytes),B<0)throw new FS.ErrnoError(28);return B},allocate(e,t,I){MEMFS.expandFileStorage(e.node,t+I),e.node.usedBytes=Math.max(e.node.usedBytes,t+I)},mmap(e,t,I,B,tr){if(!FS.isFile(e.node.mode))throw new FS.ErrnoError(43);var rr,ir,lr=e.node.contents;if(!(tr&2)&&lr&&lr.buffer===HEAP8.buffer)ir=!1,rr=lr.byteOffset;else{if(ir=!0,rr=mmapAlloc(t),!rr)throw new FS.ErrnoError(48);lr&&((I>0||I+t<lr.length)&&(lr.subarray?lr=lr.subarray(I,I+t):lr=Array.prototype.slice.call(lr,I,I+t)),HEAP8.set(lr,rr))}return{ptr:rr,allocated:ir}},msync(e,t,I,B,tr){return MEMFS.stream_ops.write(e,t,0,B,I,!1),0}}},FS_createDataFile=(e,t,I,B,tr,rr)=>{FS.createDataFile(e,t,I,B,tr,rr)},FS_handledByPreloadPlugin=(e,t,I,B)=>{typeof Browser<"u"&&Browser.init();var tr=!1;return preloadPlugins.forEach(rr=>{tr||rr.canHandle(t)&&(rr.handle(e,t,I,B),tr=!0)}),tr},FS_createPreloadedFile=(e,t,I,B,tr,rr,ir,lr,_r,dr)=>{var fr=t?PATH_FS.resolve(PATH.join2(e,t)):e;function wr(xr){function vr(Mr){dr==null||dr(),lr||FS_createDataFile(e,t,Mr,B,tr,_r),rr==null||rr(),removeRunDependency()}FS_handledByPreloadPlugin(xr,fr,vr,()=>{ir==null||ir(),removeRunDependency()})||vr(xr)}addRunDependency(),typeof I=="string"?asyncLoad(I).then(wr,ir):wr(I)},FS_modeStringToFlags=e=>{var t={r:0,"r+":2,w:577,"w+":578,a:1089,"a+":1090},I=t[e];if(typeof I>"u")throw new Error(`Unknown file open mode: ${e}`);return I},FS_getMode=(e,t)=>{var I=0;return e&&(I|=365),t&&(I|=146),I},IDBFS={dbs:{},indexedDB:()=>{if(typeof indexedDB<"u")return indexedDB;var e=null;return typeof window=="object"&&(e=window.indexedDB||window.mozIndexedDB||window.webkitIndexedDB||window.msIndexedDB),e},DB_VERSION:21,DB_STORE_NAME:"FILE_DATA",queuePersist:e=>{function t(){e.idbPersistState==="again"?I():e.idbPersistState=0}function I(){e.idbPersistState="idb",IDBFS.syncfs(e,!1,t)}e.idbPersistState?e.idbPersistState==="idb"&&(e.idbPersistState="again"):e.idbPersistState=setTimeout(I,0)},mount:e=>{var B;var t=MEMFS.mount(e);if((B=e==null?void 0:e.opts)!=null&&B.autoPersist){t.idbPersistState=0;var I=t.node_ops;t.node_ops=Object.assign({},t.node_ops),t.node_ops.mknod=(tr,rr,ir,lr)=>{var _r=I.mknod(tr,rr,ir,lr);return _r.node_ops=t.node_ops,_r.idbfs_mount=t.mount,_r.memfs_stream_ops=_r.stream_ops,_r.stream_ops=Object.assign({},_r.stream_ops),_r.stream_ops.write=(dr,fr,wr,xr,vr,Mr)=>(dr.node.isModified=!0,_r.memfs_stream_ops.write(dr,fr,wr,xr,vr,Mr)),_r.stream_ops.close=dr=>{var fr=dr.node;if(fr.isModified&&(IDBFS.queuePersist(fr.idbfs_mount),fr.isModified=!1),fr.memfs_stream_ops.close)return fr.memfs_stream_ops.close(dr)},_r},t.node_ops.mkdir=(...tr)=>(IDBFS.queuePersist(t.mount),I.mkdir(...tr)),t.node_ops.rmdir=(...tr)=>(IDBFS.queuePersist(t.mount),I.rmdir(...tr)),t.node_ops.symlink=(...tr)=>(IDBFS.queuePersist(t.mount),I.symlink(...tr)),t.node_ops.unlink=(...tr)=>(IDBFS.queuePersist(t.mount),I.unlink(...tr)),t.node_ops.rename=(...tr)=>(IDBFS.queuePersist(t.mount),I.rename(...tr))}return t},syncfs:(e,t,I)=>{IDBFS.getLocalSet(e,(B,tr)=>{if(B)return I(B);IDBFS.getRemoteSet(e,(rr,ir)=>{if(rr)return I(rr);var lr=t?ir:tr,_r=t?tr:ir;IDBFS.reconcile(lr,_r,I)})})},quit:()=>{Object.values(IDBFS.dbs).forEach(e=>e.close()),IDBFS.dbs={}},getDB:(e,t)=>{var I=IDBFS.dbs[e];if(I)return t(null,I);var B;try{B=IDBFS.indexedDB().open(e,IDBFS.DB_VERSION)}catch(tr){return t(tr)}if(!B)return t("Unable to connect to IndexedDB");B.onupgradeneeded=tr=>{var rr=tr.target.result,ir=tr.target.transaction,lr;rr.objectStoreNames.contains(IDBFS.DB_STORE_NAME)?lr=ir.objectStore(IDBFS.DB_STORE_NAME):lr=rr.createObjectStore(IDBFS.DB_STORE_NAME),lr.indexNames.contains("timestamp")||lr.createIndex("timestamp","timestamp",{unique:!1})},B.onsuccess=()=>{I=B.result,IDBFS.dbs[e]=I,t(null,I)},B.onerror=tr=>{t(tr.target.error),tr.preventDefault()}},getLocalSet:(e,t)=>{var I={};function B(_r){return _r!=="."&&_r!==".."}function tr(_r){return dr=>PATH.join2(_r,dr)}for(var rr=FS.readdir(e.mountpoint).filter(B).map(tr(e.mountpoint));rr.length;){var ir=rr.pop(),lr;try{lr=FS.stat(ir)}catch(_r){return t(_r)}FS.isDir(lr.mode)&&rr.push(...FS.readdir(ir).filter(B).map(tr(ir))),I[ir]={timestamp:lr.mtime}}return t(null,{type:"local",entries:I})},getRemoteSet:(e,t)=>{var I={};IDBFS.getDB(e.mountpoint,(B,tr)=>{if(B)return t(B);try{var rr=tr.transaction([IDBFS.DB_STORE_NAME],"readonly");rr.onerror=_r=>{t(_r.target.error),_r.preventDefault()};var ir=rr.objectStore(IDBFS.DB_STORE_NAME),lr=ir.index("timestamp");lr.openKeyCursor().onsuccess=_r=>{var dr=_r.target.result;if(!dr)return t(null,{type:"remote",db:tr,entries:I});I[dr.primaryKey]={timestamp:dr.key},dr.continue()}}catch(_r){return t(_r)}})},loadLocalEntry:(e,t)=>{var I,B;try{var tr=FS.lookupPath(e);B=tr.node,I=FS.stat(e)}catch(rr){return t(rr)}return FS.isDir(I.mode)?t(null,{timestamp:I.mtime,mode:I.mode}):FS.isFile(I.mode)?(B.contents=MEMFS.getFileDataAsTypedArray(B),t(null,{timestamp:I.mtime,mode:I.mode,contents:B.contents})):t(new Error("node type not supported"))},storeLocalEntry:(e,t,I)=>{try{if(FS.isDir(t.mode))FS.mkdirTree(e,t.mode);else if(FS.isFile(t.mode))FS.writeFile(e,t.contents,{canOwn:!0});else return I(new Error("node type not supported"));FS.chmod(e,t.mode),FS.utime(e,t.timestamp,t.timestamp)}catch(B){return I(B)}I(null)},removeLocalEntry:(e,t)=>{try{var I=FS.stat(e);FS.isDir(I.mode)?FS.rmdir(e):FS.isFile(I.mode)&&FS.unlink(e)}catch(B){return t(B)}t(null)},loadRemoteEntry:(e,t,I)=>{var B=e.get(t);B.onsuccess=tr=>I(null,tr.target.result),B.onerror=tr=>{I(tr.target.error),tr.preventDefault()}},storeRemoteEntry:(e,t,I,B)=>{try{var tr=e.put(I,t)}catch(rr){B(rr);return}tr.onsuccess=rr=>B(),tr.onerror=rr=>{B(rr.target.error),rr.preventDefault()}},removeRemoteEntry:(e,t,I)=>{var B=e.delete(t);B.onsuccess=tr=>I(),B.onerror=tr=>{I(tr.target.error),tr.preventDefault()}},reconcile:(e,t,I)=>{var B=0,tr=[];Object.keys(e.entries).forEach(wr=>{var xr=e.entries[wr],vr=t.entries[wr];(!vr||xr.timestamp.getTime()!=vr.timestamp.getTime())&&(tr.push(wr),B++)});var rr=[];if(Object.keys(t.entries).forEach(wr=>{e.entries[wr]||(rr.push(wr),B++)}),!B)return I(null);var ir=!1,lr=e.type==="remote"?e.db:t.db,_r=lr.transaction([IDBFS.DB_STORE_NAME],"readwrite"),dr=_r.objectStore(IDBFS.DB_STORE_NAME);function fr(wr){if(wr&&!ir)return ir=!0,I(wr)}_r.onerror=_r.onabort=wr=>{fr(wr.target.error),wr.preventDefault()},_r.oncomplete=wr=>{ir||I(null)},tr.sort().forEach(wr=>{t.type==="local"?IDBFS.loadRemoteEntry(dr,wr,(xr,vr)=>{if(xr)return fr(xr);IDBFS.storeLocalEntry(wr,vr,fr)}):IDBFS.loadLocalEntry(wr,(xr,vr)=>{if(xr)return fr(xr);IDBFS.storeRemoteEntry(dr,wr,vr,fr)})}),rr.sort().reverse().forEach(wr=>{t.type==="local"?IDBFS.removeLocalEntry(wr,fr):IDBFS.removeRemoteEntry(dr,wr,fr)})}},ERRNO_CODES={EPERM:63,ENOENT:44,ESRCH:71,EINTR:27,EIO:29,ENXIO:60,E2BIG:1,ENOEXEC:45,EBADF:8,ECHILD:12,EAGAIN:6,EWOULDBLOCK:6,ENOMEM:48,EACCES:2,EFAULT:21,ENOTBLK:105,EBUSY:10,EEXIST:20,EXDEV:75,ENODEV:43,ENOTDIR:54,EISDIR:31,EINVAL:28,ENFILE:41,EMFILE:33,ENOTTY:59,ETXTBSY:74,EFBIG:22,ENOSPC:51,ESPIPE:70,EROFS:69,EMLINK:34,EPIPE:64,EDOM:18,ERANGE:68,ENOMSG:49,EIDRM:24,ECHRNG:106,EL2NSYNC:156,EL3HLT:107,EL3RST:108,ELNRNG:109,EUNATCH:110,ENOCSI:111,EL2HLT:112,EDEADLK:16,ENOLCK:46,EBADE:113,EBADR:114,EXFULL:115,ENOANO:104,EBADRQC:103,EBADSLT:102,EDEADLOCK:16,EBFONT:101,ENOSTR:100,ENODATA:116,ETIME:117,ENOSR:118,ENONET:119,ENOPKG:120,EREMOTE:121,ENOLINK:47,EADV:122,ESRMNT:123,ECOMM:124,EPROTO:65,EMULTIHOP:36,EDOTDOT:125,EBADMSG:9,ENOTUNIQ:126,EBADFD:127,EREMCHG:128,ELIBACC:129,ELIBBAD:130,ELIBSCN:131,ELIBMAX:132,ELIBEXEC:133,ENOSYS:52,ENOTEMPTY:55,ENAMETOOLONG:37,ELOOP:32,EOPNOTSUPP:138,EPFNOSUPPORT:139,ECONNRESET:15,ENOBUFS:42,EAFNOSUPPORT:5,EPROTOTYPE:67,ENOTSOCK:57,ENOPROTOOPT:50,ESHUTDOWN:140,ECONNREFUSED:14,EADDRINUSE:3,ECONNABORTED:13,ENETUNREACH:40,ENETDOWN:38,ETIMEDOUT:73,EHOSTDOWN:142,EHOSTUNREACH:23,EINPROGRESS:26,EALREADY:7,EDESTADDRREQ:17,EMSGSIZE:35,EPROTONOSUPPORT:66,ESOCKTNOSUPPORT:137,EADDRNOTAVAIL:4,ENETRESET:39,EISCONN:30,ENOTCONN:53,ETOOMANYREFS:141,EUSERS:136,EDQUOT:19,ESTALE:72,ENOTSUP:138,ENOMEDIUM:148,EILSEQ:25,EOVERFLOW:61,ECANCELED:11,ENOTRECOVERABLE:56,EOWNERDEAD:62,ESTRPIPE:135},NODEFS={isWindows:!1,staticInit(){NODEFS.isWindows=!!process.platform.match(/^win/);var e=process.binding("constants");e.fs&&(e=e.fs),NODEFS.flagsForNodeMap={1024:e.O_APPEND,64:e.O_CREAT,128:e.O_EXCL,256:e.O_NOCTTY,0:e.O_RDONLY,2:e.O_RDWR,4096:e.O_SYNC,512:e.O_TRUNC,1:e.O_WRONLY,131072:e.O_NOFOLLOW}},convertNodeCode(e){var t=e.code;return ERRNO_CODES[t]},tryFSOperation(e){try{return e()}catch(t){throw t.code?t.code==="UNKNOWN"?new FS.ErrnoError(28):new FS.ErrnoError(NODEFS.convertNodeCode(t)):t}},mount(e){return NODEFS.createNode(null,"/",NODEFS.getMode(e.opts.root),0)},createNode(e,t,I,B){if(!FS.isDir(I)&&!FS.isFile(I)&&!FS.isLink(I))throw new FS.ErrnoError(28);var tr=FS.createNode(e,t,I);return tr.node_ops=NODEFS.node_ops,tr.stream_ops=NODEFS.stream_ops,tr},getMode(e){return NODEFS.tryFSOperation(()=>{var t=fs.lstatSync(e).mode;return NODEFS.isWindows&&(t|=(t&292)>>2),t})},realPath(e){for(var t=[];e.parent!==e;)t.push(e.name),e=e.parent;return t.push(e.mount.opts.root),t.reverse(),PATH.join(...t)},flagsForNode(e){e&=-2097153,e&=-2049,e&=-32769,e&=-524289,e&=-65537;var t=0;for(var I in NODEFS.flagsForNodeMap)e&I&&(t|=NODEFS.flagsForNodeMap[I],e^=I);if(e)throw new FS.ErrnoError(28);return t},node_ops:{getattr(e){var t=NODEFS.realPath(e),I;return NODEFS.tryFSOperation(()=>I=fs.lstatSync(t)),NODEFS.isWindows&&(I.blksize||(I.blksize=4096),I.blocks||(I.blocks=(I.size+I.blksize-1)/I.blksize|0),I.mode|=(I.mode&292)>>2),{dev:I.dev,ino:I.ino,mode:I.mode,nlink:I.nlink,uid:I.uid,gid:I.gid,rdev:I.rdev,size:I.size,atime:I.atime,mtime:I.mtime,ctime:I.ctime,blksize:I.blksize,blocks:I.blocks}},setattr(e,t){var I=NODEFS.realPath(e);NODEFS.tryFSOperation(()=>{if(t.mode!==void 0){var B=t.mode;NODEFS.isWindows&&(B&=384),fs.chmodSync(I,B),e.mode=t.mode}if(t.atime||t.mtime){var tr=t.atime&&new Date(t.atime),rr=t.mtime&&new Date(t.mtime);fs.utimesSync(I,tr,rr)}t.size!==void 0&&fs.truncateSync(I,t.size)})},lookup(e,t){var I=PATH.join2(NODEFS.realPath(e),t),B=NODEFS.getMode(I);return NODEFS.createNode(e,t,B)},mknod(e,t,I,B){var tr=NODEFS.createNode(e,t,I,B),rr=NODEFS.realPath(tr);return NODEFS.tryFSOperation(()=>{FS.isDir(tr.mode)?fs.mkdirSync(rr,tr.mode):fs.writeFileSync(rr,"",{mode:tr.mode})}),tr},rename(e,t,I){var B=NODEFS.realPath(e),tr=PATH.join2(NODEFS.realPath(t),I);try{FS.unlink(tr)}catch{}NODEFS.tryFSOperation(()=>fs.renameSync(B,tr)),e.name=I},unlink(e,t){var I=PATH.join2(NODEFS.realPath(e),t);NODEFS.tryFSOperation(()=>fs.unlinkSync(I))},rmdir(e,t){var I=PATH.join2(NODEFS.realPath(e),t);NODEFS.tryFSOperation(()=>fs.rmdirSync(I))},readdir(e){var t=NODEFS.realPath(e);return NODEFS.tryFSOperation(()=>fs.readdirSync(t))},symlink(e,t,I){var B=PATH.join2(NODEFS.realPath(e),t);NODEFS.tryFSOperation(()=>fs.symlinkSync(I,B))},readlink(e){var t=NODEFS.realPath(e);return NODEFS.tryFSOperation(()=>fs.readlinkSync(t))},statfs(e){var t=NODEFS.tryFSOperation(()=>fs.statfsSync(e));return t.frsize=t.bsize,t}},stream_ops:{open(e){var t=NODEFS.realPath(e.node);NODEFS.tryFSOperation(()=>{FS.isFile(e.node.mode)&&(e.shared.refcount=1,e.nfd=fs.openSync(t,NODEFS.flagsForNode(e.flags)))})},close(e){NODEFS.tryFSOperation(()=>{FS.isFile(e.node.mode)&&e.nfd&&--e.shared.refcount===0&&fs.closeSync(e.nfd)})},dup(e){e.shared.refcount++},read(e,t,I,B,tr){return B===0?0:NODEFS.tryFSOperation(()=>fs.readSync(e.nfd,new Int8Array(t.buffer,I,B),0,B,tr))},write(e,t,I,B,tr){return NODEFS.tryFSOperation(()=>fs.writeSync(e.nfd,new Int8Array(t.buffer,I,B),0,B,tr))},llseek(e,t,I){var B=t;if(I===1?B+=e.position:I===2&&FS.isFile(e.node.mode)&&NODEFS.tryFSOperation(()=>{var tr=fs.fstatSync(e.nfd);B+=tr.size}),B<0)throw new FS.ErrnoError(28);return B},mmap(e,t,I,B,tr){if(!FS.isFile(e.node.mode))throw new FS.ErrnoError(43);var rr=mmapAlloc(t);return NODEFS.stream_ops.read(e,HEAP8,rr,t,I),{ptr:rr,allocated:!0}},msync(e,t,I,B,tr){return NODEFS.stream_ops.write(e,t,0,B,I,!1),0}}},FS={root:null,mounts:[],devices:{},streams:[],nextInode:1,nameTable:null,currentPath:"/",initialized:!1,ignorePermissions:!0,ErrnoError:class{constructor(e){P$2(this,"name","ErrnoError"),this.errno=e}},filesystems:null,syncFSRequests:0,readFiles:{},FSStream:class{constructor(){P$2(this,"shared",{})}get object(){return this.node}set object(e){this.node=e}get isRead(){return(this.flags&2097155)!==1}get isWrite(){return(this.flags&2097155)!==0}get isAppend(){return this.flags&1024}get flags(){return this.shared.flags}set flags(e){this.shared.flags=e}get position(){return this.shared.position}set position(e){this.shared.position=e}},FSNode:class{constructor(e,t,I,B){P$2(this,"node_ops",{}),P$2(this,"stream_ops",{}),P$2(this,"readMode",365),P$2(this,"writeMode",146),P$2(this,"mounted",null),e||(e=this),this.parent=e,this.mount=e.mount,this.id=FS.nextInode++,this.name=t,this.mode=I,this.rdev=B,this.atime=this.mtime=this.ctime=Date.now()}get read(){return(this.mode&this.readMode)===this.readMode}set read(e){e?this.mode|=this.readMode:this.mode&=~this.readMode}get write(){return(this.mode&this.writeMode)===this.writeMode}set write(e){e?this.mode|=this.writeMode:this.mode&=~this.writeMode}get isFolder(){return FS.isDir(this.mode)}get isDevice(){return FS.isChrdev(this.mode)}},lookupPath(e,t={}){if(!e)return{path:"",node:null};t.follow_mount??(t.follow_mount=!0),PATH.isAbs(e)||(e=FS.cwd()+"/"+e);e:for(var I=0;I<40;I++){for(var B=e.split("/").filter(dr=>!!dr&&dr!=="."),tr=FS.root,rr="/",ir=0;ir<B.length;ir++){var lr=ir===B.length-1;if(lr&&t.parent)break;if(B[ir]===".."){rr=PATH.dirname(rr),tr=tr.parent;continue}rr=PATH.join2(rr,B[ir]);try{tr=FS.lookupNode(tr,B[ir])}catch(dr){if((dr==null?void 0:dr.errno)===44&&lr&&t.noent_okay)return{path:rr};throw dr}if(FS.isMountpoint(tr)&&(!lr||t.follow_mount)&&(tr=tr.mounted.root),FS.isLink(tr.mode)&&(!lr||t.follow)){if(!tr.node_ops.readlink)throw new FS.ErrnoError(52);var _r=tr.node_ops.readlink(tr);PATH.isAbs(_r)||(_r=PATH.dirname(rr)+"/"+_r),e=_r+"/"+B.slice(ir+1).join("/");continue e}}return{path:rr,node:tr}}throw new FS.ErrnoError(32)},getPath(e){for(var t;;){if(FS.isRoot(e)){var I=e.mount.mountpoint;return t?I[I.length-1]!=="/"?`${I}/${t}`:I+t:I}t=t?`${e.name}/${t}`:e.name,e=e.parent}},hashName(e,t){for(var I=0,B=0;B<t.length;B++)I=(I<<5)-I+t.charCodeAt(B)|0;return(e+I>>>0)%FS.nameTable.length},hashAddNode(e){var t=FS.hashName(e.parent.id,e.name);e.name_next=FS.nameTable[t],FS.nameTable[t]=e},hashRemoveNode(e){var t=FS.hashName(e.parent.id,e.name);if(FS.nameTable[t]===e)FS.nameTable[t]=e.name_next;else for(var I=FS.nameTable[t];I;){if(I.name_next===e){I.name_next=e.name_next;break}I=I.name_next}},lookupNode(e,t){var I=FS.mayLookup(e);if(I)throw new FS.ErrnoError(I);for(var B=FS.hashName(e.id,t),tr=FS.nameTable[B];tr;tr=tr.name_next){var rr=tr.name;if(tr.parent.id===e.id&&rr===t)return tr}return FS.lookup(e,t)},createNode(e,t,I,B){var tr=new FS.FSNode(e,t,I,B);return FS.hashAddNode(tr),tr},destroyNode(e){FS.hashRemoveNode(e)},isRoot(e){return e===e.parent},isMountpoint(e){return!!e.mounted},isFile(e){return(e&61440)===32768},isDir(e){return(e&61440)===16384},isLink(e){return(e&61440)===40960},isChrdev(e){return(e&61440)===8192},isBlkdev(e){return(e&61440)===24576},isFIFO(e){return(e&61440)===4096},isSocket(e){return(e&49152)===49152},flagsToPermissionString(e){var t=["r","w","rw"][e&3];return e&512&&(t+="w"),t},nodePermissions(e,t){return FS.ignorePermissions?0:t.includes("r")&&!(e.mode&292)||t.includes("w")&&!(e.mode&146)||t.includes("x")&&!(e.mode&73)?2:0},mayLookup(e){if(!FS.isDir(e.mode))return 54;var t=FS.nodePermissions(e,"x");return t||(e.node_ops.lookup?0:2)},mayCreate(e,t){if(!FS.isDir(e.mode))return 54;try{var I=FS.lookupNode(e,t);return 20}catch{}return FS.nodePermissions(e,"wx")},mayDelete(e,t,I){var B;try{B=FS.lookupNode(e,t)}catch(rr){return rr.errno}var tr=FS.nodePermissions(e,"wx");if(tr)return tr;if(I){if(!FS.isDir(B.mode))return 54;if(FS.isRoot(B)||FS.getPath(B)===FS.cwd())return 10}else if(FS.isDir(B.mode))return 31;return 0},mayOpen(e,t){return e?FS.isLink(e.mode)?32:FS.isDir(e.mode)&&(FS.flagsToPermissionString(t)!=="r"||t&512)?31:FS.nodePermissions(e,FS.flagsToPermissionString(t)):44},MAX_OPEN_FDS:4096,nextfd(){for(var e=0;e<=FS.MAX_OPEN_FDS;e++)if(!FS.streams[e])return e;throw new FS.ErrnoError(33)},getStreamChecked(e){var t=FS.getStream(e);if(!t)throw new FS.ErrnoError(8);return t},getStream:e=>FS.streams[e],createStream(e,t=-1){return e=Object.assign(new FS.FSStream,e),t==-1&&(t=FS.nextfd()),e.fd=t,FS.streams[t]=e,e},closeStream(e){FS.streams[e]=null},dupStream(e,t=-1){var B,tr;var I=FS.createStream(e,t);return(tr=(B=I.stream_ops)==null?void 0:B.dup)==null||tr.call(B,I),I},chrdev_stream_ops:{open(e){var I,B;var t=FS.getDevice(e.node.rdev);e.stream_ops=t.stream_ops,(B=(I=e.stream_ops).open)==null||B.call(I,e)},llseek(){throw new FS.ErrnoError(70)}},major:e=>e>>8,minor:e=>e&255,makedev:(e,t)=>e<<8|t,registerDevice(e,t){FS.devices[e]={stream_ops:t}},getDevice:e=>FS.devices[e],getMounts(e){for(var t=[],I=[e];I.length;){var B=I.pop();t.push(B),I.push(...B.mounts)}return t},syncfs(e,t){typeof e=="function"&&(t=e,e=!1),FS.syncFSRequests++,FS.syncFSRequests>1&&err(`warning: ${FS.syncFSRequests} FS.syncfs operations in flight at once, probably just doing extra work`);var I=FS.getMounts(FS.root.mount),B=0;function tr(ir){return FS.syncFSRequests--,t(ir)}function rr(ir){if(ir)return rr.errored?void 0:(rr.errored=!0,tr(ir));++B>=I.length&&tr(null)}I.forEach(ir=>{if(!ir.type.syncfs)return rr(null);ir.type.syncfs(ir,e,rr)})},mount(e,t,I){var B=I==="/",tr=!I,rr;if(B&&FS.root)throw new FS.ErrnoError(10);if(!B&&!tr){var ir=FS.lookupPath(I,{follow_mount:!1});if(I=ir.path,rr=ir.node,FS.isMountpoint(rr))throw new FS.ErrnoError(10);if(!FS.isDir(rr.mode))throw new FS.ErrnoError(54)}var lr={type:e,opts:t,mountpoint:I,mounts:[]},_r=e.mount(lr);return _r.mount=lr,lr.root=_r,B?FS.root=_r:rr&&(rr.mounted=lr,rr.mount&&rr.mount.mounts.push(lr)),_r},unmount(e){var t=FS.lookupPath(e,{follow_mount:!1});if(!FS.isMountpoint(t.node))throw new FS.ErrnoError(28);var I=t.node,B=I.mounted,tr=FS.getMounts(B);Object.keys(FS.nameTable).forEach(ir=>{for(var lr=FS.nameTable[ir];lr;){var _r=lr.name_next;tr.includes(lr.mount)&&FS.destroyNode(lr),lr=_r}}),I.mounted=null;var rr=I.mount.mounts.indexOf(B);I.mount.mounts.splice(rr,1)},lookup(e,t){return e.node_ops.lookup(e,t)},mknod(e,t,I){var B=FS.lookupPath(e,{parent:!0}),tr=B.node,rr=PATH.basename(e);if(!rr||rr==="."||rr==="..")throw new FS.ErrnoError(28);var ir=FS.mayCreate(tr,rr);if(ir)throw new FS.ErrnoError(ir);if(!tr.node_ops.mknod)throw new FS.ErrnoError(63);return tr.node_ops.mknod(tr,rr,t,I)},statfs(e){var t={bsize:4096,frsize:4096,blocks:1e6,bfree:5e5,bavail:5e5,files:FS.nextInode,ffree:FS.nextInode-1,fsid:42,flags:2,namelen:255},I=FS.lookupPath(e,{follow:!0}).node;return I!=null&&I.node_ops.statfs&&Object.assign(t,I.node_ops.statfs(I.mount.opts.root)),t},create(e,t=438){return t&=4095,t|=32768,FS.mknod(e,t,0)},mkdir(e,t=511){return t&=1023,t|=16384,FS.mknod(e,t,0)},mkdirTree(e,t){for(var I=e.split("/"),B="",tr=0;tr<I.length;++tr)if(I[tr]){B+="/"+I[tr];try{FS.mkdir(B,t)}catch(rr){if(rr.errno!=20)throw rr}}},mkdev(e,t,I){return typeof I>"u"&&(I=t,t=438),t|=8192,FS.mknod(e,t,I)},symlink(e,t){if(!PATH_FS.resolve(e))throw new FS.ErrnoError(44);var I=FS.lookupPath(t,{parent:!0}),B=I.node;if(!B)throw new FS.ErrnoError(44);var tr=PATH.basename(t),rr=FS.mayCreate(B,tr);if(rr)throw new FS.ErrnoError(rr);if(!B.node_ops.symlink)throw new FS.ErrnoError(63);return B.node_ops.symlink(B,tr,e)},rename(e,t){var I=PATH.dirname(e),B=PATH.dirname(t),tr=PATH.basename(e),rr=PATH.basename(t),ir,lr,_r;if(ir=FS.lookupPath(e,{parent:!0}),lr=ir.node,ir=FS.lookupPath(t,{parent:!0}),_r=ir.node,!lr||!_r)throw new FS.ErrnoError(44);if(lr.mount!==_r.mount)throw new FS.ErrnoError(75);var dr=FS.lookupNode(lr,tr),fr=PATH_FS.relative(e,B);if(fr.charAt(0)!==".")throw new FS.ErrnoError(28);if(fr=PATH_FS.relative(t,I),fr.charAt(0)!==".")throw new FS.ErrnoError(55);var wr;try{wr=FS.lookupNode(_r,rr)}catch{}if(dr!==wr){var xr=FS.isDir(dr.mode),vr=FS.mayDelete(lr,tr,xr);if(vr)throw new FS.ErrnoError(vr);if(vr=wr?FS.mayDelete(_r,rr,xr):FS.mayCreate(_r,rr),vr)throw new FS.ErrnoError(vr);if(!lr.node_ops.rename)throw new FS.ErrnoError(63);if(FS.isMountpoint(dr)||wr&&FS.isMountpoint(wr))throw new FS.ErrnoError(10);if(_r!==lr&&(vr=FS.nodePermissions(lr,"w"),vr))throw new FS.ErrnoError(vr);FS.hashRemoveNode(dr);try{lr.node_ops.rename(dr,_r,rr),dr.parent=_r}catch(Mr){throw Mr}finally{FS.hashAddNode(dr)}}},rmdir(e){var t=FS.lookupPath(e,{parent:!0}),I=t.node,B=PATH.basename(e),tr=FS.lookupNode(I,B),rr=FS.mayDelete(I,B,!0);if(rr)throw new FS.ErrnoError(rr);if(!I.node_ops.rmdir)throw new FS.ErrnoError(63);if(FS.isMountpoint(tr))throw new FS.ErrnoError(10);I.node_ops.rmdir(I,B),FS.destroyNode(tr)},readdir(e){var t=FS.lookupPath(e,{follow:!0}),I=t.node;if(!I.node_ops.readdir)throw new FS.ErrnoError(54);return I.node_ops.readdir(I)},unlink(e){var t=FS.lookupPath(e,{parent:!0}),I=t.node;if(!I)throw new FS.ErrnoError(44);var B=PATH.basename(e),tr=FS.lookupNode(I,B),rr=FS.mayDelete(I,B,!1);if(rr)throw new FS.ErrnoError(rr);if(!I.node_ops.unlink)throw new FS.ErrnoError(63);if(FS.isMountpoint(tr))throw new FS.ErrnoError(10);I.node_ops.unlink(I,B),FS.destroyNode(tr)},readlink(e){var t=FS.lookupPath(e),I=t.node;if(!I)throw new FS.ErrnoError(44);if(!I.node_ops.readlink)throw new FS.ErrnoError(28);return I.node_ops.readlink(I)},stat(e,t){var I=FS.lookupPath(e,{follow:!t}),B=I.node;if(!B)throw new FS.ErrnoError(44);if(!B.node_ops.getattr)throw new FS.ErrnoError(63);return B.node_ops.getattr(B)},lstat(e){return FS.stat(e,!0)},chmod(e,t,I){var B;if(typeof e=="string"){var tr=FS.lookupPath(e,{follow:!I});B=tr.node}else B=e;if(!B.node_ops.setattr)throw new FS.ErrnoError(63);B.node_ops.setattr(B,{mode:t&4095|B.mode&-4096,ctime:Date.now()})},lchmod(e,t){FS.chmod(e,t,!0)},fchmod(e,t){var I=FS.getStreamChecked(e);FS.chmod(I.node,t)},chown(e,t,I,B){var tr;if(typeof e=="string"){var rr=FS.lookupPath(e,{follow:!B});tr=rr.node}else tr=e;if(!tr.node_ops.setattr)throw new FS.ErrnoError(63);tr.node_ops.setattr(tr,{timestamp:Date.now()})},lchown(e,t,I){FS.chown(e,t,I,!0)},fchown(e,t,I){var B=FS.getStreamChecked(e);FS.chown(B.node,t,I)},truncate(e,t){if(t<0)throw new FS.ErrnoError(28);var I;if(typeof e=="string"){var B=FS.lookupPath(e,{follow:!0});I=B.node}else I=e;if(!I.node_ops.setattr)throw new FS.ErrnoError(63);if(FS.isDir(I.mode))throw new FS.ErrnoError(31);if(!FS.isFile(I.mode))throw new FS.ErrnoError(28);var tr=FS.nodePermissions(I,"w");if(tr)throw new FS.ErrnoError(tr);I.node_ops.setattr(I,{size:t,timestamp:Date.now()})},ftruncate(e,t){var I=FS.getStreamChecked(e);if(!(I.flags&2097155))throw new FS.ErrnoError(28);FS.truncate(I.node,t)},utime(e,t,I){var B=FS.lookupPath(e,{follow:!0}),tr=B.node;tr.node_ops.setattr(tr,{atime:t,mtime:I})},open(e,t,I=438){if(e==="")throw new FS.ErrnoError(44);t=typeof t=="string"?FS_modeStringToFlags(t):t,t&64?I=I&4095|32768:I=0;var B;if(typeof e=="object")B=e;else{var tr=FS.lookupPath(e,{follow:!(t&131072),noent_okay:!0});B=tr.node,e=tr.path}var rr=!1;if(t&64)if(B){if(t&128)throw new FS.ErrnoError(20)}else B=FS.mknod(e,I,0),rr=!0;if(!B)throw new FS.ErrnoError(44);if(FS.isChrdev(B.mode)&&(t&=-513),t&65536&&!FS.isDir(B.mode))throw new FS.ErrnoError(54);if(!rr){var ir=FS.mayOpen(B,t);if(ir)throw new FS.ErrnoError(ir)}t&512&&!rr&&FS.truncate(B,0),t&=-131713;var lr=FS.createStream({node:B,path:FS.getPath(B),flags:t,seekable:!0,position:0,stream_ops:B.stream_ops,ungotten:[],error:!1});return lr.stream_ops.open&&lr.stream_ops.open(lr),Module.logReadFiles&&!(t&1)&&(e in FS.readFiles||(FS.readFiles[e]=1)),lr},close(e){if(FS.isClosed(e))throw new FS.ErrnoError(8);e.getdents&&(e.getdents=null);try{e.stream_ops.close&&e.stream_ops.close(e)}catch(t){throw t}finally{FS.closeStream(e.fd)}e.fd=null},isClosed(e){return e.fd===null},llseek(e,t,I){if(FS.isClosed(e))throw new FS.ErrnoError(8);if(!e.seekable||!e.stream_ops.llseek)throw new FS.ErrnoError(70);if(I!=0&&I!=1&&I!=2)throw new FS.ErrnoError(28);return e.position=e.stream_ops.llseek(e,t,I),e.ungotten=[],e.position},read(e,t,I,B,tr){if(B<0||tr<0)throw new FS.ErrnoError(28);if(FS.isClosed(e))throw new FS.ErrnoError(8);if((e.flags&2097155)===1)throw new FS.ErrnoError(8);if(FS.isDir(e.node.mode))throw new FS.ErrnoError(31);if(!e.stream_ops.read)throw new FS.ErrnoError(28);var rr=typeof tr<"u";if(!rr)tr=e.position;else if(!e.seekable)throw new FS.ErrnoError(70);var ir=e.stream_ops.read(e,t,I,B,tr);return rr||(e.position+=ir),ir},write(e,t,I,B,tr,rr){if(B<0||tr<0)throw new FS.ErrnoError(28);if(FS.isClosed(e))throw new FS.ErrnoError(8);if(!(e.flags&2097155))throw new FS.ErrnoError(8);if(FS.isDir(e.node.mode))throw new FS.ErrnoError(31);if(!e.stream_ops.write)throw new FS.ErrnoError(28);e.seekable&&e.flags&1024&&FS.llseek(e,0,2);var ir=typeof tr<"u";if(!ir)tr=e.position;else if(!e.seekable)throw new FS.ErrnoError(70);var lr=e.stream_ops.write(e,t,I,B,tr,rr);return ir||(e.position+=lr),lr},allocate(e,t,I){if(FS.isClosed(e))throw new FS.ErrnoError(8);if(t<0||I<=0)throw new FS.ErrnoError(28);if(!(e.flags&2097155))throw new FS.ErrnoError(8);if(!FS.isFile(e.node.mode)&&!FS.isDir(e.node.mode))throw new FS.ErrnoError(43);if(!e.stream_ops.allocate)throw new FS.ErrnoError(138);e.stream_ops.allocate(e,t,I)},mmap(e,t,I,B,tr){if(B&2&&!(tr&2)&&(e.flags&2097155)!==2)throw new FS.ErrnoError(2);if((e.flags&2097155)===1)throw new FS.ErrnoError(2);if(!e.stream_ops.mmap)throw new FS.ErrnoError(43);if(!t)throw new FS.ErrnoError(28);return e.stream_ops.mmap(e,t,I,B,tr)},msync(e,t,I,B,tr){return e.stream_ops.msync?e.stream_ops.msync(e,t,I,B,tr):0},ioctl(e,t,I){if(!e.stream_ops.ioctl)throw new FS.ErrnoError(59);return e.stream_ops.ioctl(e,t,I)},readFile(e,t={}){if(t.flags=t.flags||0,t.encoding=t.encoding||"binary",t.encoding!=="utf8"&&t.encoding!=="binary")throw new Error(`Invalid encoding type "${t.encoding}"`);var I,B=FS.open(e,t.flags),tr=FS.stat(e),rr=tr.size,ir=new Uint8Array(rr);return FS.read(B,ir,0,rr,0),t.encoding==="utf8"?I=UTF8ArrayToString(ir):t.encoding==="binary"&&(I=ir),FS.close(B),I},writeFile(e,t,I={}){I.flags=I.flags||577;var B=FS.open(e,I.flags,I.mode);if(typeof t=="string"){var tr=new Uint8Array(lengthBytesUTF8(t)+1),rr=stringToUTF8Array(t,tr,0,tr.length);FS.write(B,tr,0,rr,void 0,I.canOwn)}else if(ArrayBuffer.isView(t))FS.write(B,t,0,t.byteLength,void 0,I.canOwn);else throw new Error("Unsupported data type");FS.close(B)},cwd:()=>FS.currentPath,chdir(e){var t=FS.lookupPath(e,{follow:!0});if(t.node===null)throw new FS.ErrnoError(44);if(!FS.isDir(t.node.mode))throw new FS.ErrnoError(54);var I=FS.nodePermissions(t.node,"x");if(I)throw new FS.ErrnoError(I);FS.currentPath=t.path},createDefaultDirectories(){FS.mkdir("/tmp"),FS.mkdir("/home"),FS.mkdir("/home/web_user")},createDefaultDevices(){FS.mkdir("/dev"),FS.registerDevice(FS.makedev(1,3),{read:()=>0,write:(B,tr,rr,ir,lr)=>ir,llseek:()=>0}),FS.mkdev("/dev/null",FS.makedev(1,3)),TTY.register(FS.makedev(5,0),TTY.default_tty_ops),TTY.register(FS.makedev(6,0),TTY.default_tty1_ops),FS.mkdev("/dev/tty",FS.makedev(5,0)),FS.mkdev("/dev/tty1",FS.makedev(6,0));var e=new Uint8Array(1024),t=0,I=()=>(t===0&&(t=randomFill(e).byteLength),e[--t]);FS.createDevice("/dev","random",I),FS.createDevice("/dev","urandom",I),FS.mkdir("/dev/shm"),FS.mkdir("/dev/shm/tmp")},createSpecialDirectories(){FS.mkdir("/proc");var e=FS.mkdir("/proc/self");FS.mkdir("/proc/self/fd"),FS.mount({mount(){var t=FS.createNode(e,"fd",16895,73);return t.stream_ops={llseek:MEMFS.stream_ops.llseek},t.node_ops={lookup(I,B){var tr=+B,rr=FS.getStreamChecked(tr),ir={parent:null,mount:{mountpoint:"fake"},node_ops:{readlink:()=>rr.path},id:tr+1};return ir.parent=ir,ir},readdir(){return Array.from(FS.streams.entries()).filter(([I,B])=>B).map(([I,B])=>I.toString())}},t}},{},"/proc/self/fd")},createStandardStreams(e,t,I){e?FS.createDevice("/dev","stdin",e):FS.symlink("/dev/tty","/dev/stdin"),t?FS.createDevice("/dev","stdout",null,t):FS.symlink("/dev/tty","/dev/stdout"),I?FS.createDevice("/dev","stderr",null,I):FS.symlink("/dev/tty1","/dev/stderr"),FS.open("/dev/stdin",0),FS.open("/dev/stdout",1),FS.open("/dev/stderr",1)},staticInit(){FS.nameTable=new Array(4096),FS.mount(MEMFS,{},"/"),FS.createDefaultDirectories(),FS.createDefaultDevices(),FS.createSpecialDirectories(),FS.filesystems={MEMFS,IDBFS,NODEFS}},init(e,t,I){FS.initialized=!0,e??(e=Module.stdin),t??(t=Module.stdout),I??(I=Module.stderr),FS.createStandardStreams(e,t,I)},quit(){FS.initialized=!1,_fflush(0);for(var e=0;e<FS.streams.length;e++){var t=FS.streams[e];t&&FS.close(t)}},findObject(e,t){var I=FS.analyzePath(e,t);return I.exists?I.object:null},analyzePath(e,t){try{var I=FS.lookupPath(e,{follow:!t});e=I.path}catch{}var B={isRoot:!1,exists:!1,error:0,name:null,path:null,object:null,parentExists:!1,parentPath:null,parentObject:null};try{var I=FS.lookupPath(e,{parent:!0});B.parentExists=!0,B.parentPath=I.path,B.parentObject=I.node,B.name=PATH.basename(e),I=FS.lookupPath(e,{follow:!t}),B.exists=!0,B.path=I.path,B.object=I.node,B.name=I.node.name,B.isRoot=I.path==="/"}catch(tr){B.error=tr.errno}return B},createPath(e,t,I,B){e=typeof e=="string"?e:FS.getPath(e);for(var tr=t.split("/").reverse();tr.length;){var rr=tr.pop();if(rr){var ir=PATH.join2(e,rr);try{FS.mkdir(ir)}catch{}e=ir}}return ir},createFile(e,t,I,B,tr){var rr=PATH.join2(typeof e=="string"?e:FS.getPath(e),t),ir=FS_getMode(B,tr);return FS.create(rr,ir)},createDataFile(e,t,I,B,tr,rr){var ir=t;e&&(e=typeof e=="string"?e:FS.getPath(e),ir=t?PATH.join2(e,t):e);var lr=FS_getMode(B,tr),_r=FS.create(ir,lr);if(I){if(typeof I=="string"){for(var dr=new Array(I.length),fr=0,wr=I.length;fr<wr;++fr)dr[fr]=I.charCodeAt(fr);I=dr}FS.chmod(_r,lr|146);var xr=FS.open(_r,577);FS.write(xr,I,0,I.length,0,rr),FS.close(xr),FS.chmod(_r,lr)}},createDevice(e,t,I,B){var tr,rr=PATH.join2(typeof e=="string"?e:FS.getPath(e),t),ir=FS_getMode(!!I,!!B);(tr=FS.createDevice).major??(tr.major=64);var lr=FS.makedev(FS.createDevice.major++,0);return FS.registerDevice(lr,{open(_r){_r.seekable=!1},close(_r){var dr;(dr=B==null?void 0:B.buffer)!=null&&dr.length&&B(10)},read(_r,dr,fr,wr,xr){for(var vr=0,Mr=0;Mr<wr;Mr++){var Ar;try{Ar=I()}catch{throw new FS.ErrnoError(29)}if(Ar===void 0&&vr===0)throw new FS.ErrnoError(6);if(Ar==null)break;vr++,dr[fr+Mr]=Ar}return vr&&(_r.node.atime=Date.now()),vr},write(_r,dr,fr,wr,xr){for(var vr=0;vr<wr;vr++)try{B(dr[fr+vr])}catch{throw new FS.ErrnoError(29)}return wr&&(_r.node.mtime=_r.node.ctime=Date.now()),vr}}),FS.mkdev(rr,ir,lr)},forceLoadFile(e){if(e.isDevice||e.isFolder||e.link||e.contents)return!0;if(typeof XMLHttpRequest<"u")throw new Error("Lazy loading should have been performed (contents set) in createLazyFile, but it was not. Lazy loading only works in web workers. Use --embed-file or --preload-file in emcc on the main thread.");try{e.contents=readBinary(e.url),e.usedBytes=e.contents.length}catch{throw new FS.ErrnoError(29)}},createLazyFile(e,t,I,B,tr){class rr{constructor(){P$2(this,"lengthKnown",!1),P$2(this,"chunks",[])}get(vr){if(!(vr>this.length-1||vr<0)){var Mr=vr%this.chunkSize,Ar=vr/this.chunkSize|0;return this.getter(Ar)[Mr]}}setDataGetter(vr){this.getter=vr}cacheLength(){var vr=new XMLHttpRequest;if(vr.open("HEAD",I,!1),vr.send(null),!(vr.status>=200&&vr.status<300||vr.status===304))throw new Error("Couldn't load "+I+". Status: "+vr.status);var Mr=Number(vr.getResponseHeader("Content-length")),Ar,Ir=(Ar=vr.getResponseHeader("Accept-Ranges"))&&Ar==="bytes",Cr=(Ar=vr.getResponseHeader("Content-Encoding"))&&Ar==="gzip",gr=1024*1024;Ir||(gr=Mr);var hr=($r,zr)=>{if($r>zr)throw new Error("invalid range ("+$r+", "+zr+") or no bytes requested!");if(zr>Mr-1)throw new Error("only "+Mr+" bytes available! programmer error!");var Dr=new XMLHttpRequest;if(Dr.open("GET",I,!1),Mr!==gr&&Dr.setRequestHeader("Range","bytes="+$r+"-"+zr),Dr.responseType="arraybuffer",Dr.overrideMimeType&&Dr.overrideMimeType("text/plain; charset=x-user-defined"),Dr.send(null),!(Dr.status>=200&&Dr.status<300||Dr.status===304))throw new Error("Couldn't load "+I+". Status: "+Dr.status);return Dr.response!==void 0?new Uint8Array(Dr.response||[]):intArrayFromString(Dr.responseText||"")},yr=this;yr.setDataGetter($r=>{var zr=$r*gr,Dr=($r+1)*gr-1;if(Dr=Math.min(Dr,Mr-1),typeof yr.chunks[$r]>"u"&&(yr.chunks[$r]=hr(zr,Dr)),typeof yr.chunks[$r]>"u")throw new Error("doXHR failed!");return yr.chunks[$r]}),(Cr||!Mr)&&(gr=Mr=1,Mr=this.getter(0).length,gr=Mr,out("LazyFiles on gzip forces download of the whole file when length is accessed")),this._length=Mr,this._chunkSize=gr,this.lengthKnown=!0}get length(){return this.lengthKnown||this.cacheLength(),this._length}get chunkSize(){return this.lengthKnown||this.cacheLength(),this._chunkSize}}if(typeof XMLHttpRequest<"u"){if(!ENVIRONMENT_IS_WORKER)throw"Cannot do synchronous binary XHRs outside webworkers in modern browsers. Use --embed-file or --preload-file in emcc";var ir=new rr,lr={isDevice:!1,contents:ir}}else var lr={isDevice:!1,url:I};var _r=FS.createFile(e,t,lr,B,tr);lr.contents?_r.contents=lr.contents:lr.url&&(_r.contents=null,_r.url=lr.url),Object.defineProperties(_r,{usedBytes:{get:function(){return this.contents.length}}});var dr={},fr=Object.keys(_r.stream_ops);fr.forEach(xr=>{var vr=_r.stream_ops[xr];dr[xr]=(...Mr)=>(FS.forceLoadFile(_r),vr(...Mr))});function wr(xr,vr,Mr,Ar,Ir){var Cr=xr.node.contents;if(Ir>=Cr.length)return 0;var gr=Math.min(Cr.length-Ir,Ar);if(Cr.slice)for(var hr=0;hr<gr;hr++)vr[Mr+hr]=Cr[Ir+hr];else for(var hr=0;hr<gr;hr++)vr[Mr+hr]=Cr.get(Ir+hr);return gr}return dr.read=(xr,vr,Mr,Ar,Ir)=>(FS.forceLoadFile(_r),wr(xr,vr,Mr,Ar,Ir)),dr.mmap=(xr,vr,Mr,Ar,Ir)=>{FS.forceLoadFile(_r);var Cr=mmapAlloc(vr);if(!Cr)throw new FS.ErrnoError(48);return wr(xr,HEAP8,Cr,vr,Mr),{ptr:Cr,allocated:!0}},_r.stream_ops=dr,_r}},SYSCALLS={DEFAULT_POLLMASK:5,calculateAt(e,t,I){if(PATH.isAbs(t))return t;var B;if(e===-100)B=FS.cwd();else{var tr=SYSCALLS.getStreamFromFD(e);B=tr.path}if(t.length==0){if(!I)throw new FS.ErrnoError(44);return B}return B+"/"+t},doStat(e,t,I){var B=e(t);HEAP32[I>>2]=B.dev,HEAP32[I+4>>2]=B.mode,HEAPU32[I+8>>2]=B.nlink,HEAP32[I+12>>2]=B.uid,HEAP32[I+16>>2]=B.gid,HEAP32[I+20>>2]=B.rdev,HEAP64[I+24>>3]=BigInt(B.size),HEAP32[I+32>>2]=4096,HEAP32[I+36>>2]=B.blocks;var tr=B.atime.getTime(),rr=B.mtime.getTime(),ir=B.ctime.getTime();return HEAP64[I+40>>3]=BigInt(Math.floor(tr/1e3)),HEAPU32[I+48>>2]=tr%1e3*1e3*1e3,HEAP64[I+56>>3]=BigInt(Math.floor(rr/1e3)),HEAPU32[I+64>>2]=rr%1e3*1e3*1e3,HEAP64[I+72>>3]=BigInt(Math.floor(ir/1e3)),HEAPU32[I+80>>2]=ir%1e3*1e3*1e3,HEAP64[I+88>>3]=BigInt(B.ino),0},doMsync(e,t,I,B,tr){if(!FS.isFile(t.node.mode))throw new FS.ErrnoError(43);if(B&2)return 0;var rr=HEAPU8.slice(e,e+I);FS.msync(t,rr,tr,I,B)},getStreamFromFD(e){var t=FS.getStreamChecked(e);return t},varargs:void 0,getStr(e){var t=UTF8ToString(e);return t}},___syscall__newselect=function(e,t,I,B,tr){try{for(var rr=0,ir=t?HEAP32[t>>2]:0,lr=t?HEAP32[t+4>>2]:0,_r=I?HEAP32[I>>2]:0,dr=I?HEAP32[I+4>>2]:0,fr=B?HEAP32[B>>2]:0,wr=B?HEAP32[B+4>>2]:0,xr=0,vr=0,Mr=0,Ar=0,Ir=0,Cr=0,gr=(t?HEAP32[t>>2]:0)|(I?HEAP32[I>>2]:0)|(B?HEAP32[B>>2]:0),hr=(t?HEAP32[t+4>>2]:0)|(I?HEAP32[I+4>>2]:0)|(B?HEAP32[B+4>>2]:0),yr=(Gr,Qr,ss,ts)=>Gr<32?Qr&ts:ss&ts,$r=0;$r<e;$r++){var zr=1<<$r%32;if(yr($r,gr,hr,zr)){var Dr=SYSCALLS.getStreamFromFD($r),es=SYSCALLS.DEFAULT_POLLMASK;if(Dr.stream_ops.poll){var rs=-1;if(tr){var ns=t?HEAP32[tr>>2]:0,Or=t?HEAP32[tr+4>>2]:0;rs=(ns+Or/1e6)*1e3}es=Dr.stream_ops.poll(Dr,rs)}es&1&&yr($r,ir,lr,zr)&&($r<32?xr=xr|zr:vr=vr|zr,rr++),es&4&&yr($r,_r,dr,zr)&&($r<32?Mr=Mr|zr:Ar=Ar|zr,rr++),es&2&&yr($r,fr,wr,zr)&&($r<32?Ir=Ir|zr:Cr=Cr|zr,rr++)}}return t&&(HEAP32[t>>2]=xr,HEAP32[t+4>>2]=vr),I&&(HEAP32[I>>2]=Mr,HEAP32[I+4>>2]=Ar),B&&(HEAP32[B>>2]=Ir,HEAP32[B+4>>2]=Cr),rr}catch(Gr){if(typeof FS>"u"||Gr.name!=="ErrnoError")throw Gr;return-Gr.errno}};___syscall__newselect.sig="iipppp";var SOCKFS={websocketArgs:{},callbacks:{},on(e,t){SOCKFS.callbacks[e]=t},emit(e,t){var I,B;(B=(I=SOCKFS.callbacks)[e])==null||B.call(I,t)},mount(e){return SOCKFS.websocketArgs=Module.websocket||{},(Module.websocket??(Module.websocket={})).on=SOCKFS.on,FS.createNode(null,"/",16895,0)},createSocket(e,t,I){t&=-526337;var B=t==1;if(B&&I&&I!=6)throw new FS.ErrnoError(66);var tr={family:e,type:t,protocol:I,server:null,error:null,peers:{},pending:[],recv_queue:[],sock_ops:SOCKFS.websocket_sock_ops},rr=SOCKFS.nextname(),ir=FS.createNode(SOCKFS.root,rr,49152,0);ir.sock=tr;var lr=FS.createStream({path:rr,node:ir,flags:2,seekable:!1,stream_ops:SOCKFS.stream_ops});return tr.stream=lr,tr},getSocket(e){var t=FS.getStream(e);return!t||!FS.isSocket(t.node.mode)?null:t.node.sock},stream_ops:{poll(e){var t=e.node.sock;return t.sock_ops.poll(t)},ioctl(e,t,I){var B=e.node.sock;return B.sock_ops.ioctl(B,t,I)},read(e,t,I,B,tr){var rr=e.node.sock,ir=rr.sock_ops.recvmsg(rr,B);return ir?(t.set(ir.buffer,I),ir.buffer.length):0},write(e,t,I,B,tr){var rr=e.node.sock;return rr.sock_ops.sendmsg(rr,t,I,B)},close(e){var t=e.node.sock;t.sock_ops.close(t)}},nextname(){return SOCKFS.nextname.current||(SOCKFS.nextname.current=0),`socket[${SOCKFS.nextname.current++}]`},websocket_sock_ops:{createPeer(e,t,I){var B;if(typeof t=="object"&&(B=t,t=null,I=null),B)if(B._socket)t=B._socket.remoteAddress,I=B._socket.remotePort;else{var tr=/ws[s]?:\/\/([^:]+):(\d+)/.exec(B.url);if(!tr)throw new Error("WebSocket URL must be in the format ws(s)://address:port");t=tr[1],I=parseInt(tr[2],10)}else try{var rr="ws:#".replace("#","//"),ir="binary",lr=void 0;if(SOCKFS.websocketArgs.url&&(rr=SOCKFS.websocketArgs.url),SOCKFS.websocketArgs.subprotocol?ir=SOCKFS.websocketArgs.subprotocol:SOCKFS.websocketArgs.subprotocol===null&&(ir="null"),rr==="ws://"||rr==="wss://"){var _r=t.split("/");rr=rr+_r[0]+":"+I+"/"+_r.slice(1).join("/")}ir!=="null"&&(ir=ir.replace(/^ +| +$/g,"").split(/ *, */),lr=ir);var dr;ENVIRONMENT_IS_NODE?dr=require("ws"):dr=WebSocket,B=new dr(rr,lr),B.binaryType="arraybuffer"}catch{throw new FS.ErrnoError(23)}var fr={addr:t,port:I,socket:B,msg_send_queue:[]};return SOCKFS.websocket_sock_ops.addPeer(e,fr),SOCKFS.websocket_sock_ops.handlePeerEvents(e,fr),e.type===2&&typeof e.sport<"u"&&fr.msg_send_queue.push(new Uint8Array([255,255,255,255,112,111,114,116,(e.sport&65280)>>8,e.sport&255])),fr},getPeer(e,t,I){return e.peers[t+":"+I]},addPeer(e,t){e.peers[t.addr+":"+t.port]=t},removePeer(e,t){delete e.peers[t.addr+":"+t.port]},handlePeerEvents(e,t){var I=!0,B=function(){e.connecting=!1,SOCKFS.emit("open",e.stream.fd);try{for(var rr=t.msg_send_queue.shift();rr;)t.socket.send(rr),rr=t.msg_send_queue.shift()}catch{t.socket.close()}};function tr(rr){if(typeof rr=="string"){var ir=new TextEncoder;rr=ir.encode(rr)}else{if(assert(rr.byteLength!==void 0),rr.byteLength==0)return;rr=new Uint8Array(rr)}var lr=I;if(I=!1,lr&&rr.length===10&&rr[0]===255&&rr[1]===255&&rr[2]===255&&rr[3]===255&&rr[4]===112&&rr[5]===111&&rr[6]===114&&rr[7]===116){var _r=rr[8]<<8|rr[9];SOCKFS.websocket_sock_ops.removePeer(e,t),t.port=_r,SOCKFS.websocket_sock_ops.addPeer(e,t);return}e.recv_queue.push({addr:t.addr,port:t.port,data:rr}),SOCKFS.emit("message",e.stream.fd)}ENVIRONMENT_IS_NODE?(t.socket.on("open",B),t.socket.on("message",function(rr,ir){ir&&tr(new Uint8Array(rr).buffer)}),t.socket.on("close",function(){SOCKFS.emit("close",e.stream.fd)}),t.socket.on("error",function(rr){e.error=14,SOCKFS.emit("error",[e.stream.fd,e.error,"ECONNREFUSED: Connection refused"])})):(t.socket.onopen=B,t.socket.onclose=function(){SOCKFS.emit("close",e.stream.fd)},t.socket.onmessage=function(rr){tr(rr.data)},t.socket.onerror=function(rr){e.error=14,SOCKFS.emit("error",[e.stream.fd,e.error,"ECONNREFUSED: Connection refused"])})},poll(e){if(e.type===1&&e.server)return e.pending.length?65:0;var t=0,I=e.type===1?SOCKFS.websocket_sock_ops.getPeer(e,e.daddr,e.dport):null;return(e.recv_queue.length||!I||I&&I.socket.readyState===I.socket.CLOSING||I&&I.socket.readyState===I.socket.CLOSED)&&(t|=65),(!I||I&&I.socket.readyState===I.socket.OPEN)&&(t|=4),(I&&I.socket.readyState===I.socket.CLOSING||I&&I.socket.readyState===I.socket.CLOSED)&&(e.connecting?t|=4:t|=16),t},ioctl(e,t,I){switch(t){case 21531:var B=0;return e.recv_queue.length&&(B=e.recv_queue[0].data.length),HEAP32[I>>2]=B,0;default:return 28}},close(e){if(e.server){try{e.server.close()}catch{}e.server=null}for(var t=Object.keys(e.peers),I=0;I<t.length;I++){var B=e.peers[t[I]];try{B.socket.close()}catch{}SOCKFS.websocket_sock_ops.removePeer(e,B)}return 0},bind(e,t,I){if(typeof e.saddr<"u"||typeof e.sport<"u")throw new FS.ErrnoError(28);if(e.saddr=t,e.sport=I,e.type===2){e.server&&(e.server.close(),e.server=null);try{e.sock_ops.listen(e,0)}catch(B){if(B.name!=="ErrnoError"||B.errno!==138)throw B}}},connect(e,t,I){if(e.server)throw new FS.ErrnoError(138);if(typeof e.daddr<"u"&&typeof e.dport<"u"){var B=SOCKFS.websocket_sock_ops.getPeer(e,e.daddr,e.dport);if(B)throw B.socket.readyState===B.socket.CONNECTING?new FS.ErrnoError(7):new FS.ErrnoError(30)}var tr=SOCKFS.websocket_sock_ops.createPeer(e,t,I);e.daddr=tr.addr,e.dport=tr.port,e.connecting=!0},listen(e,t){if(!ENVIRONMENT_IS_NODE)throw new FS.ErrnoError(138);if(e.server)throw new FS.ErrnoError(28);var I=require("ws").Server,B=e.saddr;e.server=new I({host:B,port:e.sport}),SOCKFS.emit("listen",e.stream.fd),e.server.on("connection",function(tr){if(e.type===1){var rr=SOCKFS.createSocket(e.family,e.type,e.protocol),ir=SOCKFS.websocket_sock_ops.createPeer(rr,tr);rr.daddr=ir.addr,rr.dport=ir.port,e.pending.push(rr),SOCKFS.emit("connection",rr.stream.fd)}else SOCKFS.websocket_sock_ops.createPeer(e,tr),SOCKFS.emit("connection",e.stream.fd)}),e.server.on("close",function(){SOCKFS.emit("close",e.stream.fd),e.server=null}),e.server.on("error",function(tr){e.error=23,SOCKFS.emit("error",[e.stream.fd,e.error,"EHOSTUNREACH: Host is unreachable"])})},accept(e){if(!e.server||!e.pending.length)throw new FS.ErrnoError(28);var t=e.pending.shift();return t.stream.flags=e.stream.flags,t},getname(e,t){var I,B;if(t){if(e.daddr===void 0||e.dport===void 0)throw new FS.ErrnoError(53);I=e.daddr,B=e.dport}else I=e.saddr||0,B=e.sport||0;return{addr:I,port:B}},sendmsg(e,t,I,B,tr,rr){if(e.type===2){if((tr===void 0||rr===void 0)&&(tr=e.daddr,rr=e.dport),tr===void 0||rr===void 0)throw new FS.ErrnoError(17)}else tr=e.daddr,rr=e.dport;var ir=SOCKFS.websocket_sock_ops.getPeer(e,tr,rr);if(e.type===1&&(!ir||ir.socket.readyState===ir.socket.CLOSING||ir.socket.readyState===ir.socket.CLOSED))throw new FS.ErrnoError(53);ArrayBuffer.isView(t)&&(I+=t.byteOffset,t=t.buffer);var lr=t.slice(I,I+B);if(!ir||ir.socket.readyState!==ir.socket.OPEN)return e.type===2&&(!ir||ir.socket.readyState===ir.socket.CLOSING||ir.socket.readyState===ir.socket.CLOSED)&&(ir=SOCKFS.websocket_sock_ops.createPeer(e,tr,rr)),ir.msg_send_queue.push(lr),B;try{return ir.socket.send(lr),B}catch{throw new FS.ErrnoError(28)}},recvmsg(e,t){if(e.type===1&&e.server)throw new FS.ErrnoError(53);var I=e.recv_queue.shift();if(!I){if(e.type===1){var B=SOCKFS.websocket_sock_ops.getPeer(e,e.daddr,e.dport);if(!B)throw new FS.ErrnoError(53);if(B.socket.readyState===B.socket.CLOSING||B.socket.readyState===B.socket.CLOSED)return null;throw new FS.ErrnoError(6)}throw new FS.ErrnoError(6)}var tr=I.data.byteLength||I.data.length,rr=I.data.byteOffset||0,ir=I.data.buffer||I.data,lr=Math.min(t,tr),_r={buffer:new Uint8Array(ir,rr,lr),addr:I.addr,port:I.port};if(e.type===1&&lr<tr){var dr=tr-lr;I.data=new Uint8Array(ir,rr+lr,dr),e.recv_queue.unshift(I)}return _r}}},getSocketFromFD=e=>{var t=SOCKFS.getSocket(e);if(!t)throw new FS.ErrnoError(8);return t},inetNtop4=e=>(e&255)+"."+(e>>8&255)+"."+(e>>16&255)+"."+(e>>24&255),inetNtop6=e=>{var t="",I=0,B=0,tr=0,rr=0,ir=0,lr=0,_r=[e[0]&65535,e[0]>>16,e[1]&65535,e[1]>>16,e[2]&65535,e[2]>>16,e[3]&65535,e[3]>>16],dr=!0,fr="";for(lr=0;lr<5;lr++)if(_r[lr]!==0){dr=!1;break}if(dr){if(fr=inetNtop4(_r[6]|_r[7]<<16),_r[5]===-1)return t="::ffff:",t+=fr,t;if(_r[5]===0)return t="::",fr==="0.0.0.0"&&(fr=""),fr==="0.0.0.1"&&(fr="1"),t+=fr,t}for(I=0;I<8;I++)_r[I]===0&&(I-tr>1&&(ir=0),tr=I,ir++),ir>B&&(B=ir,rr=I-B+1);for(I=0;I<8;I++){if(B>1&&_r[I]===0&&I>=rr&&I<rr+B){I===rr&&(t+=":",rr===0&&(t+=":"));continue}t+=Number(_ntohs(_r[I]&65535)).toString(16),t+=I<7?":":""}return t},readSockaddr=(e,t)=>{var I=HEAP16[e>>1],B=_ntohs(HEAPU16[e+2>>1]),tr;switch(I){case 2:if(t!==16)return{errno:28};tr=HEAP32[e+4>>2],tr=inetNtop4(tr);break;case 10:if(t!==28)return{errno:28};tr=[HEAP32[e+8>>2],HEAP32[e+12>>2],HEAP32[e+16>>2],HEAP32[e+20>>2]],tr=inetNtop6(tr);break;default:return{errno:5}}return{family:I,addr:tr,port:B}},inetPton4=e=>{for(var t=e.split("."),I=0;I<4;I++){var B=Number(t[I]);if(isNaN(B))return null;t[I]=B}return(t[0]|t[1]<<8|t[2]<<16|t[3]<<24)>>>0},jstoi_q=e=>parseInt(e),inetPton6=e=>{var t,I,B,tr,rr=/^((?=.*::)(?!.*::.+::)(::)?([\dA-F]{1,4}:(:|\b)|){5}|([\dA-F]{1,4}:){6})((([\dA-F]{1,4}((?!\3)::|:\b|$))|(?!\2\3)){2}|(((2[0-4]|1\d|[1-9])?\d|25[0-5])\.?\b){4})$/i,ir=[];if(!rr.test(e))return null;if(e==="::")return[0,0,0,0,0,0,0,0];for(e.startsWith("::")?e=e.replace("::","Z:"):e=e.replace("::",":Z:"),e.indexOf(".")>0?(e=e.replace(new RegExp("[.]","g"),":"),t=e.split(":"),t[t.length-4]=jstoi_q(t[t.length-4])+jstoi_q(t[t.length-3])*256,t[t.length-3]=jstoi_q(t[t.length-2])+jstoi_q(t[t.length-1])*256,t=t.slice(0,t.length-2)):t=e.split(":"),B=0,tr=0,I=0;I<t.length;I++)if(typeof t[I]=="string")if(t[I]==="Z"){for(tr=0;tr<8-t.length+1;tr++)ir[I+tr]=0;B=tr-1}else ir[I+B]=_htons(parseInt(t[I],16));else ir[I+B]=t[I];return[ir[1]<<16|ir[0],ir[3]<<16|ir[2],ir[5]<<16|ir[4],ir[7]<<16|ir[6]]},DNS={address_map:{id:1,addrs:{},names:{}},lookup_name(e){var t=inetPton4(e);if(t!==null||(t=inetPton6(e),t!==null))return e;var I;if(DNS.address_map.addrs[e])I=DNS.address_map.addrs[e];else{var B=DNS.address_map.id++;assert(B<65535,"exceeded max address mappings of 65535"),I="172.29."+(B&255)+"."+(B&65280),DNS.address_map.names[I]=e,DNS.address_map.addrs[e]=I}return I},lookup_addr(e){return DNS.address_map.names[e]?DNS.address_map.names[e]:null}},getSocketAddress=(e,t)=>{var I=readSockaddr(e,t);if(I.errno)throw new FS.ErrnoError(I.errno);return I.addr=DNS.lookup_addr(I.addr)||I.addr,I};function ___syscall_bind(e,t,I,B,tr,rr){try{var ir=getSocketFromFD(e),lr=getSocketAddress(t,I);return ir.sock_ops.bind(ir,lr.addr,lr.port),0}catch(_r){if(typeof FS>"u"||_r.name!=="ErrnoError")throw _r;return-_r.errno}}___syscall_bind.sig="iippiii";function ___syscall_chdir(e){try{return e=SYSCALLS.getStr(e),FS.chdir(e),0}catch(t){if(typeof FS>"u"||t.name!=="ErrnoError")throw t;return-t.errno}}___syscall_chdir.sig="ip";function ___syscall_chmod(e,t){try{return e=SYSCALLS.getStr(e),FS.chmod(e,t),0}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_chmod.sig="ipi";function ___syscall_connect(e,t,I,B,tr,rr){try{var ir=getSocketFromFD(e),lr=getSocketAddress(t,I);return ir.sock_ops.connect(ir,lr.addr,lr.port),0}catch(_r){if(typeof FS>"u"||_r.name!=="ErrnoError")throw _r;return-_r.errno}}___syscall_connect.sig="iippiii";function ___syscall_dup(e){try{var t=SYSCALLS.getStreamFromFD(e);return FS.dupStream(t).fd}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_dup.sig="ii";function ___syscall_dup3(e,t,I){try{var B=SYSCALLS.getStreamFromFD(e);if(B.fd===t)return-28;if(t<0||t>=FS.MAX_OPEN_FDS)return-8;var tr=FS.getStream(t);return tr&&FS.close(tr),FS.dupStream(B,t).fd}catch(rr){if(typeof FS>"u"||rr.name!=="ErrnoError")throw rr;return-rr.errno}}___syscall_dup3.sig="iiii";function ___syscall_faccessat(e,t,I,B){try{if(t=SYSCALLS.getStr(t),t=SYSCALLS.calculateAt(e,t),I&-8)return-28;var tr=FS.lookupPath(t,{follow:!0}),rr=tr.node;if(!rr)return-44;var ir="";return I&4&&(ir+="r"),I&2&&(ir+="w"),I&1&&(ir+="x"),ir&&FS.nodePermissions(rr,ir)?-2:0}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return-lr.errno}}___syscall_faccessat.sig="iipii";var ___syscall_fadvise64=(e,t,I,B)=>0;___syscall_fadvise64.sig="iijji";var INT53_MAX=9007199254740992,INT53_MIN=-9007199254740992,bigintToI53Checked=e=>e<INT53_MIN||e>INT53_MAX?NaN:Number(e);function ___syscall_fallocate(e,t,I,B){I=bigintToI53Checked(I),B=bigintToI53Checked(B);try{if(isNaN(I))return 61;var tr=SYSCALLS.getStreamFromFD(e);return FS.allocate(tr,I,B),0}catch(rr){if(typeof FS>"u"||rr.name!=="ErrnoError")throw rr;return-rr.errno}}___syscall_fallocate.sig="iiijj";var syscallGetVarargI=()=>{var e=HEAP32[+SYSCALLS.varargs>>2];return SYSCALLS.varargs+=4,e},syscallGetVarargP=syscallGetVarargI;function ___syscall_fcntl64(e,t,I){SYSCALLS.varargs=I;try{var B=SYSCALLS.getStreamFromFD(e);switch(t){case 0:{var tr=syscallGetVarargI();if(tr<0)return-28;for(;FS.streams[tr];)tr++;var rr;return rr=FS.dupStream(B,tr),rr.fd}case 1:case 2:return 0;case 3:return B.flags;case 4:{var tr=syscallGetVarargI();return B.flags|=tr,0}case 12:{var tr=syscallGetVarargP(),ir=0;return HEAP16[tr+ir>>1]=2,0}case 13:case 14:return 0}return-28}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return-lr.errno}}___syscall_fcntl64.sig="iiip";function ___syscall_fdatasync(e){try{var t=SYSCALLS.getStreamFromFD(e);return 0}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_fdatasync.sig="ii";function ___syscall_fstat64(e,t){try{var I=SYSCALLS.getStreamFromFD(e);return SYSCALLS.doStat(FS.stat,I.path,t)}catch(B){if(typeof FS>"u"||B.name!=="ErrnoError")throw B;return-B.errno}}___syscall_fstat64.sig="iip";function ___syscall_ftruncate64(e,t){t=bigintToI53Checked(t);try{return isNaN(t)?61:(FS.ftruncate(e,t),0)}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_ftruncate64.sig="iij";var stringToUTF8=(e,t,I)=>stringToUTF8Array(e,HEAPU8,t,I);function ___syscall_getcwd(e,t){try{if(t===0)return-28;var I=FS.cwd(),B=lengthBytesUTF8(I)+1;return t<B?-68:(stringToUTF8(I,e,t),B)}catch(tr){if(typeof FS>"u"||tr.name!=="ErrnoError")throw tr;return-tr.errno}}___syscall_getcwd.sig="ipp";function ___syscall_getdents64(e,t,I){try{var B=SYSCALLS.getStreamFromFD(e);B.getdents||(B.getdents=FS.readdir(B.path));for(var tr=280,rr=0,ir=FS.llseek(B,0,1),lr=Math.floor(ir/tr),_r=Math.min(B.getdents.length,lr+Math.floor(I/tr)),dr=lr;dr<_r;dr++){var fr,wr,xr=B.getdents[dr];if(xr===".")fr=B.node.id,wr=4;else if(xr===".."){var vr=FS.lookupPath(B.path,{parent:!0});fr=vr.node.id,wr=4}else{var Mr;try{Mr=FS.lookupNode(B.node,xr)}catch(Ar){if((Ar==null?void 0:Ar.errno)===28)continue;throw Ar}fr=Mr.id,wr=FS.isChrdev(Mr.mode)?2:FS.isDir(Mr.mode)?4:FS.isLink(Mr.mode)?10:8}HEAP64[t+rr>>3]=BigInt(fr),HEAP64[t+rr+8>>3]=BigInt((dr+1)*tr),HEAP16[t+rr+16>>1]=280,HEAP8[t+rr+18]=wr,stringToUTF8(xr,t+rr+19,256),rr+=tr}return FS.llseek(B,dr*tr,0),rr}catch(Ar){if(typeof FS>"u"||Ar.name!=="ErrnoError")throw Ar;return-Ar.errno}}___syscall_getdents64.sig="iipp";var writeSockaddr=(e,t,I,B,tr)=>{switch(t){case 2:I=inetPton4(I),zeroMemory(e,16),tr&&(HEAP32[tr>>2]=16),HEAP16[e>>1]=t,HEAP32[e+4>>2]=I,HEAP16[e+2>>1]=_htons(B);break;case 10:I=inetPton6(I),zeroMemory(e,28),tr&&(HEAP32[tr>>2]=28),HEAP32[e>>2]=t,HEAP32[e+8>>2]=I[0],HEAP32[e+12>>2]=I[1],HEAP32[e+16>>2]=I[2],HEAP32[e+20>>2]=I[3],HEAP16[e+2>>1]=_htons(B);break;default:return 5}return 0};function ___syscall_getsockname(e,t,I,B,tr,rr){try{var ir=getSocketFromFD(e),lr=writeSockaddr(t,ir.family,DNS.lookup_name(ir.saddr||"0.0.0.0"),ir.sport,I);return 0}catch(_r){if(typeof FS>"u"||_r.name!=="ErrnoError")throw _r;return-_r.errno}}___syscall_getsockname.sig="iippiii";function ___syscall_getsockopt(e,t,I,B,tr,rr){try{var ir=getSocketFromFD(e);return t===1&&I===4?(HEAP32[B>>2]=ir.error,HEAP32[tr>>2]=4,ir.error=null,0):-50}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return-lr.errno}}___syscall_getsockopt.sig="iiiippi";function ___syscall_ioctl(e,t,I){SYSCALLS.varargs=I;try{var B=SYSCALLS.getStreamFromFD(e);switch(t){case 21509:return B.tty?0:-59;case 21505:{if(!B.tty)return-59;if(B.tty.ops.ioctl_tcgets){var tr=B.tty.ops.ioctl_tcgets(B),rr=syscallGetVarargP();HEAP32[rr>>2]=tr.c_iflag||0,HEAP32[rr+4>>2]=tr.c_oflag||0,HEAP32[rr+8>>2]=tr.c_cflag||0,HEAP32[rr+12>>2]=tr.c_lflag||0;for(var ir=0;ir<32;ir++)HEAP8[rr+ir+17]=tr.c_cc[ir]||0;return 0}return 0}case 21510:case 21511:case 21512:return B.tty?0:-59;case 21506:case 21507:case 21508:{if(!B.tty)return-59;if(B.tty.ops.ioctl_tcsets){for(var rr=syscallGetVarargP(),lr=HEAP32[rr>>2],_r=HEAP32[rr+4>>2],dr=HEAP32[rr+8>>2],fr=HEAP32[rr+12>>2],wr=[],ir=0;ir<32;ir++)wr.push(HEAP8[rr+ir+17]);return B.tty.ops.ioctl_tcsets(B.tty,t,{c_iflag:lr,c_oflag:_r,c_cflag:dr,c_lflag:fr,c_cc:wr})}return 0}case 21519:{if(!B.tty)return-59;var rr=syscallGetVarargP();return HEAP32[rr>>2]=0,0}case 21520:return B.tty?-28:-59;case 21531:{var rr=syscallGetVarargP();return FS.ioctl(B,t,rr)}case 21523:{if(!B.tty)return-59;if(B.tty.ops.ioctl_tiocgwinsz){var xr=B.tty.ops.ioctl_tiocgwinsz(B.tty),rr=syscallGetVarargP();HEAP16[rr>>1]=xr[0],HEAP16[rr+2>>1]=xr[1]}return 0}case 21524:return B.tty?0:-59;case 21515:return B.tty?0:-59;default:return-28}}catch(vr){if(typeof FS>"u"||vr.name!=="ErrnoError")throw vr;return-vr.errno}}___syscall_ioctl.sig="iiip";function ___syscall_lstat64(e,t){try{return e=SYSCALLS.getStr(e),SYSCALLS.doStat(FS.lstat,e,t)}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_lstat64.sig="ipp";function ___syscall_mkdirat(e,t,I){try{return t=SYSCALLS.getStr(t),t=SYSCALLS.calculateAt(e,t),FS.mkdir(t,I,0),0}catch(B){if(typeof FS>"u"||B.name!=="ErrnoError")throw B;return-B.errno}}___syscall_mkdirat.sig="iipi";function ___syscall_newfstatat(e,t,I,B){try{t=SYSCALLS.getStr(t);var tr=B&256,rr=B&4096;return B=B&-6401,t=SYSCALLS.calculateAt(e,t,rr),SYSCALLS.doStat(tr?FS.lstat:FS.stat,t,I)}catch(ir){if(typeof FS>"u"||ir.name!=="ErrnoError")throw ir;return-ir.errno}}___syscall_newfstatat.sig="iippi";function ___syscall_openat(e,t,I,B){SYSCALLS.varargs=B;try{t=SYSCALLS.getStr(t),t=SYSCALLS.calculateAt(e,t);var tr=B?syscallGetVarargI():0;return FS.open(t,I,tr).fd}catch(rr){if(typeof FS>"u"||rr.name!=="ErrnoError")throw rr;return-rr.errno}}___syscall_openat.sig="iipip";var PIPEFS={BUCKET_BUFFER_SIZE:8192,mount(e){return FS.createNode(null,"/",16895,0)},createPipe(){var e={buckets:[],refcnt:2};e.buckets.push({buffer:new Uint8Array(PIPEFS.BUCKET_BUFFER_SIZE),offset:0,roffset:0});var t=PIPEFS.nextname(),I=PIPEFS.nextname(),B=FS.createNode(PIPEFS.root,t,4096,0),tr=FS.createNode(PIPEFS.root,I,4096,0);B.pipe=e,tr.pipe=e;var rr=FS.createStream({path:t,node:B,flags:0,seekable:!1,stream_ops:PIPEFS.stream_ops});B.stream=rr;var ir=FS.createStream({path:I,node:tr,flags:1,seekable:!1,stream_ops:PIPEFS.stream_ops});return tr.stream=ir,{readable_fd:rr.fd,writable_fd:ir.fd}},stream_ops:{poll(e){var t=e.node.pipe;if((e.flags&2097155)===1)return 260;if(t.buckets.length>0)for(var I=0;I<t.buckets.length;I++){var B=t.buckets[I];if(B.offset-B.roffset>0)return 65}return 0},ioctl(e,t,I){return 28},fsync(e){return 28},read(e,t,I,B,tr){for(var rr=e.node.pipe,ir=0,lr=0;lr<rr.buckets.length;lr++){var _r=rr.buckets[lr];ir+=_r.offset-_r.roffset}var dr=t.subarray(I,I+B);if(B<=0)return 0;if(ir==0)throw new FS.ErrnoError(6);for(var fr=Math.min(ir,B),wr=fr,xr=0,lr=0;lr<rr.buckets.length;lr++){var vr=rr.buckets[lr],Mr=vr.offset-vr.roffset;if(fr<=Mr){var Ar=vr.buffer.subarray(vr.roffset,vr.offset);fr<Mr?(Ar=Ar.subarray(0,fr),vr.roffset+=fr):xr++,dr.set(Ar);break}else{var Ar=vr.buffer.subarray(vr.roffset,vr.offset);dr.set(Ar),dr=dr.subarray(Ar.byteLength),fr-=Ar.byteLength,xr++}}return xr&&xr==rr.buckets.length&&(xr--,rr.buckets[xr].offset=0,rr.buckets[xr].roffset=0),rr.buckets.splice(0,xr),wr},write(e,t,I,B,tr){var rr=e.node.pipe,ir=t.subarray(I,I+B),lr=ir.byteLength;if(lr<=0)return 0;var _r=null;rr.buckets.length==0?(_r={buffer:new Uint8Array(PIPEFS.BUCKET_BUFFER_SIZE),offset:0,roffset:0},rr.buckets.push(_r)):_r=rr.buckets[rr.buckets.length-1],assert(_r.offset<=PIPEFS.BUCKET_BUFFER_SIZE);var dr=PIPEFS.BUCKET_BUFFER_SIZE-_r.offset;if(dr>=lr)return _r.buffer.set(ir,_r.offset),_r.offset+=lr,lr;dr>0&&(_r.buffer.set(ir.subarray(0,dr),_r.offset),_r.offset+=dr,ir=ir.subarray(dr,ir.byteLength));for(var fr=ir.byteLength/PIPEFS.BUCKET_BUFFER_SIZE|0,wr=ir.byteLength%PIPEFS.BUCKET_BUFFER_SIZE,xr=0;xr<fr;xr++){var vr={buffer:new Uint8Array(PIPEFS.BUCKET_BUFFER_SIZE),offset:PIPEFS.BUCKET_BUFFER_SIZE,roffset:0};rr.buckets.push(vr),vr.buffer.set(ir.subarray(0,PIPEFS.BUCKET_BUFFER_SIZE)),ir=ir.subarray(PIPEFS.BUCKET_BUFFER_SIZE,ir.byteLength)}if(wr>0){var vr={buffer:new Uint8Array(PIPEFS.BUCKET_BUFFER_SIZE),offset:ir.byteLength,roffset:0};rr.buckets.push(vr),vr.buffer.set(ir)}return lr},close(e){var t=e.node.pipe;t.refcnt--,t.refcnt===0&&(t.buckets=null)}},nextname(){return PIPEFS.nextname.current||(PIPEFS.nextname.current=0),"pipe["+PIPEFS.nextname.current+++"]"}};function ___syscall_pipe(e){try{if(e==0)throw new FS.ErrnoError(21);var t=PIPEFS.createPipe();return HEAP32[e>>2]=t.readable_fd,HEAP32[e+4>>2]=t.writable_fd,0}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_pipe.sig="ip";function ___syscall_poll(e,t,I){try{for(var B=0,tr=0;tr<t;tr++){var rr=e+8*tr,ir=HEAP32[rr>>2],lr=HEAP16[rr+4>>1],_r=32,dr=FS.getStream(ir);dr&&(_r=SYSCALLS.DEFAULT_POLLMASK,dr.stream_ops.poll&&(_r=dr.stream_ops.poll(dr,-1))),_r&=lr|8|16,_r&&B++,HEAP16[rr+6>>1]=_r}return B}catch(fr){if(typeof FS>"u"||fr.name!=="ErrnoError")throw fr;return-fr.errno}}___syscall_poll.sig="ipii";function ___syscall_readlinkat(e,t,I,B){try{if(t=SYSCALLS.getStr(t),t=SYSCALLS.calculateAt(e,t),B<=0)return-28;var tr=FS.readlink(t),rr=Math.min(B,lengthBytesUTF8(tr)),ir=HEAP8[I+rr];return stringToUTF8(tr,I,B+1),HEAP8[I+rr]=ir,rr}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return-lr.errno}}___syscall_readlinkat.sig="iippp";function ___syscall_recvfrom(e,t,I,B,tr,rr){try{var ir=getSocketFromFD(e),lr=ir.sock_ops.recvmsg(ir,I);if(!lr)return 0;if(tr)var _r=writeSockaddr(tr,ir.family,DNS.lookup_name(lr.addr),lr.port,rr);return HEAPU8.set(lr.buffer,t),lr.buffer.byteLength}catch(dr){if(typeof FS>"u"||dr.name!=="ErrnoError")throw dr;return-dr.errno}}___syscall_recvfrom.sig="iippipp";function ___syscall_renameat(e,t,I,B){try{return t=SYSCALLS.getStr(t),B=SYSCALLS.getStr(B),t=SYSCALLS.calculateAt(e,t),B=SYSCALLS.calculateAt(I,B),FS.rename(t,B),0}catch(tr){if(typeof FS>"u"||tr.name!=="ErrnoError")throw tr;return-tr.errno}}___syscall_renameat.sig="iipip";function ___syscall_rmdir(e){try{return e=SYSCALLS.getStr(e),FS.rmdir(e),0}catch(t){if(typeof FS>"u"||t.name!=="ErrnoError")throw t;return-t.errno}}___syscall_rmdir.sig="ip";function ___syscall_sendto(e,t,I,B,tr,rr){try{var ir=getSocketFromFD(e);if(!tr)return FS.write(ir.stream,HEAP8,t,I);var lr=getSocketAddress(tr,rr);return ir.sock_ops.sendmsg(ir,HEAP8,t,I,lr.addr,lr.port)}catch(_r){if(typeof FS>"u"||_r.name!=="ErrnoError")throw _r;return-_r.errno}}___syscall_sendto.sig="iippipp";function ___syscall_socket(e,t,I){try{var B=SOCKFS.createSocket(e,t,I);return B.stream.fd}catch(tr){if(typeof FS>"u"||tr.name!=="ErrnoError")throw tr;return-tr.errno}}___syscall_socket.sig="iiiiiii";function ___syscall_stat64(e,t){try{return e=SYSCALLS.getStr(e),SYSCALLS.doStat(FS.stat,e,t)}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_stat64.sig="ipp";function ___syscall_symlinkat(e,t,I){try{return e=SYSCALLS.getStr(e),I=SYSCALLS.getStr(I),I=SYSCALLS.calculateAt(t,I),FS.symlink(e,I),0}catch(B){if(typeof FS>"u"||B.name!=="ErrnoError")throw B;return-B.errno}}___syscall_symlinkat.sig="ipip";function ___syscall_truncate64(e,t){t=bigintToI53Checked(t);try{return isNaN(t)?61:(e=SYSCALLS.getStr(e),FS.truncate(e,t),0)}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return-I.errno}}___syscall_truncate64.sig="ipj";function ___syscall_unlinkat(e,t,I){try{return t=SYSCALLS.getStr(t),t=SYSCALLS.calculateAt(e,t),I===0?FS.unlink(t):I===512?FS.rmdir(t):abort("Invalid flags passed to unlinkat"),0}catch(B){if(typeof FS>"u"||B.name!=="ErrnoError")throw B;return-B.errno}}___syscall_unlinkat.sig="iipi";var ___table_base=new WebAssembly.Global({value:"i32",mutable:!1},1),__abort_js=()=>abort("");__abort_js.sig="v";var ENV={},stackAlloc=e=>__emscripten_stack_alloc(e),stringToUTF8OnStack=e=>{var t=lengthBytesUTF8(e)+1,I=stackAlloc(t);return stringToUTF8(e,I,t),I},dlSetError=e=>{var t=stackSave(),I=stringToUTF8OnStack(e);___dl_seterr(I,0),stackRestore(t)},dlopenInternal=(e,t)=>{var I=UTF8ToString(e+36),B=HEAP32[e+4>>2];I=PATH.normalize(I);var tr=!!(B&256),rr=tr?null:{},ir={global:tr,nodelete:!!(B&4096),loadAsync:t.loadAsync};try{return loadDynamicLibrary(I,ir,rr,e)}catch(lr){return dlSetError(`Could not load dynamic lib: ${I}
${lr}`),0}},__dlopen_js=e=>dlopenInternal(e,{loadAsync:!1});__dlopen_js.sig="pp";var __dlsym_js=(e,t,I)=>{t=UTF8ToString(t);var B,tr,rr=LDSO.loadedLibsByHandle[e];if(!rr.exports.hasOwnProperty(t)||rr.exports[t].stub)return dlSetError(`Tried to lookup unknown symbol "${t}" in dynamic lib: ${rr.name}`),0;if(tr=Object.keys(rr.exports).indexOf(t),B=rr.exports[t],typeof B=="function"){var ir=getFunctionAddress(B);ir?B=ir:(B=addFunction(B,B.sig),HEAPU32[I>>2]=tr)}return B};__dlsym_js.sig="pppp";var __emscripten_memcpy_js=(e,t,I)=>HEAPU8.copyWithin(e,t,t+I);__emscripten_memcpy_js.sig="vppp";var runtimeKeepaliveCounter=0,__emscripten_runtime_keepalive_clear=()=>{noExitRuntime=!1,runtimeKeepaliveCounter=0};__emscripten_runtime_keepalive_clear.sig="v";var __emscripten_system=e=>{if(ENVIRONMENT_IS_NODE){if(!e)return 1;var t=UTF8ToString(e);if(!t.length)return 0;var I=require("child_process"),B=I.spawnSync(t,[],{shell:!0,stdio:"inherit"}),tr=(ir,lr)=>ir<<8|lr;if(B.status===null){var rr=ir=>{switch(ir){case"SIGHUP":return 1;case"SIGQUIT":return 3;case"SIGFPE":return 8;case"SIGKILL":return 9;case"SIGALRM":return 14;case"SIGTERM":return 15;default:return 2}};return tr(0,rr(B.signal))}return tr(B.status,0)}return e?-52:0};__emscripten_system.sig="ip";var __emscripten_throw_longjmp=()=>{throw 1/0};__emscripten_throw_longjmp.sig="v";function __gmtime_js(e,t){e=bigintToI53Checked(e);var I=new Date(e*1e3);HEAP32[t>>2]=I.getUTCSeconds(),HEAP32[t+4>>2]=I.getUTCMinutes(),HEAP32[t+8>>2]=I.getUTCHours(),HEAP32[t+12>>2]=I.getUTCDate(),HEAP32[t+16>>2]=I.getUTCMonth(),HEAP32[t+20>>2]=I.getUTCFullYear()-1900,HEAP32[t+24>>2]=I.getUTCDay();var B=Date.UTC(I.getUTCFullYear(),0,1,0,0,0,0),tr=(I.getTime()-B)/(1e3*60*60*24)|0;HEAP32[t+28>>2]=tr}__gmtime_js.sig="vjp";var isLeapYear=e=>e%4===0&&(e%100!==0||e%400===0),MONTH_DAYS_LEAP_CUMULATIVE=[0,31,60,91,121,152,182,213,244,274,305,335],MONTH_DAYS_REGULAR_CUMULATIVE=[0,31,59,90,120,151,181,212,243,273,304,334],ydayFromDate=e=>{var t=isLeapYear(e.getFullYear()),I=t?MONTH_DAYS_LEAP_CUMULATIVE:MONTH_DAYS_REGULAR_CUMULATIVE,B=I[e.getMonth()]+e.getDate()-1;return B};function __localtime_js(e,t){e=bigintToI53Checked(e);var I=new Date(e*1e3);HEAP32[t>>2]=I.getSeconds(),HEAP32[t+4>>2]=I.getMinutes(),HEAP32[t+8>>2]=I.getHours(),HEAP32[t+12>>2]=I.getDate(),HEAP32[t+16>>2]=I.getMonth(),HEAP32[t+20>>2]=I.getFullYear()-1900,HEAP32[t+24>>2]=I.getDay();var B=ydayFromDate(I)|0;HEAP32[t+28>>2]=B,HEAP32[t+36>>2]=-(I.getTimezoneOffset()*60);var tr=new Date(I.getFullYear(),0,1),rr=new Date(I.getFullYear(),6,1).getTimezoneOffset(),ir=tr.getTimezoneOffset(),lr=(rr!=ir&&I.getTimezoneOffset()==Math.min(ir,rr))|0;HEAP32[t+32>>2]=lr}__localtime_js.sig="vjp";function __mmap_js(e,t,I,B,tr,rr,ir){tr=bigintToI53Checked(tr);try{if(isNaN(tr))return 61;var lr=SYSCALLS.getStreamFromFD(B),_r=FS.mmap(lr,e,tr,t,I),dr=_r.ptr;return HEAP32[rr>>2]=_r.allocated,HEAPU32[ir>>2]=dr,0}catch(fr){if(typeof FS>"u"||fr.name!=="ErrnoError")throw fr;return-fr.errno}}__mmap_js.sig="ipiiijpp";function __munmap_js(e,t,I,B,tr,rr){rr=bigintToI53Checked(rr);try{var ir=SYSCALLS.getStreamFromFD(tr);I&2&&SYSCALLS.doMsync(e,ir,t,B,rr)}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return-lr.errno}}__munmap_js.sig="ippiiij";var timers={},handleException=e=>{if(e instanceof ExitStatus||e=="unwind")return EXITSTATUS;quit_(1,e)},keepRuntimeAlive=()=>noExitRuntime||runtimeKeepaliveCounter>0,_proc_exit=e=>{var t;EXITSTATUS=e,keepRuntimeAlive()||((t=Module.onExit)==null||t.call(Module,e),ABORT=!0),quit_(e,new ExitStatus(e))};_proc_exit.sig="vi";var exitJS=(e,t)=>{EXITSTATUS=e,_proc_exit(e)},_exit=exitJS;_exit.sig="vi";var maybeExit=()=>{if(!keepRuntimeAlive())try{_exit(EXITSTATUS)}catch(e){handleException(e)}},callUserCallback=e=>{if(!ABORT)try{e(),maybeExit()}catch(t){handleException(t)}},_emscripten_get_now=()=>performance.now();_emscripten_get_now.sig="d";var __setitimer_js=(e,t)=>{if(timers[e]&&(clearTimeout(timers[e].id),delete timers[e]),!t)return 0;var I=setTimeout(()=>{delete timers[e],callUserCallback(()=>__emscripten_timeout(e,_emscripten_get_now()))},t);return timers[e]={id:I,timeout_ms:t},0};__setitimer_js.sig="iid";var __tzset_js=(e,t,I,B)=>{var tr=new Date().getFullYear(),rr=new Date(tr,0,1),ir=new Date(tr,6,1),lr=rr.getTimezoneOffset(),_r=ir.getTimezoneOffset(),dr=Math.max(lr,_r);HEAPU32[e>>2]=dr*60,HEAP32[t>>2]=+(lr!=_r);var fr=vr=>{var Mr=vr>=0?"-":"+",Ar=Math.abs(vr),Ir=String(Math.floor(Ar/60)).padStart(2,"0"),Cr=String(Ar%60).padStart(2,"0");return`UTC${Mr}${Ir}${Cr}`},wr=fr(lr),xr=fr(_r);_r<lr?(stringToUTF8(wr,I,17),stringToUTF8(xr,B,17)):(stringToUTF8(wr,B,17),stringToUTF8(xr,I,17))};__tzset_js.sig="vpppp";var _emscripten_date_now=()=>Date.now();_emscripten_date_now.sig="d";var checkWasiClock=e=>e>=0&&e<=3;function _clock_time_get(e,t,I){if(!checkWasiClock(e))return 28;var B;e===0?B=_emscripten_date_now():B=_emscripten_get_now();var tr=Math.round(B*1e3*1e3);return HEAP64[I>>3]=BigInt(tr),0}_clock_time_get.sig="iijp";var readEmAsmArgsArray=[],readEmAsmArgs=(e,t)=>{readEmAsmArgsArray.length=0;for(var I;I=HEAPU8[e++];){var B=I!=105;B&=I!=112,t+=B&&t%8?4:0,readEmAsmArgsArray.push(I==112?HEAPU32[t>>2]:I==106?HEAP64[t>>3]:I==105?HEAP32[t>>2]:HEAPF64[t>>3]),t+=B?8:4}return readEmAsmArgsArray},runEmAsmFunction=(e,t,I)=>{var B=readEmAsmArgs(t,I);return ASM_CONSTS[e](...B)},_emscripten_asm_const_int=(e,t,I)=>runEmAsmFunction(e,t,I);_emscripten_asm_const_int.sig="ippp";var _emscripten_force_exit=e=>{__emscripten_runtime_keepalive_clear(),_exit(e)};_emscripten_force_exit.sig="vi";var getHeapMax=()=>2147483648,growMemory=e=>{var t=wasmMemory.buffer,I=(e-t.byteLength+65535)/65536|0;try{return wasmMemory.grow(I),updateMemoryViews(),1}catch{}},_emscripten_resize_heap=e=>{var t=HEAPU8.length;e>>>=0;var I=getHeapMax();if(e>I)return!1;for(var B=1;B<=4;B*=2){var tr=t*(1+.2/B);tr=Math.min(tr,e+100663296);var rr=Math.min(I,alignMemory(Math.max(e,tr),65536)),ir=growMemory(rr);if(ir)return!0}return!1};_emscripten_resize_heap.sig="ip";var _emscripten_set_main_loop_timing=(e,t)=>{if(MainLoop.timingMode=e,MainLoop.timingValue=t,!MainLoop.func)return 1;if(MainLoop.running||(MainLoop.running=!0),e==0)MainLoop.scheduler=function(){var rr=Math.max(0,MainLoop.tickStartTime+t-_emscripten_get_now())|0;setTimeout(MainLoop.runner,rr)},MainLoop.method="timeout";else if(e==1)MainLoop.scheduler=function(){MainLoop.requestAnimationFrame(MainLoop.runner)},MainLoop.method="rAF";else if(e==2){if(typeof MainLoop.setImmediate>"u")if(typeof setImmediate>"u"){var I=[],B="setimmediate",tr=rr=>{(rr.data===B||rr.data.target===B)&&(rr.stopPropagation(),I.shift()())};addEventListener("message",tr,!0),MainLoop.setImmediate=rr=>{I.push(rr),ENVIRONMENT_IS_WORKER?(Module.setImmediates??(Module.setImmediates=[]),Module.setImmediates.push(rr),postMessage({target:B})):postMessage(B,"*")}}else MainLoop.setImmediate=setImmediate;MainLoop.scheduler=function(){MainLoop.setImmediate(MainLoop.runner)},MainLoop.method="immediate"}return 0};_emscripten_set_main_loop_timing.sig="iii";var MainLoop={running:!1,scheduler:null,method:"",currentlyRunningMainloop:0,func:null,arg:0,timingMode:0,timingValue:0,currentFrameNumber:0,queue:[],preMainLoop:[],postMainLoop:[],pause(){MainLoop.scheduler=null,MainLoop.currentlyRunningMainloop++},resume(){MainLoop.currentlyRunningMainloop++;var e=MainLoop.timingMode,t=MainLoop.timingValue,I=MainLoop.func;MainLoop.func=null,setMainLoop(I,0,!1,MainLoop.arg,!0),_emscripten_set_main_loop_timing(e,t),MainLoop.scheduler()},updateStatus(){if(Module.setStatus){var e=Module.statusMessage||"Please wait...",t=MainLoop.remainingBlockers??0,I=MainLoop.expectedBlockers??0;t?t<I?Module.setStatus("{message} ({expected - remaining}/{expected})"):Module.setStatus(e):Module.setStatus("")}},init(){Module.preMainLoop&&MainLoop.preMainLoop.push(Module.preMainLoop),Module.postMainLoop&&MainLoop.postMainLoop.push(Module.postMainLoop)},runIter(e){if(!ABORT){for(var t of MainLoop.preMainLoop)if(t()===!1)return;callUserCallback(e);for(var I of MainLoop.postMainLoop)I()}},nextRAF:0,fakeRequestAnimationFrame(e){var t=Date.now();if(MainLoop.nextRAF===0)MainLoop.nextRAF=t+1e3/60;else for(;t+2>=MainLoop.nextRAF;)MainLoop.nextRAF+=1e3/60;var I=Math.max(MainLoop.nextRAF-t,0);setTimeout(e,I)},requestAnimationFrame(e){if(typeof requestAnimationFrame=="function"){requestAnimationFrame(e);return}var t=MainLoop.fakeRequestAnimationFrame;t(e)}},setMainLoop=(e,t,I,B,tr)=>{MainLoop.func=e,MainLoop.arg=B;var rr=MainLoop.currentlyRunningMainloop;function ir(){return rr<MainLoop.currentlyRunningMainloop?(maybeExit(),!1):!0}if(MainLoop.running=!1,MainLoop.runner=function(){if(!ABORT){if(MainLoop.queue.length>0){var lr=MainLoop.queue.shift();if(lr.func(lr.arg),MainLoop.remainingBlockers){var _r=MainLoop.remainingBlockers,dr=_r%1==0?_r-1:Math.floor(_r);lr.counted?MainLoop.remainingBlockers=dr:(dr=dr+.5,MainLoop.remainingBlockers=(8*_r+dr)/9)}if(MainLoop.updateStatus(),!ir())return;setTimeout(MainLoop.runner,0);return}if(ir()){if(MainLoop.currentFrameNumber=MainLoop.currentFrameNumber+1|0,MainLoop.timingMode==1&&MainLoop.timingValue>1&&MainLoop.currentFrameNumber%MainLoop.timingValue!=0){MainLoop.scheduler();return}else MainLoop.timingMode==0&&(MainLoop.tickStartTime=_emscripten_get_now());MainLoop.runIter(e),ir()&&MainLoop.scheduler()}}},tr||(t&&t>0?_emscripten_set_main_loop_timing(0,1e3/t):_emscripten_set_main_loop_timing(1,1),MainLoop.scheduler()),I)throw"unwind"},_emscripten_set_main_loop=(e,t,I)=>{var B=getWasmTableEntry(e);setMainLoop(B,t,I)};_emscripten_set_main_loop.sig="vpii";var getExecutableName=()=>thisProgram||"./this.program",getEnvStrings=()=>{if(!getEnvStrings.strings){var e=(typeof navigator=="object"&&navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",t={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:e,_:getExecutableName()};for(var I in ENV)ENV[I]===void 0?delete t[I]:t[I]=ENV[I];var B=[];for(var I in t)B.push(`${I}=${t[I]}`);getEnvStrings.strings=B}return getEnvStrings.strings},stringToAscii=(e,t)=>{for(var I=0;I<e.length;++I)HEAP8[t++]=e.charCodeAt(I);HEAP8[t]=0},_environ_get=(e,t)=>{var I=0;return getEnvStrings().forEach((B,tr)=>{var rr=t+I;HEAPU32[e+tr*4>>2]=rr,stringToAscii(B,rr),I+=B.length+1}),0};_environ_get.sig="ipp";var _environ_sizes_get=(e,t)=>{var I=getEnvStrings();HEAPU32[e>>2]=I.length;var B=0;return I.forEach(tr=>B+=tr.length+1),HEAPU32[t>>2]=B,0};_environ_sizes_get.sig="ipp";function _fd_close(e){try{var t=SYSCALLS.getStreamFromFD(e);return FS.close(t),0}catch(I){if(typeof FS>"u"||I.name!=="ErrnoError")throw I;return I.errno}}_fd_close.sig="ii";function _fd_fdstat_get(e,t){try{var I=0,B=0,tr=0,rr=SYSCALLS.getStreamFromFD(e),ir=rr.tty?2:FS.isDir(rr.mode)?3:FS.isLink(rr.mode)?7:4;return HEAP8[t]=ir,HEAP16[t+2>>1]=tr,HEAP64[t+8>>3]=BigInt(I),HEAP64[t+16>>3]=BigInt(B),0}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return lr.errno}}_fd_fdstat_get.sig="iip";var doReadv=(e,t,I,B)=>{for(var tr=0,rr=0;rr<I;rr++){var ir=HEAPU32[t>>2],lr=HEAPU32[t+4>>2];t+=8;var _r=FS.read(e,HEAP8,ir,lr,B);if(_r<0)return-1;if(tr+=_r,_r<lr)break;typeof B<"u"&&(B+=_r)}return tr};function _fd_pread(e,t,I,B,tr){B=bigintToI53Checked(B);try{if(isNaN(B))return 61;var rr=SYSCALLS.getStreamFromFD(e),ir=doReadv(rr,t,I,B);return HEAPU32[tr>>2]=ir,0}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return lr.errno}}_fd_pread.sig="iippjp";var doWritev=(e,t,I,B)=>{for(var tr=0,rr=0;rr<I;rr++){var ir=HEAPU32[t>>2],lr=HEAPU32[t+4>>2];t+=8;var _r=FS.write(e,HEAP8,ir,lr,B);if(_r<0)return-1;if(tr+=_r,_r<lr)break;typeof B<"u"&&(B+=_r)}return tr};function _fd_pwrite(e,t,I,B,tr){B=bigintToI53Checked(B);try{if(isNaN(B))return 61;var rr=SYSCALLS.getStreamFromFD(e),ir=doWritev(rr,t,I,B);return HEAPU32[tr>>2]=ir,0}catch(lr){if(typeof FS>"u"||lr.name!=="ErrnoError")throw lr;return lr.errno}}_fd_pwrite.sig="iippjp";function _fd_read(e,t,I,B){try{var tr=SYSCALLS.getStreamFromFD(e),rr=doReadv(tr,t,I);return HEAPU32[B>>2]=rr,0}catch(ir){if(typeof FS>"u"||ir.name!=="ErrnoError")throw ir;return ir.errno}}_fd_read.sig="iippp";function _fd_seek(e,t,I,B){t=bigintToI53Checked(t);try{if(isNaN(t))return 61;var tr=SYSCALLS.getStreamFromFD(e);return FS.llseek(tr,t,I),HEAP64[B>>3]=BigInt(tr.position),tr.getdents&&t===0&&I===0&&(tr.getdents=null),0}catch(rr){if(typeof FS>"u"||rr.name!=="ErrnoError")throw rr;return rr.errno}}_fd_seek.sig="iijip";function _fd_sync(e){var I;try{var t=SYSCALLS.getStreamFromFD(e);return(I=t.stream_ops)!=null&&I.fsync?t.stream_ops.fsync(t):0}catch(B){if(typeof FS>"u"||B.name!=="ErrnoError")throw B;return B.errno}}_fd_sync.sig="ii";function _fd_write(e,t,I,B){try{var tr=SYSCALLS.getStreamFromFD(e),rr=doWritev(tr,t,I);return HEAPU32[B>>2]=rr,0}catch(ir){if(typeof FS>"u"||ir.name!=="ErrnoError")throw ir;return ir.errno}}_fd_write.sig="iippp";var _getaddrinfo=(e,t,I,B)=>{var tr=0,rr=0,ir=0,lr=0,_r=0,dr=0,fr;function wr(xr,vr,Mr,Ar,Ir,Cr){var gr,hr,yr,$r;return hr=xr===10?28:16,Ir=xr===10?inetNtop6(Ir):inetNtop4(Ir),gr=_malloc(hr),$r=writeSockaddr(gr,xr,Ir,Cr),assert(!$r),yr=_malloc(32),HEAP32[yr+4>>2]=xr,HEAP32[yr+8>>2]=vr,HEAP32[yr+12>>2]=Mr,HEAPU32[yr+24>>2]=Ar,HEAPU32[yr+20>>2]=gr,xr===10?HEAP32[yr+16>>2]=28:HEAP32[yr+16>>2]=16,HEAP32[yr+28>>2]=0,yr}if(I&&(ir=HEAP32[I>>2],lr=HEAP32[I+4>>2],_r=HEAP32[I+8>>2],dr=HEAP32[I+12>>2]),_r&&!dr&&(dr=_r===2?17:6),!_r&&dr&&(_r=dr===17?2:1),dr===0&&(dr=6),_r===0&&(_r=1),!e&&!t)return-2;if(ir&-1088||I!==0&&HEAP32[I>>2]&2&&!e)return-1;if(ir&32)return-2;if(_r!==0&&_r!==1&&_r!==2)return-7;if(lr!==0&&lr!==2&&lr!==10)return-6;if(t&&(t=UTF8ToString(t),rr=parseInt(t,10),isNaN(rr)))return ir&1024?-2:-8;if(!e)return lr===0&&(lr=2),ir&1||(lr===2?tr=_htonl(2130706433):tr=[0,0,0,_htonl(1)]),fr=wr(lr,_r,dr,null,tr,rr),HEAPU32[B>>2]=fr,0;if(e=UTF8ToString(e),tr=inetPton4(e),tr!==null)if(lr===0||lr===2)lr=2;else if(lr===10&&ir&8)tr=[0,0,_htonl(65535),tr],lr=10;else return-2;else if(tr=inetPton6(e),tr!==null)if(lr===0||lr===10)lr=10;else return-2;return tr!=null?(fr=wr(lr,_r,dr,e,tr,rr),HEAPU32[B>>2]=fr,0):ir&4?-2:(e=DNS.lookup_name(e),tr=inetPton4(e),lr===0?lr=2:lr===10&&(tr=[0,0,_htonl(65535),tr]),fr=wr(lr,_r,dr,null,tr,rr),HEAPU32[B>>2]=fr,0)};_getaddrinfo.sig="ipppp";var _getnameinfo=(e,t,I,B,tr,rr,ir)=>{var lr=readSockaddr(e,t);if(lr.errno)return-6;var _r=lr.port,dr=lr.addr,fr=!1;if(I&&B){var wr;if(ir&1||!(wr=DNS.lookup_addr(dr))){if(ir&8)return-2}else dr=wr;var xr=stringToUTF8(dr,I,B);xr+1>=B&&(fr=!0)}if(tr&&rr){_r=""+_r;var xr=stringToUTF8(_r,tr,rr);xr+1>=rr&&(fr=!0)}return fr?-12:0};_getnameinfo.sig="ipipipii";var stringToNewUTF8=e=>{var t=lengthBytesUTF8(e)+1,I=_malloc(t);return I&&stringToUTF8(e,I,t),I},getCFunc=e=>{var t=Module["_"+e];return t},writeArrayToMemory=(e,t)=>{HEAP8.set(e,t)},ccall=(e,t,I,B,tr)=>{var rr={string:Mr=>{var Ar=0;return Mr!=null&&Mr!==0&&(Ar=stringToUTF8OnStack(Mr)),Ar},array:Mr=>{var Ar=stackAlloc(Mr.length);return writeArrayToMemory(Mr,Ar),Ar}};function ir(Mr){return t==="string"?UTF8ToString(Mr):t==="boolean"?!!Mr:Mr}var lr=getCFunc(e),_r=[],dr=0;if(B)for(var fr=0;fr<B.length;fr++){var wr=rr[I[fr]];wr?(dr===0&&(dr=stackSave()),_r[fr]=wr(B[fr])):_r[fr]=B[fr]}var xr=lr(..._r);function vr(Mr){return dr!==0&&stackRestore(dr),ir(Mr)}return xr=vr(xr),xr},cwrap=(e,t,I,B)=>{var tr=!I||I.every(ir=>ir==="number"||ir==="boolean"),rr=t!=="string";return rr&&tr&&!B?getCFunc(e):(...ir)=>ccall(e,t,I,ir)},FS_createPath=FS.createPath,FS_unlink=e=>FS.unlink(e),FS_createLazyFile=FS.createLazyFile,FS_createDevice=FS.createDevice,setTempRet0=e=>__emscripten_tempret_set(e),_setTempRet0=setTempRet0;Module._setTempRet0=_setTempRet0;var getTempRet0=e=>__emscripten_tempret_get(),_getTempRet0=getTempRet0;Module._getTempRet0=_getTempRet0,registerWasmPlugin(),FS.createPreloadedFile=FS_createPreloadedFile,FS.staticInit(),Module.FS_createPath=FS.createPath,Module.FS_createDataFile=FS.createDataFile,Module.FS_createPreloadedFile=FS.createPreloadedFile,Module.FS_unlink=FS.unlink,Module.FS_createLazyFile=FS.createLazyFile,Module.FS_createDevice=FS.createDevice,MEMFS.doesNotExistError=new FS.ErrnoError(44),MEMFS.doesNotExistError.stack="<generic error, no stack>",ENVIRONMENT_IS_NODE&&NODEFS.staticInit(),Module.requestAnimationFrame=MainLoop.requestAnimationFrame,Module.pauseMainLoop=MainLoop.pause,Module.resumeMainLoop=MainLoop.resume,MainLoop.init();var wasmImports={__assert_fail:___assert_fail,__call_sighandler:___call_sighandler,__heap_base:___heap_base,__indirect_function_table:wasmTable,__memory_base:___memory_base,__stack_pointer:___stack_pointer,__syscall__newselect:___syscall__newselect,__syscall_bind:___syscall_bind,__syscall_chdir:___syscall_chdir,__syscall_chmod:___syscall_chmod,__syscall_connect:___syscall_connect,__syscall_dup:___syscall_dup,__syscall_dup3:___syscall_dup3,__syscall_faccessat:___syscall_faccessat,__syscall_fadvise64:___syscall_fadvise64,__syscall_fallocate:___syscall_fallocate,__syscall_fcntl64:___syscall_fcntl64,__syscall_fdatasync:___syscall_fdatasync,__syscall_fstat64:___syscall_fstat64,__syscall_ftruncate64:___syscall_ftruncate64,__syscall_getcwd:___syscall_getcwd,__syscall_getdents64:___syscall_getdents64,__syscall_getsockname:___syscall_getsockname,__syscall_getsockopt:___syscall_getsockopt,__syscall_ioctl:___syscall_ioctl,__syscall_lstat64:___syscall_lstat64,__syscall_mkdirat:___syscall_mkdirat,__syscall_newfstatat:___syscall_newfstatat,__syscall_openat:___syscall_openat,__syscall_pipe:___syscall_pipe,__syscall_poll:___syscall_poll,__syscall_readlinkat:___syscall_readlinkat,__syscall_recvfrom:___syscall_recvfrom,__syscall_renameat:___syscall_renameat,__syscall_rmdir:___syscall_rmdir,__syscall_sendto:___syscall_sendto,__syscall_socket:___syscall_socket,__syscall_stat64:___syscall_stat64,__syscall_symlinkat:___syscall_symlinkat,__syscall_truncate64:___syscall_truncate64,__syscall_unlinkat:___syscall_unlinkat,__table_base:___table_base,_abort_js:__abort_js,_dlopen_js:__dlopen_js,_dlsym_js:__dlsym_js,_emscripten_memcpy_js:__emscripten_memcpy_js,_emscripten_runtime_keepalive_clear:__emscripten_runtime_keepalive_clear,_emscripten_system:__emscripten_system,_emscripten_throw_longjmp:__emscripten_throw_longjmp,_gmtime_js:__gmtime_js,_localtime_js:__localtime_js,_mmap_js:__mmap_js,_munmap_js:__munmap_js,_setitimer_js:__setitimer_js,_tzset_js:__tzset_js,clock_time_get:_clock_time_get,emscripten_asm_const_int:_emscripten_asm_const_int,emscripten_date_now:_emscripten_date_now,emscripten_force_exit:_emscripten_force_exit,emscripten_get_now:_emscripten_get_now,emscripten_resize_heap:_emscripten_resize_heap,emscripten_set_main_loop:_emscripten_set_main_loop,environ_get:_environ_get,environ_sizes_get:_environ_sizes_get,exit:_exit,fd_close:_fd_close,fd_fdstat_get:_fd_fdstat_get,fd_pread:_fd_pread,fd_pwrite:_fd_pwrite,fd_read:_fd_read,fd_seek:_fd_seek,fd_sync:_fd_sync,fd_write:_fd_write,getTempRet0:_getTempRet0,getaddrinfo:_getaddrinfo,getnameinfo:_getnameinfo,invoke_di,invoke_i,invoke_id,invoke_ii,invoke_iii,invoke_iiii,invoke_iiiii,invoke_iiiiii,invoke_iiiiiii,invoke_iiiiiiii,invoke_iiiiiiiii,invoke_iiiiiiiiii,invoke_iiiiiiiiiiiiiiiii,invoke_iiiiiji,invoke_iiiij,invoke_iiiijii,invoke_iiij,invoke_iiji,invoke_ij,invoke_ijiiiii,invoke_ijiiiiii,invoke_ji,invoke_jii,invoke_jiiii,invoke_jiiiii,invoke_jiiiiiiii,invoke_v,invoke_vi,invoke_vid,invoke_vii,invoke_viii,invoke_viiii,invoke_viiiii,invoke_viiiiii,invoke_viiiiiii,invoke_viiiiiiii,invoke_viiiiiiiii,invoke_viiiiiiiiiiii,invoke_viiij,invoke_viij,invoke_viiji,invoke_viijii,invoke_viijiiii,invoke_vij,invoke_viji,invoke_vijiji,invoke_vj,invoke_vji,is_web_env,memory:wasmMemory,proc_exit:_proc_exit,setTempRet0:_setTempRet0},wasmExports;createWasm(),Module._ScanKeywordLookup=(e,t)=>(Module._ScanKeywordLookup=wasmExports.ScanKeywordLookup)(e,t),Module._pg_snprintf=(e,t,I,B)=>(Module._pg_snprintf=wasmExports.pg_snprintf)(e,t,I,B),Module._strlen=e=>(Module._strlen=wasmExports.strlen)(e),Module._memset=(e,t,I)=>(Module._memset=wasmExports.memset)(e,t,I),Module._strchr=(e,t)=>(Module._strchr=wasmExports.strchr)(e,t),Module._PQserverVersion=e=>(Module._PQserverVersion=wasmExports.PQserverVersion)(e),Module._strstr=(e,t)=>(Module._strstr=wasmExports.strstr)(e,t),Module._pg_fprintf=(e,t,I)=>(Module._pg_fprintf=wasmExports.pg_fprintf)(e,t,I),Module._strspn=(e,t)=>(Module._strspn=wasmExports.strspn)(e,t);var _malloc=Module._malloc=e=>(_malloc=Module._malloc=wasmExports.malloc)(e);Module._pg_strcasecmp=(e,t)=>(Module._pg_strcasecmp=wasmExports.pg_strcasecmp)(e,t),Module._strcmp=(e,t)=>(Module._strcmp=wasmExports.strcmp)(e,t),Module._free=e=>(Module._free=wasmExports.free)(e),Module._pg_tolower=e=>(Module._pg_tolower=wasmExports.pg_tolower)(e),Module._memchr=(e,t,I)=>(Module._memchr=wasmExports.memchr)(e,t,I),Module._getenv=e=>(Module._getenv=wasmExports.getenv)(e),Module._fileno=e=>(Module._fileno=wasmExports.fileno)(e),Module._isatty=e=>(Module._isatty=wasmExports.isatty)(e),Module._strdup=e=>(Module._strdup=wasmExports.strdup)(e),Module.___errno_location=()=>(Module.___errno_location=wasmExports.__errno_location)();var _fflush=Module._fflush=e=>(_fflush=Module._fflush=wasmExports.fflush)(e);Module._pg_vsnprintf=(e,t,I,B)=>(Module._pg_vsnprintf=wasmExports.pg_vsnprintf)(e,t,I,B),Module._pg_malloc_extended=(e,t)=>(Module._pg_malloc_extended=wasmExports.pg_malloc_extended)(e,t),Module._PageInit=(e,t,I)=>(Module._PageInit=wasmExports.PageInit)(e,t,I),Module._pg_checksum_page=(e,t)=>(Module._pg_checksum_page=wasmExports.pg_checksum_page)(e,t),Module._errstart=(e,t)=>(Module._errstart=wasmExports.errstart)(e,t),Module._errcode=e=>(Module._errcode=wasmExports.errcode)(e),Module._errmsg=(e,t)=>(Module._errmsg=wasmExports.errmsg)(e,t),Module._errfinish=(e,t,I)=>(Module._errfinish=wasmExports.errfinish)(e,t,I),Module._PageAddItemExtended=(e,t,I,B,tr)=>(Module._PageAddItemExtended=wasmExports.PageAddItemExtended)(e,t,I,B,tr),Module._errstart_cold=(e,t)=>(Module._errstart_cold=wasmExports.errstart_cold)(e,t),Module._puts=e=>(Module._puts=wasmExports.puts)(e),Module._errmsg_internal=(e,t)=>(Module._errmsg_internal=wasmExports.errmsg_internal)(e,t),Module._memmove=(e,t,I)=>(Module._memmove=wasmExports.memmove)(e,t,I),Module._memcpy=(e,t,I)=>(Module._memcpy=wasmExports.memcpy)(e,t,I),Module._palloc=e=>(Module._palloc=wasmExports.palloc)(e),Module._pfree=e=>(Module._pfree=wasmExports.pfree)(e),Module._PageGetFreeSpace=e=>(Module._PageGetFreeSpace=wasmExports.PageGetFreeSpace)(e),Module._PageGetExactFreeSpace=e=>(Module._PageGetExactFreeSpace=wasmExports.PageGetExactFreeSpace)(e),Module._PageGetHeapFreeSpace=e=>(Module._PageGetHeapFreeSpace=wasmExports.PageGetHeapFreeSpace)(e),Module._PageIndexMultiDelete=(e,t,I)=>(Module._PageIndexMultiDelete=wasmExports.PageIndexMultiDelete)(e,t,I),Module._PageIndexTupleOverwrite=(e,t,I,B)=>(Module._PageIndexTupleOverwrite=wasmExports.PageIndexTupleOverwrite)(e,t,I,B),Module._ItemPointerEquals=(e,t)=>(Module._ItemPointerEquals=wasmExports.ItemPointerEquals)(e,t),Module._ItemPointerCompare=(e,t)=>(Module._ItemPointerCompare=wasmExports.ItemPointerCompare)(e,t),Module._add_size=(e,t)=>(Module._add_size=wasmExports.add_size)(e,t),Module._ShmemInitStruct=(e,t,I)=>(Module._ShmemInitStruct=wasmExports.ShmemInitStruct)(e,t,I),Module._s_init_lock_sema=(e,t)=>(Module._s_init_lock_sema=wasmExports.s_init_lock_sema)(e,t),Module._LWLockAcquire=(e,t)=>(Module._LWLockAcquire=wasmExports.LWLockAcquire)(e,t),Module._LWLockRelease=e=>(Module._LWLockRelease=wasmExports.LWLockRelease)(e),Module._on_shmem_exit=(e,t)=>(Module._on_shmem_exit=wasmExports.on_shmem_exit)(e,t),Module._tas_sema=e=>(Module._tas_sema=wasmExports.tas_sema)(e),Module._s_lock=(e,t,I,B)=>(Module._s_lock=wasmExports.s_lock)(e,t,I,B),Module._s_unlock_sema=e=>(Module._s_unlock_sema=wasmExports.s_unlock_sema)(e),Module._StartTransactionCommand=()=>(Module._StartTransactionCommand=wasmExports.StartTransactionCommand)(),Module._CommitTransactionCommand=()=>(Module._CommitTransactionCommand=wasmExports.CommitTransactionCommand)(),Module._WaitLatch=(e,t,I,B)=>(Module._WaitLatch=wasmExports.WaitLatch)(e,t,I,B),Module._ResetLatch=e=>(Module._ResetLatch=wasmExports.ResetLatch)(e),Module._ProcessInterrupts=()=>(Module._ProcessInterrupts=wasmExports.ProcessInterrupts)(),Module._MemoryContextAlloc=(e,t)=>(Module._MemoryContextAlloc=wasmExports.MemoryContextAlloc)(e,t),Module._AllocateDir=e=>(Module._AllocateDir=wasmExports.AllocateDir)(e),Module._ReadDir=(e,t)=>(Module._ReadDir=wasmExports.ReadDir)(e,t),Module._strncmp=(e,t,I)=>(Module._strncmp=wasmExports.strncmp)(e,t,I),Module._unlink=e=>(Module._unlink=wasmExports.unlink)(e),Module._errcode_for_file_access=()=>(Module._errcode_for_file_access=wasmExports.errcode_for_file_access)(),Module._FreeDir=e=>(Module._FreeDir=wasmExports.FreeDir)(e),Module._pg_prng_uint32=e=>(Module._pg_prng_uint32=wasmExports.pg_prng_uint32)(e),Module._dsm_create=(e,t)=>(Module._dsm_create=wasmExports.dsm_create)(e,t),Module._dsm_attach=e=>(Module._dsm_attach=wasmExports.dsm_attach)(e),Module._dsm_detach=e=>(Module._dsm_detach=wasmExports.dsm_detach)(e),Module._dsm_segment_address=e=>(Module._dsm_segment_address=wasmExports.dsm_segment_address)(e),Module._dsm_segment_handle=e=>(Module._dsm_segment_handle=wasmExports.dsm_segment_handle)(e),Module._MemoryContextAllocZero=(e,t)=>(Module._MemoryContextAllocZero=wasmExports.MemoryContextAllocZero)(e,t),Module._read=(e,t,I)=>(Module._read=wasmExports.read)(e,t,I),Module._hash_create=(e,t,I,B)=>(Module._hash_create=wasmExports.hash_create)(e,t,I,B),Module._hash_destroy=e=>(Module._hash_destroy=wasmExports.hash_destroy)(e),Module._hash_seq_init=(e,t)=>(Module._hash_seq_init=wasmExports.hash_seq_init)(e,t),Module._hash_seq_search=e=>(Module._hash_seq_search=wasmExports.hash_seq_search)(e),Module._hash_search=(e,t,I,B)=>(Module._hash_search=wasmExports.hash_search)(e,t,I,B),Module._initStringInfo=e=>(Module._initStringInfo=wasmExports.initStringInfo)(e),Module._appendStringInfo=(e,t,I)=>(Module._appendStringInfo=wasmExports.appendStringInfo)(e,t,I),Module._GetCurrentTimestamp=()=>(Module._GetCurrentTimestamp=wasmExports.GetCurrentTimestamp)(),Module._pg_usleep=e=>(Module._pg_usleep=wasmExports.pg_usleep)(e),Module._errdetail=(e,t)=>(Module._errdetail=wasmExports.errdetail)(e,t),Module._TransactionIdDidCommit=e=>(Module._TransactionIdDidCommit=wasmExports.TransactionIdDidCommit)(e),Module._TransactionIdPrecedes=(e,t)=>(Module._TransactionIdPrecedes=wasmExports.TransactionIdPrecedes)(e,t),Module._XLogBeginInsert=()=>(Module._XLogBeginInsert=wasmExports.XLogBeginInsert)(),Module._XLogRegisterData=(e,t)=>(Module._XLogRegisterData=wasmExports.XLogRegisterData)(e,t),Module._XLogInsert=(e,t)=>(Module._XLogInsert=wasmExports.XLogInsert)(e,t),Module._ConditionVariableInit=e=>(Module._ConditionVariableInit=wasmExports.ConditionVariableInit)(e),Module._ConditionVariableCancelSleep=()=>(Module._ConditionVariableCancelSleep=wasmExports.ConditionVariableCancelSleep)(),Module._ConditionVariableSleep=(e,t)=>(Module._ConditionVariableSleep=wasmExports.ConditionVariableSleep)(e,t),Module.___wasm_setjmp=(e,t,I)=>(Module.___wasm_setjmp=wasmExports.__wasm_setjmp)(e,t,I),Module.___wasm_setjmp_test=(e,t)=>(Module.___wasm_setjmp_test=wasmExports.__wasm_setjmp_test)(e,t),Module._pg_re_throw=()=>(Module._pg_re_throw=wasmExports.pg_re_throw)(),Module._emscripten_longjmp=(e,t)=>(Module._emscripten_longjmp=wasmExports.emscripten_longjmp)(e,t),Module._procsignal_sigusr1_handler=e=>(Module._procsignal_sigusr1_handler=wasmExports.procsignal_sigusr1_handler)(e),Module._close=e=>(Module._close=wasmExports.close)(e),Module._ReleaseExternalFD=()=>(Module._ReleaseExternalFD=wasmExports.ReleaseExternalFD)(),Module._fcntl=(e,t,I)=>(Module._fcntl=wasmExports.fcntl)(e,t,I),Module._pqsignal=(e,t)=>(Module._pqsignal=wasmExports.pqsignal)(e,t),Module._write=(e,t,I)=>(Module._write=wasmExports.write)(e,t,I),Module._AddWaitEventToSet=(e,t,I,B,tr)=>(Module._AddWaitEventToSet=wasmExports.AddWaitEventToSet)(e,t,I,B,tr),Module._clock_gettime=(e,t)=>(Module._clock_gettime=wasmExports.clock_gettime)(e,t),Module._poll=(e,t,I)=>(Module._poll=wasmExports.poll)(e,t,I),Module._WaitLatchOrSocket=(e,t,I,B,tr)=>(Module._WaitLatchOrSocket=wasmExports.WaitLatchOrSocket)(e,t,I,B,tr),Module._GetNumRegisteredWaitEvents=e=>(Module._GetNumRegisteredWaitEvents=wasmExports.GetNumRegisteredWaitEvents)(e),Module._ShmemInitHash=(e,t,I,B,tr)=>(Module._ShmemInitHash=wasmExports.ShmemInitHash)(e,t,I,B,tr),Module._InitMaterializedSRF=(e,t)=>(Module._InitMaterializedSRF=wasmExports.InitMaterializedSRF)(e,t),Module._cstring_to_text=e=>(Module._cstring_to_text=wasmExports.cstring_to_text)(e),Module._Int64GetDatum=e=>(Module._Int64GetDatum=wasmExports.Int64GetDatum)(e),Module._tuplestore_putvalues=(e,t,I,B)=>(Module._tuplestore_putvalues=wasmExports.tuplestore_putvalues)(e,t,I,B),Module._shm_toc_allocate=(e,t)=>(Module._shm_toc_allocate=wasmExports.shm_toc_allocate)(e,t),Module._shm_toc_insert=(e,t,I)=>(Module._shm_toc_insert=wasmExports.shm_toc_insert)(e,t,I),Module._shm_toc_lookup=(e,t,I)=>(Module._shm_toc_lookup=wasmExports.shm_toc_lookup)(e,t,I),Module._superuser_arg=e=>(Module._superuser_arg=wasmExports.superuser_arg)(e),Module._superuser=()=>(Module._superuser=wasmExports.superuser)(),Module._GetUserId=()=>(Module._GetUserId=wasmExports.GetUserId)(),Module._has_privs_of_role=(e,t)=>(Module._has_privs_of_role=wasmExports.has_privs_of_role)(e,t),Module._errmsg_plural=(e,t,I,B)=>(Module._errmsg_plural=wasmExports.errmsg_plural)(e,t,I,B),Module._errhint=(e,t)=>(Module._errhint=wasmExports.errhint)(e,t),Module._fstat=(e,t)=>(Module._fstat=wasmExports.fstat)(e,t),Module._ftruncate=(e,t)=>(Module._ftruncate=wasmExports.ftruncate)(e,t),Module._RequestAddinShmemSpace=e=>(Module._RequestAddinShmemSpace=wasmExports.RequestAddinShmemSpace)(e),Module._hash_estimate_size=(e,t)=>(Module._hash_estimate_size=wasmExports.hash_estimate_size)(e,t),Module._pg_sprintf=(e,t,I)=>(Module._pg_sprintf=wasmExports.pg_sprintf)(e,t,I),Module._SetConfigOption=(e,t,I,B)=>(Module._SetConfigOption=wasmExports.SetConfigOption)(e,t,I,B),Module._pg_printf=(e,t)=>(Module._pg_printf=wasmExports.pg_printf)(e,t),Module._before_shmem_exit=(e,t)=>(Module._before_shmem_exit=wasmExports.before_shmem_exit)(e,t),Module._cancel_before_shmem_exit=(e,t)=>(Module._cancel_before_shmem_exit=wasmExports.cancel_before_shmem_exit)(e,t),Module._pg_qsort=(e,t,I,B)=>(Module._pg_qsort=wasmExports.pg_qsort)(e,t,I,B),Module._TransactionIdIsInProgress=e=>(Module._TransactionIdIsInProgress=wasmExports.TransactionIdIsInProgress)(e),Module._TransactionIdIsCurrentTransactionId=e=>(Module._TransactionIdIsCurrentTransactionId=wasmExports.TransactionIdIsCurrentTransactionId)(e),Module._RecoveryInProgress=()=>(Module._RecoveryInProgress=wasmExports.RecoveryInProgress)(),Module._GetOldestNonRemovableTransactionId=e=>(Module._GetOldestNonRemovableTransactionId=wasmExports.GetOldestNonRemovableTransactionId)(e),Module._GetCurrentCommandId=e=>(Module._GetCurrentCommandId=wasmExports.GetCurrentCommandId)(e),Module._BackendXidGetPid=e=>(Module._BackendXidGetPid=wasmExports.BackendXidGetPid)(e),Module._lappend_int=(e,t)=>(Module._lappend_int=wasmExports.lappend_int)(e,t),Module._index_close=(e,t)=>(Module._index_close=wasmExports.index_close)(e,t),Module._table_close=(e,t)=>(Module._table_close=wasmExports.table_close)(e,t),Module._CommandCounterIncrement=()=>(Module._CommandCounterIncrement=wasmExports.CommandCounterIncrement)(),Module._GetActiveSnapshot=()=>(Module._GetActiveSnapshot=wasmExports.GetActiveSnapshot)(),Module._ScanKeyInit=(e,t,I,B,tr)=>(Module._ScanKeyInit=wasmExports.ScanKeyInit)(e,t,I,B,tr),Module._table_open=(e,t)=>(Module._table_open=wasmExports.table_open)(e,t),Module._systable_beginscan=(e,t,I,B,tr,rr)=>(Module._systable_beginscan=wasmExports.systable_beginscan)(e,t,I,B,tr,rr),Module._systable_getnext=e=>(Module._systable_getnext=wasmExports.systable_getnext)(e),Module._systable_endscan=e=>(Module._systable_endscan=wasmExports.systable_endscan)(e),Module._index_open=(e,t)=>(Module._index_open=wasmExports.index_open)(e,t),Module._systable_beginscan_ordered=(e,t,I,B,tr)=>(Module._systable_beginscan_ordered=wasmExports.systable_beginscan_ordered)(e,t,I,B,tr),Module._systable_getnext_ordered=(e,t)=>(Module._systable_getnext_ordered=wasmExports.systable_getnext_ordered)(e,t),Module._systable_endscan_ordered=e=>(Module._systable_endscan_ordered=wasmExports.systable_endscan_ordered)(e),Module._heap_form_tuple=(e,t,I)=>(Module._heap_form_tuple=wasmExports.heap_form_tuple)(e,t,I),Module._heap_freetuple=e=>(Module._heap_freetuple=wasmExports.heap_freetuple)(e),Module._AllocSetContextCreateInternal=(e,t,I,B,tr)=>(Module._AllocSetContextCreateInternal=wasmExports.AllocSetContextCreateInternal)(e,t,I,B,tr),Module._list_free_deep=e=>(Module._list_free_deep=wasmExports.list_free_deep)(e),Module._lappend=(e,t)=>(Module._lappend=wasmExports.lappend)(e,t),Module._LockBuffer=(e,t)=>(Module._LockBuffer=wasmExports.LockBuffer)(e,t),Module._GetFreeIndexPage=e=>(Module._GetFreeIndexPage=wasmExports.GetFreeIndexPage)(e),Module._RecordFreeIndexPage=(e,t)=>(Module._RecordFreeIndexPage=wasmExports.RecordFreeIndexPage)(e,t),Module._IndexFreeSpaceMapVacuum=e=>(Module._IndexFreeSpaceMapVacuum=wasmExports.IndexFreeSpaceMapVacuum)(e),Module._UnlockReleaseBuffer=e=>(Module._UnlockReleaseBuffer=wasmExports.UnlockReleaseBuffer)(e),Module._smgropen=(e,t)=>(Module._smgropen=wasmExports.smgropen)(e,t),Module._smgrsetowner=(e,t)=>(Module._smgrsetowner=wasmExports.smgrsetowner)(e,t),Module._RelationGetNumberOfBlocksInFork=(e,t)=>(Module._RelationGetNumberOfBlocksInFork=wasmExports.RelationGetNumberOfBlocksInFork)(e,t),Module._ReleaseBuffer=e=>(Module._ReleaseBuffer=wasmExports.ReleaseBuffer)(e),Module._GetRecordedFreeSpace=(e,t)=>(Module._GetRecordedFreeSpace=wasmExports.GetRecordedFreeSpace)(e,t),Module._smgrexists=(e,t)=>(Module._smgrexists=wasmExports.smgrexists)(e,t),Module._ReadBufferExtended=(e,t,I,B,tr)=>(Module._ReadBufferExtended=wasmExports.ReadBufferExtended)(e,t,I,B,tr),Module._MarkBufferDirty=e=>(Module._MarkBufferDirty=wasmExports.MarkBufferDirty)(e),Module._log_newpage_buffer=(e,t)=>(Module._log_newpage_buffer=wasmExports.log_newpage_buffer)(e,t),Module._copy_file=(e,t)=>(Module._copy_file=wasmExports.copy_file)(e,t),Module._fd_fsync_fname=(e,t)=>(Module._fd_fsync_fname=wasmExports.fd_fsync_fname)(e,t),Module._OpenTransientFile=(e,t)=>(Module._OpenTransientFile=wasmExports.OpenTransientFile)(e,t),Module._CloseTransientFile=e=>(Module._CloseTransientFile=wasmExports.CloseTransientFile)(e),Module._hash_bytes=(e,t)=>(Module._hash_bytes=wasmExports.hash_bytes)(e,t),Module._pstrdup=e=>(Module._pstrdup=wasmExports.pstrdup)(e),Module._repalloc=(e,t)=>(Module._repalloc=wasmExports.repalloc)(e,t),Module._wasm_OpenPipeStream=(e,t)=>(Module._wasm_OpenPipeStream=wasmExports.wasm_OpenPipeStream)(e,t),Module._access=(e,t)=>(Module._access=wasmExports.access)(e,t),Module._fopen=(e,t)=>(Module._fopen=wasmExports.fopen)(e,t),Module._fiprintf=(e,t,I)=>(Module._fiprintf=wasmExports.fiprintf)(e,t,I),Module._fclose=e=>(Module._fclose=wasmExports.fclose)(e),Module._fsync_fname_ext=(e,t,I,B)=>(Module._fsync_fname_ext=wasmExports.fsync_fname_ext)(e,t,I,B),Module._fd_durable_rename=(e,t,I)=>(Module._fd_durable_rename=wasmExports.fd_durable_rename)(e,t,I),Module._rename=(e,t)=>(Module._rename=wasmExports.rename)(e,t),Module._strlcpy=(e,t,I)=>(Module._strlcpy=wasmExports.strlcpy)(e,t,I),Module._dup=e=>(Module._dup=wasmExports.dup)(e),Module._open=(e,t,I)=>(Module._open=wasmExports.open)(e,t,I),Module._AcquireExternalFD=()=>(Module._AcquireExternalFD=wasmExports.AcquireExternalFD)(),Module._realloc=(e,t)=>(Module._realloc=wasmExports.realloc)(e,t),Module._stat=(e,t)=>(Module._stat=wasmExports.stat)(e,t),Module._pwrite=(e,t,I,B)=>(Module._pwrite=wasmExports.pwrite)(e,t,I,B),Module._lseek=(e,t,I)=>(Module._lseek=wasmExports.lseek)(e,t,I),Module._AllocateFile=(e,t)=>(Module._AllocateFile=wasmExports.AllocateFile)(e,t),Module._GetCurrentSubTransactionId=()=>(Module._GetCurrentSubTransactionId=wasmExports.GetCurrentSubTransactionId)(),Module._FreeFile=e=>(Module._FreeFile=wasmExports.FreeFile)(e),Module._pclose=e=>(Module._pclose=wasmExports.pclose)(e),Module._ClosePipeStream=e=>(Module._ClosePipeStream=wasmExports.ClosePipeStream)(e),Module._pg_prng_uint64_range=(e,t,I)=>(Module._pg_prng_uint64_range=wasmExports.pg_prng_uint64_range)(e,t,I),Module._AtEOSubXact_Files=(e,t,I)=>(Module._AtEOSubXact_Files=wasmExports.AtEOSubXact_Files)(e,t,I),Module._pre_format_elog_string=(e,t)=>(Module._pre_format_elog_string=wasmExports.pre_format_elog_string)(e,t),Module._format_elog_string=(e,t)=>(Module._format_elog_string=wasmExports.format_elog_string)(e,t),Module._list_free=e=>(Module._list_free=wasmExports.list_free)(e),Module._guc_malloc=(e,t)=>(Module._guc_malloc=wasmExports.guc_malloc)(e,t),Module._MemoryContextDelete=e=>(Module._MemoryContextDelete=wasmExports.MemoryContextDelete)(e),Module._strtoul=(e,t,I)=>(Module._strtoul=wasmExports.strtoul)(e,t,I),Module._hash_get_num_entries=e=>(Module._hash_get_num_entries=wasmExports.hash_get_num_entries)(e),Module._LWLockInitialize=(e,t)=>(Module._LWLockInitialize=wasmExports.LWLockInitialize)(e,t),Module._PrefetchBuffer=(e,t,I,B)=>(Module._PrefetchBuffer=wasmExports.PrefetchBuffer)(e,t,I,B),Module._LockBufHdr=e=>(Module._LockBufHdr=wasmExports.LockBufHdr)(e),Module._ReadBuffer=(e,t)=>(Module._ReadBuffer=wasmExports.ReadBuffer)(e,t),Module._pgstat_assoc_relation=e=>(Module._pgstat_assoc_relation=wasmExports.pgstat_assoc_relation)(e),Module._ExtendBufferedRel=(e,t,I,B)=>(Module._ExtendBufferedRel=wasmExports.ExtendBufferedRel)(e,t,I,B),Module._LockBufferForCleanup=e=>(Module._LockBufferForCleanup=wasmExports.LockBufferForCleanup)(e),Module._smgrread=(e,t,I,B)=>(Module._smgrread=wasmExports.smgrread)(e,t,I,B),Module._LockRelationForExtension=(e,t)=>(Module._LockRelationForExtension=wasmExports.LockRelationForExtension)(e,t),Module._UnlockRelationForExtension=(e,t)=>(Module._UnlockRelationForExtension=wasmExports.UnlockRelationForExtension)(e,t),Module._BufferGetBlockNumber=e=>(Module._BufferGetBlockNumber=wasmExports.BufferGetBlockNumber)(e),Module._bsearch=(e,t,I,B,tr)=>(Module._bsearch=wasmExports.bsearch)(e,t,I,B,tr),Module._set_errcontext_domain=e=>(Module._set_errcontext_domain=wasmExports.set_errcontext_domain)(e),Module._errcontext_msg=(e,t)=>(Module._errcontext_msg=wasmExports.errcontext_msg)(e,t),Module._GetAccessStrategy=e=>(Module._GetAccessStrategy=wasmExports.GetAccessStrategy)(e),Module._FreeAccessStrategy=e=>(Module._FreeAccessStrategy=wasmExports.FreeAccessStrategy)(e),Module._ConditionalLockBuffer=e=>(Module._ConditionalLockBuffer=wasmExports.ConditionalLockBuffer)(e),Module._TestForOldSnapshot_impl=(e,t)=>(Module._TestForOldSnapshot_impl=wasmExports.TestForOldSnapshot_impl)(e,t);var _calloc=Module._calloc=(e,t)=>(_calloc=Module._calloc=wasmExports.calloc)(e,t);Module._have_free_buffer=()=>(Module._have_free_buffer=wasmExports.have_free_buffer)(),Module._palloc0=e=>(Module._palloc0=wasmExports.palloc0)(e),Module._resetStringInfo=e=>(Module._resetStringInfo=wasmExports.resetStringInfo)(e),Module._appendStringInfoChar=(e,t)=>(Module._appendStringInfoChar=wasmExports.appendStringInfoChar)(e,t),Module._appendBinaryStringInfo=(e,t,I)=>(Module._appendBinaryStringInfo=wasmExports.appendBinaryStringInfo)(e,t,I),Module._errdetail_internal=(e,t)=>(Module._errdetail_internal=wasmExports.errdetail_internal)(e,t),Module._strcpy=(e,t)=>(Module._strcpy=wasmExports.strcpy)(e,t),Module._LWLockRegisterTranche=(e,t)=>(Module._LWLockRegisterTranche=wasmExports.LWLockRegisterTranche)(e,t),Module._GetNamedLWLockTranche=e=>(Module._GetNamedLWLockTranche=wasmExports.GetNamedLWLockTranche)(e),Module._LWLockNewTrancheId=()=>(Module._LWLockNewTrancheId=wasmExports.LWLockNewTrancheId)(),Module._RequestNamedLWLockTranche=(e,t)=>(Module._RequestNamedLWLockTranche=wasmExports.RequestNamedLWLockTranche)(e,t),Module._pg_prng_double=e=>(Module._pg_prng_double=wasmExports.pg_prng_double)(e),Module._getpid=()=>(Module._getpid=wasmExports.getpid)(),Module._GetTransactionSnapshot=()=>(Module._GetTransactionSnapshot=wasmExports.GetTransactionSnapshot)(),Module._ConditionVariableSignal=e=>(Module._ConditionVariableSignal=wasmExports.ConditionVariableSignal)(e),Module._LockPage=(e,t,I)=>(Module._LockPage=wasmExports.LockPage)(e,t,I),Module._UnlockPage=(e,t,I)=>(Module._UnlockPage=wasmExports.UnlockPage)(e,t,I),Module._pgstat_progress_update_param=(e,t)=>(Module._pgstat_progress_update_param=wasmExports.pgstat_progress_update_param)(e,t),Module._list_make1_impl=(e,t)=>(Module._list_make1_impl=wasmExports.list_make1_impl)(e,t),Module._psprintf=(e,t)=>(Module._psprintf=wasmExports.psprintf)(e,t),Module._smgrtruncate=(e,t,I,B)=>(Module._smgrtruncate=wasmExports.smgrtruncate)(e,t,I,B),Module._log=e=>(Module._log=wasmExports.log)(e),Module._pairingheap_allocate=(e,t)=>(Module._pairingheap_allocate=wasmExports.pairingheap_allocate)(e,t),Module._pairingheap_add=(e,t)=>(Module._pairingheap_add=wasmExports.pairingheap_add)(e,t),Module._pairingheap_first=e=>(Module._pairingheap_first=wasmExports.pairingheap_first)(e),Module._pairingheap_remove_first=e=>(Module._pairingheap_remove_first=wasmExports.pairingheap_remove_first)(e),Module._bloom_create=(e,t,I)=>(Module._bloom_create=wasmExports.bloom_create)(e,t,I),Module._bloom_free=e=>(Module._bloom_free=wasmExports.bloom_free)(e),Module._bloom_add_element=(e,t,I)=>(Module._bloom_add_element=wasmExports.bloom_add_element)(e,t,I),Module._hash_bytes_extended=(e,t,I)=>(Module._hash_bytes_extended=wasmExports.hash_bytes_extended)(e,t,I),Module._bloom_lacks_element=(e,t,I)=>(Module._bloom_lacks_element=wasmExports.bloom_lacks_element)(e,t,I),Module._bloom_prop_bits_set=e=>(Module._bloom_prop_bits_set=wasmExports.bloom_prop_bits_set)(e),Module._pg_popcount=(e,t)=>(Module._pg_popcount=wasmExports.pg_popcount)(e,t),Module._memcmp=(e,t,I)=>(Module._memcmp=wasmExports.memcmp)(e,t,I),Module._bms_make_singleton=e=>(Module._bms_make_singleton=wasmExports.bms_make_singleton)(e),Module._bms_add_members=(e,t)=>(Module._bms_add_members=wasmExports.bms_add_members)(e,t),Module._bms_add_member=(e,t)=>(Module._bms_add_member=wasmExports.bms_add_member)(e,t),Module._bms_del_member=(e,t)=>(Module._bms_del_member=wasmExports.bms_del_member)(e,t),Module._check_stack_depth=()=>(Module._check_stack_depth=wasmExports.check_stack_depth)(),Module._parser_errposition=(e,t)=>(Module._parser_errposition=wasmExports.parser_errposition)(e,t),Module._makeVar=(e,t,I,B,tr,rr)=>(Module._makeVar=wasmExports.makeVar)(e,t,I,B,tr,rr),Module._bms_union=(e,t)=>(Module._bms_union=wasmExports.bms_union)(e,t),Module._varstr_levenshtein_less_equal=(e,t,I,B,tr,rr,ir,lr,_r)=>(Module._varstr_levenshtein_less_equal=wasmExports.varstr_levenshtein_less_equal)(e,t,I,B,tr,rr,ir,lr,_r),Module._SearchSysCacheExists=(e,t,I,B,tr)=>(Module._SearchSysCacheExists=wasmExports.SearchSysCacheExists)(e,t,I,B,tr),Module._MemoryContextAllocZeroAligned=(e,t)=>(Module._MemoryContextAllocZeroAligned=wasmExports.MemoryContextAllocZeroAligned)(e,t),Module._makeString=e=>(Module._makeString=wasmExports.makeString)(e),Module._addRTEPermissionInfo=(e,t)=>(Module._addRTEPermissionInfo=wasmExports.addRTEPermissionInfo)(e,t),Module._copyObjectImpl=e=>(Module._copyObjectImpl=wasmExports.copyObjectImpl)(e),Module._exprType=e=>(Module._exprType=wasmExports.exprType)(e),Module._lappend_oid=(e,t)=>(Module._lappend_oid=wasmExports.lappend_oid)(e,t),Module._exprTypmod=e=>(Module._exprTypmod=wasmExports.exprTypmod)(e),Module._exprLocation=e=>(Module._exprLocation=wasmExports.exprLocation)(e),Module._CreateTemplateTupleDesc=e=>(Module._CreateTemplateTupleDesc=wasmExports.CreateTemplateTupleDesc)(e),Module._TupleDescInitEntry=(e,t,I,B,tr,rr)=>(Module._TupleDescInitEntry=wasmExports.TupleDescInitEntry)(e,t,I,B,tr,rr),Module._TupleDescInitEntryCollation=(e,t,I)=>(Module._TupleDescInitEntryCollation=wasmExports.TupleDescInitEntryCollation)(e,t,I),Module._typenameTypeIdAndMod=(e,t,I,B)=>(Module._typenameTypeIdAndMod=wasmExports.typenameTypeIdAndMod)(e,t,I,B),Module._format_type_be=e=>(Module._format_type_be=wasmExports.format_type_be)(e),Module._list_concat=(e,t)=>(Module._list_concat=wasmExports.list_concat)(e,t),Module._list_copy=e=>(Module._list_copy=wasmExports.list_copy)(e),Module._relation_open=(e,t)=>(Module._relation_open=wasmExports.relation_open)(e,t),Module._relation_close=(e,t)=>(Module._relation_close=wasmExports.relation_close)(e,t),Module._makeTargetEntry=(e,t,I,B)=>(Module._makeTargetEntry=wasmExports.makeTargetEntry)(e,t,I,B),Module._get_attname=(e,t,I)=>(Module._get_attname=wasmExports.get_attname)(e,t,I),Module._SearchSysCache2=(e,t,I)=>(Module._SearchSysCache2=wasmExports.SearchSysCache2)(e,t,I),Module._ReleaseSysCache=e=>(Module._ReleaseSysCache=wasmExports.ReleaseSysCache)(e),Module._RangeVarGetRelidExtended=(e,t,I,B,tr)=>(Module._RangeVarGetRelidExtended=wasmExports.RangeVarGetRelidExtended)(e,t,I,B,tr),Module._pg_mbstrlen_with_len=(e,t)=>(Module._pg_mbstrlen_with_len=wasmExports.pg_mbstrlen_with_len)(e,t),Module._errposition=e=>(Module._errposition=wasmExports.errposition)(e),Module._numeric_in=e=>(Module._numeric_in=wasmExports.numeric_in)(e),Module._DirectFunctionCall3Coll=(e,t,I,B,tr)=>(Module._DirectFunctionCall3Coll=wasmExports.DirectFunctionCall3Coll)(e,t,I,B,tr),Module._bit_in=e=>(Module._bit_in=wasmExports.bit_in)(e),Module._NameListToString=e=>(Module._NameListToString=wasmExports.NameListToString)(e),Module._appendStringInfoString=(e,t)=>(Module._appendStringInfoString=wasmExports.appendStringInfoString)(e,t),Module._lookup_type_cache=(e,t)=>(Module._lookup_type_cache=wasmExports.lookup_type_cache)(e,t),Module._CacheRegisterSyscacheCallback=(e,t,I)=>(Module._CacheRegisterSyscacheCallback=wasmExports.CacheRegisterSyscacheCallback)(e,t,I),Module._SearchSysCache1=(e,t)=>(Module._SearchSysCache1=wasmExports.SearchSysCache1)(e,t),Module._list_make2_impl=(e,t,I)=>(Module._list_make2_impl=wasmExports.list_make2_impl)(e,t,I),Module._get_base_element_type=e=>(Module._get_base_element_type=wasmExports.get_base_element_type)(e),Module._downcase_truncate_identifier=(e,t,I)=>(Module._downcase_truncate_identifier=wasmExports.downcase_truncate_identifier)(e,t,I),Module._pg_database_encoding_max_length=()=>(Module._pg_database_encoding_max_length=wasmExports.pg_database_encoding_max_length)(),Module._truncate_identifier=(e,t,I)=>(Module._truncate_identifier=wasmExports.truncate_identifier)(e,t,I),Module._scanner_isspace=e=>(Module._scanner_isspace=wasmExports.scanner_isspace)(e),Module._get_typcollation=e=>(Module._get_typcollation=wasmExports.get_typcollation)(e),Module._list_delete_cell=(e,t)=>(Module._list_delete_cell=wasmExports.list_delete_cell)(e,t),Module._makeTypeNameFromNameList=e=>(Module._makeTypeNameFromNameList=wasmExports.makeTypeNameFromNameList)(e),Module._SysCacheGetAttrNotNull=(e,t,I)=>(Module._SysCacheGetAttrNotNull=wasmExports.SysCacheGetAttrNotNull)(e,t,I),Module._text_to_cstring=e=>(Module._text_to_cstring=wasmExports.text_to_cstring)(e),Module._stringToNode=e=>(Module._stringToNode=wasmExports.stringToNode)(e),Module._bms_is_member=(e,t)=>(Module._bms_is_member=wasmExports.bms_is_member)(e,t),Module._bms_free=e=>(Module._bms_free=wasmExports.bms_free)(e),Module._core_yylex=(e,t,I)=>(Module._core_yylex=wasmExports.core_yylex)(e,t,I),Module._getc=e=>(Module._getc=wasmExports.getc)(e),Module._ferror=e=>(Module._ferror=wasmExports.ferror)(e),Module._fread=(e,t,I,B)=>(Module._fread=wasmExports.fread)(e,t,I,B),Module._clearerr=e=>(Module._clearerr=wasmExports.clearerr)(e),Module._scanner_init=(e,t,I,B)=>(Module._scanner_init=wasmExports.scanner_init)(e,t,I,B),Module._scanner_finish=e=>(Module._scanner_finish=wasmExports.scanner_finish)(e),Module._get_namespace_name=e=>(Module._get_namespace_name=wasmExports.get_namespace_name)(e),Module._lookup_rowtype_tupdesc=(e,t)=>(Module._lookup_rowtype_tupdesc=wasmExports.lookup_rowtype_tupdesc)(e,t),Module._DecrTupleDescRefCount=e=>(Module._DecrTupleDescRefCount=wasmExports.DecrTupleDescRefCount)(e),Module._relation_openrv=(e,t)=>(Module._relation_openrv=wasmExports.relation_openrv)(e,t),Module._errdetail_relkind_not_supported=e=>(Module._errdetail_relkind_not_supported=wasmExports.errdetail_relkind_not_supported)(e),Module._object_aclcheck=(e,t,I,B)=>(Module._object_aclcheck=wasmExports.object_aclcheck)(e,t,I,B),Module._aclcheck_error=(e,t,I)=>(Module._aclcheck_error=wasmExports.aclcheck_error)(e,t,I),Module._pg_class_aclcheck=(e,t,I)=>(Module._pg_class_aclcheck=wasmExports.pg_class_aclcheck)(e,t,I),Module._get_relkind_objtype=e=>(Module._get_relkind_objtype=wasmExports.get_relkind_objtype)(e),Module._list_make3_impl=(e,t,I,B)=>(Module._list_make3_impl=wasmExports.list_make3_impl)(e,t,I,B),Module._quote_qualified_identifier=(e,t)=>(Module._quote_qualified_identifier=wasmExports.quote_qualified_identifier)(e,t),Module._table_openrv=(e,t)=>(Module._table_openrv=wasmExports.table_openrv)(e,t),Module._equal=(e,t)=>(Module._equal=wasmExports.equal)(e,t),Module._RelationGetIndexList=e=>(Module._RelationGetIndexList=wasmExports.RelationGetIndexList)(e),Module._pg_detoast_datum=e=>(Module._pg_detoast_datum=wasmExports.pg_detoast_datum)(e),Module._SysCacheGetAttr=(e,t,I,B)=>(Module._SysCacheGetAttr=wasmExports.SysCacheGetAttr)(e,t,I,B),Module._deconstruct_array_builtin=(e,t,I,B,tr)=>(Module._deconstruct_array_builtin=wasmExports.deconstruct_array_builtin)(e,t,I,B,tr),Module._untransformRelOptions=e=>(Module._untransformRelOptions=wasmExports.untransformRelOptions)(e),Module._transformExpr=(e,t,I)=>(Module._transformExpr=wasmExports.transformExpr)(e,t,I),Module._get_rel_namespace=e=>(Module._get_rel_namespace=wasmExports.get_rel_namespace)(e),Module._get_rel_name=e=>(Module._get_rel_name=wasmExports.get_rel_name)(e),Module._makeRangeVar=(e,t,I)=>(Module._makeRangeVar=wasmExports.makeRangeVar)(e,t,I),Module._makeDefElem=(e,t,I)=>(Module._makeDefElem=wasmExports.makeDefElem)(e,t,I),Module._makeRangeVarFromNameList=e=>(Module._makeRangeVarFromNameList=wasmExports.makeRangeVarFromNameList)(e),Module._coerce_to_target_type=(e,t,I,B,tr,rr,ir,lr)=>(Module._coerce_to_target_type=wasmExports.coerce_to_target_type)(e,t,I,B,tr,rr,ir,lr),Module._LookupTypeName=(e,t,I,B)=>(Module._LookupTypeName=wasmExports.LookupTypeName)(e,t,I,B),Module._GetSysCacheOid=(e,t,I,B,tr,rr)=>(Module._GetSysCacheOid=wasmExports.GetSysCacheOid)(e,t,I,B,tr,rr),Module._construct_array_builtin=(e,t,I)=>(Module._construct_array_builtin=wasmExports.construct_array_builtin)(e,t,I),Module._get_collation_oid=(e,t)=>(Module._get_collation_oid=wasmExports.get_collation_oid)(e,t),Module._typeStringToTypeName=(e,t)=>(Module._typeStringToTypeName=wasmExports.typeStringToTypeName)(e,t),Module._raw_parser=(e,t)=>(Module._raw_parser=wasmExports.raw_parser)(e,t),Module._errsave_start=(e,t)=>(Module._errsave_start=wasmExports.errsave_start)(e,t),Module._errsave_finish=(e,t,I,B)=>(Module._errsave_finish=wasmExports.errsave_finish)(e,t,I,B),Module._defGetBoolean=e=>(Module._defGetBoolean=wasmExports.defGetBoolean)(e),Module._list_delete_last=e=>(Module._list_delete_last=wasmExports.list_delete_last)(e),Module._format_type_with_typemod=(e,t)=>(Module._format_type_with_typemod=wasmExports.format_type_with_typemod)(e,t),Module._list_member=(e,t)=>(Module._list_member=wasmExports.list_member)(e,t),Module._list_member_int=(e,t)=>(Module._list_member_int=wasmExports.list_member_int)(e,t),Module._list_sort=(e,t)=>(Module._list_sort=wasmExports.list_sort)(e,t),Module._get_element_type=e=>(Module._get_element_type=wasmExports.get_element_type)(e),Module._makeBoolean=e=>(Module._makeBoolean=wasmExports.makeBoolean)(e),Module._makeInteger=e=>(Module._makeInteger=wasmExports.makeInteger)(e),Module._makeTypeName=e=>(Module._makeTypeName=wasmExports.makeTypeName)(e),Module._list_make4_impl=(e,t,I,B,tr)=>(Module._list_make4_impl=wasmExports.list_make4_impl)(e,t,I,B,tr),Module._isxdigit=e=>(Module._isxdigit=wasmExports.isxdigit)(e),Module._strip_implicit_coercions=e=>(Module._strip_implicit_coercions=wasmExports.strip_implicit_coercions)(e),Module._SearchSysCacheList=(e,t,I,B,tr)=>(Module._SearchSysCacheList=wasmExports.SearchSysCacheList)(e,t,I,B,tr),Module._ReleaseCatCacheList=e=>(Module._ReleaseCatCacheList=wasmExports.ReleaseCatCacheList)(e),Module._get_sortgroupref_tle=(e,t)=>(Module._get_sortgroupref_tle=wasmExports.get_sortgroupref_tle)(e,t),Module._type_is_rowtype=e=>(Module._type_is_rowtype=wasmExports.type_is_rowtype)(e),Module._bms_next_member=(e,t)=>(Module._bms_next_member=wasmExports.bms_next_member)(e,t),Module._MemoryContextReset=e=>(Module._MemoryContextReset=wasmExports.MemoryContextReset)(e),Module._abort=()=>(Module._abort=wasmExports.abort)(),Module._heap_getnext=(e,t)=>(Module._heap_getnext=wasmExports.heap_getnext)(e,t),Module._OidOutputFunctionCall=(e,t)=>(Module._OidOutputFunctionCall=wasmExports.OidOutputFunctionCall)(e,t),Module._atoi=e=>(Module._atoi=wasmExports.atoi)(e),Module._GetConfigOption=(e,t,I)=>(Module._GetConfigOption=wasmExports.GetConfigOption)(e,t,I),Module._pg_strong_random=(e,t)=>(Module._pg_strong_random=wasmExports.pg_strong_random)(e,t),Module._pg_prng_seed_check=e=>(Module._pg_prng_seed_check=wasmExports.pg_prng_seed_check)(e),Module._pg_prng_seed=(e,t)=>(Module._pg_prng_seed=wasmExports.pg_prng_seed)(e,t),Module._fputc=(e,t)=>(Module._fputc=wasmExports.fputc)(e,t),Module._time=e=>(Module._time=wasmExports.time)(e),Module._TimestampDifferenceMilliseconds=(e,t)=>(Module._TimestampDifferenceMilliseconds=wasmExports.TimestampDifferenceMilliseconds)(e,t),Module._ProcessConfigFile=e=>(Module._ProcessConfigFile=wasmExports.ProcessConfigFile)(e),Module._send=(e,t,I,B)=>(Module._send=wasmExports.send)(e,t,I,B),Module._parse_bool=(e,t)=>(Module._parse_bool=wasmExports.parse_bool)(e,t),Module._enlargeStringInfo=(e,t)=>(Module._enlargeStringInfo=wasmExports.enlargeStringInfo)(e,t),Module._BackgroundWorkerInitializeConnectionByOid=(e,t,I)=>(Module._BackgroundWorkerInitializeConnectionByOid=wasmExports.BackgroundWorkerInitializeConnectionByOid)(e,t,I),Module._BackgroundWorkerUnblockSignals=()=>(Module._BackgroundWorkerUnblockSignals=wasmExports.BackgroundWorkerUnblockSignals)(),Module._pg_getnameinfo_all=(e,t,I,B,tr,rr,ir)=>(Module._pg_getnameinfo_all=wasmExports.pg_getnameinfo_all)(e,t,I,B,tr,rr,ir),Module._gai_strerror=e=>(Module._gai_strerror=wasmExports.gai_strerror)(e),Module._SignalHandlerForConfigReload=e=>(Module._SignalHandlerForConfigReload=wasmExports.SignalHandlerForConfigReload)(e),Module._fwrite=(e,t,I,B)=>(Module._fwrite=wasmExports.fwrite)(e,t,I,B),Module._SignalHandlerForShutdownRequest=e=>(Module._SignalHandlerForShutdownRequest=wasmExports.SignalHandlerForShutdownRequest)(e),Module._EmitErrorReport=()=>(Module._EmitErrorReport=wasmExports.EmitErrorReport)(),Module._FlushErrorState=()=>(Module._FlushErrorState=wasmExports.FlushErrorState)(),Module._die=e=>(Module._die=wasmExports.die)(e),Module._MultiXactIdPrecedes=(e,t)=>(Module._MultiXactIdPrecedes=wasmExports.MultiXactIdPrecedes)(e,t),Module._CreateTupleDescCopy=e=>(Module._CreateTupleDescCopy=wasmExports.CreateTupleDescCopy)(e),Module._pgstat_report_activity=(e,t)=>(Module._pgstat_report_activity=wasmExports.pgstat_report_activity)(e,t),Module._DirectFunctionCall2Coll=(e,t,I,B)=>(Module._DirectFunctionCall2Coll=wasmExports.DirectFunctionCall2Coll)(e,t,I,B),Module._RegisterBackgroundWorker=e=>(Module._RegisterBackgroundWorker=wasmExports.RegisterBackgroundWorker)(e),Module._RegisterDynamicBackgroundWorker=(e,t)=>(Module._RegisterDynamicBackgroundWorker=wasmExports.RegisterDynamicBackgroundWorker)(e,t),Module._WaitForBackgroundWorkerStartup=(e,t)=>(Module._WaitForBackgroundWorkerStartup=wasmExports.WaitForBackgroundWorkerStartup)(e,t),Module._WaitForBackgroundWorkerShutdown=e=>(Module._WaitForBackgroundWorkerShutdown=wasmExports.WaitForBackgroundWorkerShutdown)(e),Module._GetXLogReplayRecPtr=e=>(Module._GetXLogReplayRecPtr=wasmExports.GetXLogReplayRecPtr)(e),Module._gettimeofday=(e,t)=>(Module._gettimeofday=wasmExports.gettimeofday)(e,t),Module._sscanf=(e,t,I)=>(Module._sscanf=wasmExports.sscanf)(e,t,I),Module._get_call_result_type=(e,t,I)=>(Module._get_call_result_type=wasmExports.get_call_result_type)(e,t,I),Module._HeapTupleHeaderGetDatum=e=>(Module._HeapTupleHeaderGetDatum=wasmExports.HeapTupleHeaderGetDatum)(e),Module._wal_segment_close=e=>(Module._wal_segment_close=wasmExports.wal_segment_close)(e),Module._wal_segment_open=(e,t,I)=>(Module._wal_segment_open=wasmExports.wal_segment_open)(e,t,I),Module._GetFlushRecPtr=e=>(Module._GetFlushRecPtr=wasmExports.GetFlushRecPtr)(e),Module._XLogReadRecord=(e,t)=>(Module._XLogReadRecord=wasmExports.XLogReadRecord)(e,t),Module._RmgrNotFound=e=>(Module._RmgrNotFound=wasmExports.RmgrNotFound)(e),Module._CacheRegisterRelcacheCallback=(e,t)=>(Module._CacheRegisterRelcacheCallback=wasmExports.CacheRegisterRelcacheCallback)(e,t),Module._free_attrmap=e=>(Module._free_attrmap=wasmExports.free_attrmap)(e),Module._BuildIndexInfo=e=>(Module._BuildIndexInfo=wasmExports.BuildIndexInfo)(e),Module._hash_seq_term=e=>(Module._hash_seq_term=wasmExports.hash_seq_term)(e),Module._PushActiveSnapshot=e=>(Module._PushActiveSnapshot=wasmExports.PushActiveSnapshot)(e),Module._PopActiveSnapshot=()=>(Module._PopActiveSnapshot=wasmExports.PopActiveSnapshot)(),Module._MakePerTupleExprContext=e=>(Module._MakePerTupleExprContext=wasmExports.MakePerTupleExprContext)(e),Module._ExecInitExpr=(e,t)=>(Module._ExecInitExpr=wasmExports.ExecInitExpr)(e,t),Module._FreeExecutorState=e=>(Module._FreeExecutorState=wasmExports.FreeExecutorState)(e),Module._list_member_oid=(e,t)=>(Module._list_member_oid=wasmExports.list_member_oid)(e,t),Module._MemoryContextStrdup=(e,t)=>(Module._MemoryContextStrdup=wasmExports.MemoryContextStrdup)(e,t),Module._pq_getmsgint=(e,t)=>(Module._pq_getmsgint=wasmExports.pq_getmsgint)(e,t),Module._CreateExecutorState=()=>(Module._CreateExecutorState=wasmExports.CreateExecutorState)(),Module._ExecInitRangeTable=(e,t,I)=>(Module._ExecInitRangeTable=wasmExports.ExecInitRangeTable)(e,t,I),Module._getTypeInputInfo=(e,t,I)=>(Module._getTypeInputInfo=wasmExports.getTypeInputInfo)(e,t,I),Module._ExecStoreVirtualTuple=e=>(Module._ExecStoreVirtualTuple=wasmExports.ExecStoreVirtualTuple)(e),Module._execute_attr_map_slot=(e,t,I)=>(Module._execute_attr_map_slot=wasmExports.execute_attr_map_slot)(e,t,I),Module._slot_getsomeattrs_int=(e,t)=>(Module._slot_getsomeattrs_int=wasmExports.slot_getsomeattrs_int)(e,t),Module._GetUserNameFromId=(e,t)=>(Module._GetUserNameFromId=wasmExports.GetUserNameFromId)(e,t),Module._makeStringInfo=()=>(Module._makeStringInfo=wasmExports.makeStringInfo)(),Module._list_member_xid=(e,t)=>(Module._list_member_xid=wasmExports.list_member_xid)(e,t),Module._lappend_xid=(e,t)=>(Module._lappend_xid=wasmExports.lappend_xid)(e,t),Module._tuplestore_end=e=>(Module._tuplestore_end=wasmExports.tuplestore_end)(e),Module._quote_literal_cstr=e=>(Module._quote_literal_cstr=wasmExports.quote_literal_cstr)(e),Module._MakeSingleTupleTableSlot=(e,t)=>(Module._MakeSingleTupleTableSlot=wasmExports.MakeSingleTupleTableSlot)(e,t),Module._ExecDropSingleTupleTableSlot=e=>(Module._ExecDropSingleTupleTableSlot=wasmExports.ExecDropSingleTupleTableSlot)(e),Module._tuplestore_tuple_count=e=>(Module._tuplestore_tuple_count=wasmExports.tuplestore_tuple_count)(e),Module._quote_identifier=e=>(Module._quote_identifier=wasmExports.quote_identifier)(e),Module._BeginCopyFrom=(e,t,I,B,tr,rr,ir,lr)=>(Module._BeginCopyFrom=wasmExports.BeginCopyFrom)(e,t,I,B,tr,rr,ir,lr),Module._array_contains_nulls=e=>(Module._array_contains_nulls=wasmExports.array_contains_nulls)(e),Module._format_procedure=e=>(Module._format_procedure=wasmExports.format_procedure)(e),Module._pg_detoast_datum_packed=e=>(Module._pg_detoast_datum_packed=wasmExports.pg_detoast_datum_packed)(e),Module._cstring_to_text_with_len=(e,t)=>(Module._cstring_to_text_with_len=wasmExports.cstring_to_text_with_len)(e,t),Module._GenerationContextCreate=(e,t,I,B,tr)=>(Module._GenerationContextCreate=wasmExports.GenerationContextCreate)(e,t,I,B,tr),Module._BeginInternalSubTransaction=e=>(Module._BeginInternalSubTransaction=wasmExports.BeginInternalSubTransaction)(e),Module._RollbackAndReleaseCurrentSubTransaction=()=>(Module._RollbackAndReleaseCurrentSubTransaction=wasmExports.RollbackAndReleaseCurrentSubTransaction)(),Module._CopyErrorData=()=>(Module._CopyErrorData=wasmExports.CopyErrorData)(),Module._FreeErrorData=e=>(Module._FreeErrorData=wasmExports.FreeErrorData)(e),Module._RelidByRelfilenumber=(e,t)=>(Module._RelidByRelfilenumber=wasmExports.RelidByRelfilenumber)(e,t),Module._RelationIdGetRelation=e=>(Module._RelationIdGetRelation=wasmExports.RelationIdGetRelation)(e),Module._heap_deform_tuple=(e,t,I,B)=>(Module._heap_deform_tuple=wasmExports.heap_deform_tuple)(e,t,I,B),Module._RelationClose=e=>(Module._RelationClose=wasmExports.RelationClose)(e),Module._nocachegetattr=(e,t,I)=>(Module._nocachegetattr=wasmExports.nocachegetattr)(e,t,I),Module._XLogReaderAllocate=(e,t,I,B)=>(Module._XLogReaderAllocate=wasmExports.XLogReaderAllocate)(e,t,I,B),Module._XLogReaderFree=e=>(Module._XLogReaderFree=wasmExports.XLogReaderFree)(e),Module._OutputPluginPrepareWrite=(e,t)=>(Module._OutputPluginPrepareWrite=wasmExports.OutputPluginPrepareWrite)(e,t),Module._OutputPluginWrite=(e,t)=>(Module._OutputPluginWrite=wasmExports.OutputPluginWrite)(e,t),Module._OutputPluginUpdateProgress=(e,t)=>(Module._OutputPluginUpdateProgress=wasmExports.OutputPluginUpdateProgress)(e,t),Module._replorigin_by_oid=(e,t,I)=>(Module._replorigin_by_oid=wasmExports.replorigin_by_oid)(e,t,I),Module._logicalrep_write_begin=(e,t)=>(Module._logicalrep_write_begin=wasmExports.logicalrep_write_begin)(e,t),Module._logicalrep_write_commit=(e,t,I)=>(Module._logicalrep_write_commit=wasmExports.logicalrep_write_commit)(e,t,I),Module._logicalrep_write_begin_prepare=(e,t)=>(Module._logicalrep_write_begin_prepare=wasmExports.logicalrep_write_begin_prepare)(e,t),Module._logicalrep_write_prepare=(e,t,I)=>(Module._logicalrep_write_prepare=wasmExports.logicalrep_write_prepare)(e,t,I),Module._logicalrep_write_commit_prepared=(e,t,I)=>(Module._logicalrep_write_commit_prepared=wasmExports.logicalrep_write_commit_prepared)(e,t,I),Module._logicalrep_write_rollback_prepared=(e,t,I,B)=>(Module._logicalrep_write_rollback_prepared=wasmExports.logicalrep_write_rollback_prepared)(e,t,I,B),Module._logicalrep_write_stream_prepare=(e,t,I)=>(Module._logicalrep_write_stream_prepare=wasmExports.logicalrep_write_stream_prepare)(e,t,I),Module._logicalrep_write_origin=(e,t,I)=>(Module._logicalrep_write_origin=wasmExports.logicalrep_write_origin)(e,t,I),Module._logicalrep_write_insert=(e,t,I,B,tr,rr)=>(Module._logicalrep_write_insert=wasmExports.logicalrep_write_insert)(e,t,I,B,tr,rr),Module._logicalrep_write_update=(e,t,I,B,tr,rr,ir)=>(Module._logicalrep_write_update=wasmExports.logicalrep_write_update)(e,t,I,B,tr,rr,ir),Module._logicalrep_write_delete=(e,t,I,B,tr,rr)=>(Module._logicalrep_write_delete=wasmExports.logicalrep_write_delete)(e,t,I,B,tr,rr),Module._logicalrep_write_truncate=(e,t,I,B,tr,rr)=>(Module._logicalrep_write_truncate=wasmExports.logicalrep_write_truncate)(e,t,I,B,tr,rr),Module._logicalrep_write_message=(e,t,I,B,tr,rr,ir)=>(Module._logicalrep_write_message=wasmExports.logicalrep_write_message)(e,t,I,B,tr,rr,ir),Module._logicalrep_write_rel=(e,t,I,B)=>(Module._logicalrep_write_rel=wasmExports.logicalrep_write_rel)(e,t,I,B),Module._logicalrep_write_typ=(e,t,I)=>(Module._logicalrep_write_typ=wasmExports.logicalrep_write_typ)(e,t,I),Module._logicalrep_write_stream_start=(e,t,I)=>(Module._logicalrep_write_stream_start=wasmExports.logicalrep_write_stream_start)(e,t,I),Module._logicalrep_write_stream_stop=e=>(Module._logicalrep_write_stream_stop=wasmExports.logicalrep_write_stream_stop)(e),Module._logicalrep_write_stream_commit=(e,t,I)=>(Module._logicalrep_write_stream_commit=wasmExports.logicalrep_write_stream_commit)(e,t,I),Module._logicalrep_write_stream_abort=(e,t,I,B,tr,rr)=>(Module._logicalrep_write_stream_abort=wasmExports.logicalrep_write_stream_abort)(e,t,I,B,tr,rr),Module._ProcessWalRcvInterrupts=()=>(Module._ProcessWalRcvInterrupts=wasmExports.ProcessWalRcvInterrupts)(),Module._timestamptz_to_str=e=>(Module._timestamptz_to_str=wasmExports.timestamptz_to_str)(e),Module._GetDatabaseEncodingName=()=>(Module._GetDatabaseEncodingName=wasmExports.GetDatabaseEncodingName)(),Module._PQconnectStartParams=(e,t,I)=>(Module._PQconnectStartParams=wasmExports.PQconnectStartParams)(e,t,I),Module._PQstatus=e=>(Module._PQstatus=wasmExports.PQstatus)(e),Module._PQsocket=e=>(Module._PQsocket=wasmExports.PQsocket)(e),Module._PQconnectPoll=e=>(Module._PQconnectPoll=wasmExports.PQconnectPoll)(e),Module._PQconnectionUsedPassword=e=>(Module._PQconnectionUsedPassword=wasmExports.PQconnectionUsedPassword)(e),Module._PQfinish=e=>(Module._PQfinish=wasmExports.PQfinish)(e),Module._PQresultStatus=e=>(Module._PQresultStatus=wasmExports.PQresultStatus)(e),Module._PQclear=e=>(Module._PQclear=wasmExports.PQclear)(e),Module._PQerrorMessage=e=>(Module._PQerrorMessage=wasmExports.PQerrorMessage)(e),Module._pchomp=e=>(Module._pchomp=wasmExports.pchomp)(e),Module._PQnfields=e=>(Module._PQnfields=wasmExports.PQnfields)(e),Module._PQntuples=e=>(Module._PQntuples=wasmExports.PQntuples)(e),Module._PQgetvalue=(e,t,I)=>(Module._PQgetvalue=wasmExports.PQgetvalue)(e,t,I),Module._pg_strtoint32=e=>(Module._pg_strtoint32=wasmExports.pg_strtoint32)(e),Module._PQconsumeInput=e=>(Module._PQconsumeInput=wasmExports.PQconsumeInput)(e),Module._pg_lsn_in=e=>(Module._pg_lsn_in=wasmExports.pg_lsn_in)(e),Module._DirectFunctionCall1Coll=(e,t,I)=>(Module._DirectFunctionCall1Coll=wasmExports.DirectFunctionCall1Coll)(e,t,I),Module._PQgetisnull=(e,t,I)=>(Module._PQgetisnull=wasmExports.PQgetisnull)(e,t,I),Module._tuplestore_begin_heap=(e,t,I)=>(Module._tuplestore_begin_heap=wasmExports.tuplestore_begin_heap)(e,t,I),Module._TupleDescGetAttInMetadata=e=>(Module._TupleDescGetAttInMetadata=wasmExports.TupleDescGetAttInMetadata)(e),Module._BuildTupleFromCStrings=(e,t)=>(Module._BuildTupleFromCStrings=wasmExports.BuildTupleFromCStrings)(e,t),Module._tuplestore_puttuple=(e,t)=>(Module._tuplestore_puttuple=wasmExports.tuplestore_puttuple)(e,t),Module._PQresultErrorField=(e,t)=>(Module._PQresultErrorField=wasmExports.PQresultErrorField)(e,t),Module._PQsendQuery=(e,t)=>(Module._PQsendQuery=wasmExports.PQsendQuery)(e,t),Module._PQisBusy=e=>(Module._PQisBusy=wasmExports.PQisBusy)(e),Module._PQgetResult=e=>(Module._PQgetResult=wasmExports.PQgetResult)(e),Module._ResourceOwnerDelete=e=>(Module._ResourceOwnerDelete=wasmExports.ResourceOwnerDelete)(e),Module._CreateDestReceiver=e=>(Module._CreateDestReceiver=wasmExports.CreateDestReceiver)(e),Module._defGetString=e=>(Module._defGetString=wasmExports.defGetString)(e),Module._pg_md5_encrypt=(e,t,I,B,tr)=>(Module._pg_md5_encrypt=wasmExports.pg_md5_encrypt)(e,t,I,B,tr),Module._plain_crypt_verify=(e,t,I,B)=>(Module._plain_crypt_verify=wasmExports.plain_crypt_verify)(e,t,I,B),Module._pg_b64_enc_len=e=>(Module._pg_b64_enc_len=wasmExports.pg_b64_enc_len)(e),Module._pg_b64_encode=(e,t,I,B)=>(Module._pg_b64_encode=wasmExports.pg_b64_encode)(e,t,I,B),Module._pg_b64_dec_len=e=>(Module._pg_b64_dec_len=wasmExports.pg_b64_dec_len)(e),Module._pg_b64_decode=(e,t,I,B)=>(Module._pg_b64_decode=wasmExports.pg_b64_decode)(e,t,I,B),Module._pg_hmac_create=e=>(Module._pg_hmac_create=wasmExports.pg_hmac_create)(e),Module._pg_hmac_init=(e,t,I)=>(Module._pg_hmac_init=wasmExports.pg_hmac_init)(e,t,I),Module._pg_hmac_update=(e,t,I)=>(Module._pg_hmac_update=wasmExports.pg_hmac_update)(e,t,I),Module._pg_hmac_final=(e,t,I)=>(Module._pg_hmac_final=wasmExports.pg_hmac_final)(e,t,I),Module._pg_hmac_error=e=>(Module._pg_hmac_error=wasmExports.pg_hmac_error)(e),Module._pg_hmac_free=e=>(Module._pg_hmac_free=wasmExports.pg_hmac_free)(e),Module._scram_H=(e,t,I,B,tr)=>(Module._scram_H=wasmExports.scram_H)(e,t,I,B,tr),Module._pg_saslprep=(e,t)=>(Module._pg_saslprep=wasmExports.pg_saslprep)(e,t),Module._scram_build_secret=(e,t,I,B,tr,rr,ir)=>(Module._scram_build_secret=wasmExports.scram_build_secret)(e,t,I,B,tr,rr,ir),Module._scram_SaltedPassword=(e,t,I,B,tr,rr,ir,lr)=>(Module._scram_SaltedPassword=wasmExports.scram_SaltedPassword)(e,t,I,B,tr,rr,ir,lr),Module._scram_ServerKey=(e,t,I,B,tr)=>(Module._scram_ServerKey=wasmExports.scram_ServerKey)(e,t,I,B,tr),Module._strtol=(e,t,I)=>(Module._strtol=wasmExports.strtol)(e,t,I),Module._replace_percent_placeholders=(e,t,I,B)=>(Module._replace_percent_placeholders=wasmExports.replace_percent_placeholders)(e,t,I,B),Module._fgets=(e,t,I)=>(Module._fgets=wasmExports.fgets)(e,t,I),Module._explicit_bzero=(e,t)=>(Module._explicit_bzero=wasmExports.explicit_bzero)(e,t),Module._wait_result_to_str=e=>(Module._wait_result_to_str=wasmExports.wait_result_to_str)(e),Module._pg_strip_crlf=e=>(Module._pg_strip_crlf=wasmExports.pg_strip_crlf)(e),Module._geteuid=()=>(Module._geteuid=wasmExports.geteuid)(),Module._getpeereid=(e,t,I)=>(Module._getpeereid=wasmExports.getpeereid)(e,t,I),Module._pg_getaddrinfo_all=(e,t,I,B)=>(Module._pg_getaddrinfo_all=wasmExports.pg_getaddrinfo_all)(e,t,I,B),Module._socket=(e,t,I)=>(Module._socket=wasmExports.socket)(e,t,I),Module._connect=(e,t,I)=>(Module._connect=wasmExports.connect)(e,t,I),Module._recv=(e,t,I,B)=>(Module._recv=wasmExports.recv)(e,t,I,B),Module._pg_freeaddrinfo_all=(e,t)=>(Module._pg_freeaddrinfo_all=wasmExports.pg_freeaddrinfo_all)(e,t),Module._pq_sendtext=(e,t,I)=>(Module._pq_sendtext=wasmExports.pq_sendtext)(e,t,I),Module._pq_sendfloat4=(e,t)=>(Module._pq_sendfloat4=wasmExports.pq_sendfloat4)(e,t),Module._pq_sendfloat8=(e,t)=>(Module._pq_sendfloat8=wasmExports.pq_sendfloat8)(e,t),Module._pq_begintypsend=e=>(Module._pq_begintypsend=wasmExports.pq_begintypsend)(e),Module._pq_endtypsend=e=>(Module._pq_endtypsend=wasmExports.pq_endtypsend)(e),Module._pq_getmsgfloat4=e=>(Module._pq_getmsgfloat4=wasmExports.pq_getmsgfloat4)(e),Module._pq_getmsgfloat8=e=>(Module._pq_getmsgfloat8=wasmExports.pq_getmsgfloat8)(e),Module._pq_getmsgtext=(e,t,I)=>(Module._pq_getmsgtext=wasmExports.pq_getmsgtext)(e,t,I),Module._feof=e=>(Module._feof=wasmExports.feof)(e),Module._pg_mb2wchar_with_len=(e,t,I)=>(Module._pg_mb2wchar_with_len=wasmExports.pg_mb2wchar_with_len)(e,t,I),Module._pg_regcomp=(e,t,I,B,tr)=>(Module._pg_regcomp=wasmExports.pg_regcomp)(e,t,I,B,tr),Module._pg_regerror=(e,t,I,B)=>(Module._pg_regerror=wasmExports.pg_regerror)(e,t,I,B),Module._get_role_oid=(e,t)=>(Module._get_role_oid=wasmExports.get_role_oid)(e,t),Module._strcat=(e,t)=>(Module._strcat=wasmExports.strcat)(e,t),Module._sigemptyset=e=>(Module._sigemptyset=wasmExports.sigemptyset)(e),Module._be_lo_unlink=e=>(Module._be_lo_unlink=wasmExports.be_lo_unlink)(e),Module._object_ownercheck=(e,t,I)=>(Module._object_ownercheck=wasmExports.object_ownercheck)(e,t,I),Module._text_to_cstring_buffer=(e,t,I)=>(Module._text_to_cstring_buffer=wasmExports.text_to_cstring_buffer)(e,t,I),Module._setsockopt=(e,t,I,B,tr)=>(Module._setsockopt=wasmExports.setsockopt)(e,t,I,B,tr),Module._getsockname=(e,t,I)=>(Module._getsockname=wasmExports.getsockname)(e,t,I),Module._pq_recvbuf_fill=(e,t)=>(Module._pq_recvbuf_fill=wasmExports.pq_recvbuf_fill)(e,t),Module._getsockopt=(e,t,I,B,tr)=>(Module._getsockopt=wasmExports.getsockopt)(e,t,I,B,tr),Module._getmissingattr=(e,t,I)=>(Module._getmissingattr=wasmExports.getmissingattr)(e,t,I),Module._get_rel_relkind=e=>(Module._get_rel_relkind=wasmExports.get_rel_relkind)(e),Module._MemoryContextSetIdentifier=(e,t)=>(Module._MemoryContextSetIdentifier=wasmExports.MemoryContextSetIdentifier)(e,t),Module._MemoryContextSetParent=(e,t)=>(Module._MemoryContextSetParent=wasmExports.MemoryContextSetParent)(e,t),Module._find_base_rel=(e,t)=>(Module._find_base_rel=wasmExports.find_base_rel)(e,t),Module._bms_equal=(e,t)=>(Module._bms_equal=wasmExports.bms_equal)(e,t),Module._bms_num_members=e=>(Module._bms_num_members=wasmExports.bms_num_members)(e),Module._fmgr_info_copy=(e,t,I)=>(Module._fmgr_info_copy=wasmExports.fmgr_info_copy)(e,t,I),Module._fmgr_info_cxt=(e,t,I)=>(Module._fmgr_info_cxt=wasmExports.fmgr_info_cxt)(e,t,I),Module._get_typlenbyvalalign=(e,t,I,B)=>(Module._get_typlenbyvalalign=wasmExports.get_typlenbyvalalign)(e,t,I,B),Module._deconstruct_array=(e,t,I,B,tr,rr,ir,lr)=>(Module._deconstruct_array=wasmExports.deconstruct_array)(e,t,I,B,tr,rr,ir,lr),Module._datumCopy=(e,t,I)=>(Module._datumCopy=wasmExports.datumCopy)(e,t,I),Module._qsort_arg=(e,t,I,B,tr)=>(Module._qsort_arg=wasmExports.qsort_arg)(e,t,I,B,tr),Module._FunctionCall2Coll=(e,t,I,B)=>(Module._FunctionCall2Coll=wasmExports.FunctionCall2Coll)(e,t,I,B),Module._datumIsEqual=(e,t,I,B)=>(Module._datumIsEqual=wasmExports.datumIsEqual)(e,t,I,B),Module._bms_overlap=(e,t)=>(Module._bms_overlap=wasmExports.bms_overlap)(e,t),Module._ExecPrepareExpr=(e,t)=>(Module._ExecPrepareExpr=wasmExports.ExecPrepareExpr)(e,t),Module._RegisterSnapshot=e=>(Module._RegisterSnapshot=wasmExports.RegisterSnapshot)(e),Module._UnregisterSnapshot=e=>(Module._UnregisterSnapshot=wasmExports.UnregisterSnapshot)(e),Module._get_fn_expr_argtype=(e,t)=>(Module._get_fn_expr_argtype=wasmExports.get_fn_expr_argtype)(e,t),Module._get_opfamily_member=(e,t,I,B)=>(Module._get_opfamily_member=wasmExports.get_opfamily_member)(e,t,I,B),Module._init_MultiFuncCall=e=>(Module._init_MultiFuncCall=wasmExports.init_MultiFuncCall)(e),Module._per_MultiFuncCall=e=>(Module._per_MultiFuncCall=wasmExports.per_MultiFuncCall)(e),Module._end_MultiFuncCall=(e,t)=>(Module._end_MultiFuncCall=wasmExports.end_MultiFuncCall)(e,t),Module._textToQualifiedNameList=e=>(Module._textToQualifiedNameList=wasmExports.textToQualifiedNameList)(e),Module._FunctionCall1Coll=(e,t,I)=>(Module._FunctionCall1Coll=wasmExports.FunctionCall1Coll)(e,t,I),Module._DirectFunctionCall4Coll=(e,t,I,B,tr,rr)=>(Module._DirectFunctionCall4Coll=wasmExports.DirectFunctionCall4Coll)(e,t,I,B,tr,rr),Module._pg_mblen=e=>(Module._pg_mblen=wasmExports.pg_mblen)(e),Module._tsearch_readline_begin=(e,t)=>(Module._tsearch_readline_begin=wasmExports.tsearch_readline_begin)(e,t),Module._tsearch_readline=e=>(Module._tsearch_readline=wasmExports.tsearch_readline)(e),Module._t_isspace=e=>(Module._t_isspace=wasmExports.t_isspace)(e),Module._lowerstr=e=>(Module._lowerstr=wasmExports.lowerstr)(e),Module._tsearch_readline_end=e=>(Module._tsearch_readline_end=wasmExports.tsearch_readline_end)(e),Module._t_isdigit=e=>(Module._t_isdigit=wasmExports.t_isdigit)(e),Module._pnstrdup=(e,t)=>(Module._pnstrdup=wasmExports.pnstrdup)(e,t),Module._get_tsearch_config_filename=(e,t)=>(Module._get_tsearch_config_filename=wasmExports.get_tsearch_config_filename)(e,t),Module._lookup_ts_dictionary_cache=e=>(Module._lookup_ts_dictionary_cache=wasmExports.lookup_ts_dictionary_cache)(e),Module._FunctionCall4Coll=(e,t,I,B,tr,rr)=>(Module._FunctionCall4Coll=wasmExports.FunctionCall4Coll)(e,t,I,B,tr,rr),Module._t_isalnum=e=>(Module._t_isalnum=wasmExports.t_isalnum)(e),Module._isalnum=e=>(Module._isalnum=wasmExports.isalnum)(e),Module._pg_any_to_server=(e,t,I)=>(Module._pg_any_to_server=wasmExports.pg_any_to_server)(e,t,I),Module._lowerstr_with_len=(e,t)=>(Module._lowerstr_with_len=wasmExports.lowerstr_with_len)(e,t),Module._tolower=e=>(Module._tolower=wasmExports.tolower)(e),Module._readstoplist=(e,t,I)=>(Module._readstoplist=wasmExports.readstoplist)(e,t,I),Module._searchstoplist=(e,t)=>(Module._searchstoplist=wasmExports.searchstoplist)(e,t),Module._GetDatabaseEncoding=()=>(Module._GetDatabaseEncoding=wasmExports.GetDatabaseEncoding)(),Module._vacuum_delay_point=()=>(Module._vacuum_delay_point=wasmExports.vacuum_delay_point)(),Module._get_restriction_variable=(e,t,I,B,tr,rr)=>(Module._get_restriction_variable=wasmExports.get_restriction_variable)(e,t,I,B,tr,rr),Module._get_attstatsslot=(e,t,I,B,tr)=>(Module._get_attstatsslot=wasmExports.get_attstatsslot)(e,t,I,B,tr),Module._free_attstatsslot=e=>(Module._free_attstatsslot=wasmExports.free_attstatsslot)(e),Module._Float8GetDatum=e=>(Module._Float8GetDatum=wasmExports.Float8GetDatum)(e),Module._ExecReScan=e=>(Module._ExecReScan=wasmExports.ExecReScan)(e),Module._ExecAsyncResponse=e=>(Module._ExecAsyncResponse=wasmExports.ExecAsyncResponse)(e),Module._ExecAsyncRequestDone=(e,t)=>(Module._ExecAsyncRequestDone=wasmExports.ExecAsyncRequestDone)(e,t),Module._ExecAsyncRequestPending=e=>(Module._ExecAsyncRequestPending=wasmExports.ExecAsyncRequestPending)(e),Module._tuplesort_end=e=>(Module._tuplesort_end=wasmExports.tuplesort_end)(e),Module._ExecInitExprList=(e,t)=>(Module._ExecInitExprList=wasmExports.ExecInitExprList)(e,t),Module._fmgr_info=(e,t)=>(Module._fmgr_info=wasmExports.fmgr_info)(e,t),Module._get_typlenbyval=(e,t,I)=>(Module._get_typlenbyval=wasmExports.get_typlenbyval)(e,t,I),Module._ExecForceStoreHeapTuple=(e,t,I)=>(Module._ExecForceStoreHeapTuple=wasmExports.ExecForceStoreHeapTuple)(e,t,I),Module._tuplesort_performsort=e=>(Module._tuplesort_performsort=wasmExports.tuplesort_performsort)(e),Module._tuplesort_begin_heap=(e,t,I,B,tr,rr,ir,lr,_r)=>(Module._tuplesort_begin_heap=wasmExports.tuplesort_begin_heap)(e,t,I,B,tr,rr,ir,lr,_r),Module._MemoryContextMemAllocated=(e,t)=>(Module._MemoryContextMemAllocated=wasmExports.MemoryContextMemAllocated)(e,t),Module._tuplesort_gettupleslot=(e,t,I,B,tr)=>(Module._tuplesort_gettupleslot=wasmExports.tuplesort_gettupleslot)(e,t,I,B,tr),Module._tuplesort_puttupleslot=(e,t)=>(Module._tuplesort_puttupleslot=wasmExports.tuplesort_puttupleslot)(e,t),Module._ExecStoreAllNullTuple=e=>(Module._ExecStoreAllNullTuple=wasmExports.ExecStoreAllNullTuple)(e),Module._MakeExpandedObjectReadOnlyInternal=e=>(Module._MakeExpandedObjectReadOnlyInternal=wasmExports.MakeExpandedObjectReadOnlyInternal)(e),Module._BlessTupleDesc=e=>(Module._BlessTupleDesc=wasmExports.BlessTupleDesc)(e),Module._pg_detoast_datum_copy=e=>(Module._pg_detoast_datum_copy=wasmExports.pg_detoast_datum_copy)(e),Module._construct_md_array=(e,t,I,B,tr,rr,ir,lr,_r)=>(Module._construct_md_array=wasmExports.construct_md_array)(e,t,I,B,tr,rr,ir,lr,_r),Module._ArrayGetNItems=(e,t)=>(Module._ArrayGetNItems=wasmExports.ArrayGetNItems)(e,t),Module._construct_empty_array=e=>(Module._construct_empty_array=wasmExports.construct_empty_array)(e),Module._DatumGetEOHP=e=>(Module._DatumGetEOHP=wasmExports.DatumGetEOHP)(e),Module._expanded_record_fetch_tupdesc=e=>(Module._expanded_record_fetch_tupdesc=wasmExports.expanded_record_fetch_tupdesc)(e),Module._expanded_record_fetch_field=(e,t,I)=>(Module._expanded_record_fetch_field=wasmExports.expanded_record_fetch_field)(e,t,I),Module._execute_attr_map_tuple=(e,t)=>(Module._execute_attr_map_tuple=wasmExports.execute_attr_map_tuple)(e,t),Module._MemoryContextAllocExtended=(e,t,I)=>(Module._MemoryContextAllocExtended=wasmExports.MemoryContextAllocExtended)(e,t,I),Module._lookup_rowtype_tupdesc_domain=(e,t,I)=>(Module._lookup_rowtype_tupdesc_domain=wasmExports.lookup_rowtype_tupdesc_domain)(e,t,I),Module._MemoryContextGetParent=e=>(Module._MemoryContextGetParent=wasmExports.MemoryContextGetParent)(e),Module._DeleteExpandedObject=e=>(Module._DeleteExpandedObject=wasmExports.DeleteExpandedObject)(e),Module._InstrAlloc=(e,t,I)=>(Module._InstrAlloc=wasmExports.InstrAlloc)(e,t,I),Module._ExprEvalPushStep=(e,t)=>(Module._ExprEvalPushStep=wasmExports.ExprEvalPushStep)(e,t),Module._getTypeOutputInfo=(e,t,I)=>(Module._getTypeOutputInfo=wasmExports.getTypeOutputInfo)(e,t,I),Module._ExecInitExprWithParams=(e,t)=>(Module._ExecInitExprWithParams=wasmExports.ExecInitExprWithParams)(e,t),Module._ExecOpenScanRelation=(e,t,I)=>(Module._ExecOpenScanRelation=wasmExports.ExecOpenScanRelation)(e,t,I),Module._FreeExprContext=(e,t)=>(Module._FreeExprContext=wasmExports.FreeExprContext)(e,t),Module._CreateExprContext=e=>(Module._CreateExprContext=wasmExports.CreateExprContext)(e),Module._ExecGetReturningSlot=(e,t)=>(Module._ExecGetReturningSlot=wasmExports.ExecGetReturningSlot)(e,t),Module._build_attrmap_by_name_if_req=(e,t,I)=>(Module._build_attrmap_by_name_if_req=wasmExports.build_attrmap_by_name_if_req)(e,t,I),Module._ExecGetResultRelCheckAsUser=(e,t)=>(Module._ExecGetResultRelCheckAsUser=wasmExports.ExecGetResultRelCheckAsUser)(e,t),Module._InstrEndLoop=e=>(Module._InstrEndLoop=wasmExports.InstrEndLoop)(e),Module._ExecStoreHeapTuple=(e,t,I)=>(Module._ExecStoreHeapTuple=wasmExports.ExecStoreHeapTuple)(e,t,I),Module._get_partition_ancestors=e=>(Module._get_partition_ancestors=wasmExports.get_partition_ancestors)(e),Module._pull_varattnos=(e,t,I)=>(Module._pull_varattnos=wasmExports.pull_varattnos)(e,t,I),Module._ExecFindJunkAttributeInTlist=(e,t)=>(Module._ExecFindJunkAttributeInTlist=wasmExports.ExecFindJunkAttributeInTlist)(e,t),Module._visibilitymap_get_status=(e,t,I)=>(Module._visibilitymap_get_status=wasmExports.visibilitymap_get_status)(e,t,I),Module._index_deform_tuple=(e,t,I,B)=>(Module._index_deform_tuple=wasmExports.index_deform_tuple)(e,t,I,B),Module._LaunchParallelWorkers=e=>(Module._LaunchParallelWorkers=wasmExports.LaunchParallelWorkers)(e),Module._standard_ExecutorStart=(e,t)=>(Module._standard_ExecutorStart=wasmExports.standard_ExecutorStart)(e,t),Module._GetCommandTagName=e=>(Module._GetCommandTagName=wasmExports.GetCommandTagName)(e),Module._standard_ExecutorRun=(e,t,I,B)=>(Module._standard_ExecutorRun=wasmExports.standard_ExecutorRun)(e,t,I,B),Module._EnterParallelMode=()=>(Module._EnterParallelMode=wasmExports.EnterParallelMode)(),Module._ExitParallelMode=()=>(Module._ExitParallelMode=wasmExports.ExitParallelMode)(),Module._standard_ExecutorFinish=e=>(Module._standard_ExecutorFinish=wasmExports.standard_ExecutorFinish)(e),Module._standard_ExecutorEnd=e=>(Module._standard_ExecutorEnd=wasmExports.standard_ExecutorEnd)(e),Module._MakeTupleTableSlot=(e,t)=>(Module._MakeTupleTableSlot=wasmExports.MakeTupleTableSlot)(e,t),Module._CreateParallelContext=(e,t,I)=>(Module._CreateParallelContext=wasmExports.CreateParallelContext)(e,t,I),Module._InitializeParallelDSM=e=>(Module._InitializeParallelDSM=wasmExports.InitializeParallelDSM)(e),Module._WaitForParallelWorkersToFinish=e=>(Module._WaitForParallelWorkersToFinish=wasmExports.WaitForParallelWorkersToFinish)(e),Module._DestroyParallelContext=e=>(Module._DestroyParallelContext=wasmExports.DestroyParallelContext)(e),Module._SPI_connect=()=>(Module._SPI_connect=wasmExports.SPI_connect)(),Module._SPI_connect_ext=e=>(Module._SPI_connect_ext=wasmExports.SPI_connect_ext)(e),Module._SPI_finish=()=>(Module._SPI_finish=wasmExports.SPI_finish)(),Module._SPI_commit=()=>(Module._SPI_commit=wasmExports.SPI_commit)(),Module._ReThrowError=e=>(Module._ReThrowError=wasmExports.ReThrowError)(e),Module._SPI_commit_and_chain=()=>(Module._SPI_commit_and_chain=wasmExports.SPI_commit_and_chain)(),Module._SPI_rollback=()=>(Module._SPI_rollback=wasmExports.SPI_rollback)(),Module._SPI_rollback_and_chain=()=>(Module._SPI_rollback_and_chain=wasmExports.SPI_rollback_and_chain)(),Module._SPI_execute=(e,t,I)=>(Module._SPI_execute=wasmExports.SPI_execute)(e,t,I),Module._EnsurePortalSnapshotExists=()=>(Module._EnsurePortalSnapshotExists=wasmExports.EnsurePortalSnapshotExists)(),Module._SPI_freetuptable=e=>(Module._SPI_freetuptable=wasmExports.SPI_freetuptable)(e),Module._ReleaseCachedPlan=(e,t)=>(Module._ReleaseCachedPlan=wasmExports.ReleaseCachedPlan)(e,t),Module._SPI_exec=(e,t)=>(Module._SPI_exec=wasmExports.SPI_exec)(e,t),Module._SPI_execute_extended=(e,t)=>(Module._SPI_execute_extended=wasmExports.SPI_execute_extended)(e,t),Module._makeParamList=e=>(Module._makeParamList=wasmExports.makeParamList)(e),Module._SPI_execp=(e,t,I,B)=>(Module._SPI_execp=wasmExports.SPI_execp)(e,t,I,B),Module._SPI_execute_plan_extended=(e,t)=>(Module._SPI_execute_plan_extended=wasmExports.SPI_execute_plan_extended)(e,t),Module._SPI_execute_plan_with_paramlist=(e,t,I,B)=>(Module._SPI_execute_plan_with_paramlist=wasmExports.SPI_execute_plan_with_paramlist)(e,t,I,B),Module._SPI_prepare=(e,t,I)=>(Module._SPI_prepare=wasmExports.SPI_prepare)(e,t,I),Module._SPI_prepare_extended=(e,t)=>(Module._SPI_prepare_extended=wasmExports.SPI_prepare_extended)(e,t),Module._SPI_keepplan=e=>(Module._SPI_keepplan=wasmExports.SPI_keepplan)(e),Module._SPI_freeplan=e=>(Module._SPI_freeplan=wasmExports.SPI_freeplan)(e),Module._SPI_copytuple=e=>(Module._SPI_copytuple=wasmExports.SPI_copytuple)(e),Module._SPI_returntuple=(e,t)=>(Module._SPI_returntuple=wasmExports.SPI_returntuple)(e,t),Module._SPI_fnumber=(e,t)=>(Module._SPI_fnumber=wasmExports.SPI_fnumber)(e,t),Module._SPI_fname=(e,t)=>(Module._SPI_fname=wasmExports.SPI_fname)(e,t),Module._SPI_getvalue=(e,t,I)=>(Module._SPI_getvalue=wasmExports.SPI_getvalue)(e,t,I),Module._SPI_getbinval=(e,t,I,B)=>(Module._SPI_getbinval=wasmExports.SPI_getbinval)(e,t,I,B),Module._SPI_gettype=(e,t)=>(Module._SPI_gettype=wasmExports.SPI_gettype)(e,t),Module._SPI_gettypeid=(e,t)=>(Module._SPI_gettypeid=wasmExports.SPI_gettypeid)(e,t),Module._SPI_getrelname=e=>(Module._SPI_getrelname=wasmExports.SPI_getrelname)(e),Module._SPI_palloc=e=>(Module._SPI_palloc=wasmExports.SPI_palloc)(e),Module._SPI_datumTransfer=(e,t,I)=>(Module._SPI_datumTransfer=wasmExports.SPI_datumTransfer)(e,t,I),Module._datumTransfer=(e,t,I)=>(Module._datumTransfer=wasmExports.datumTransfer)(e,t,I),Module._SPI_cursor_open_with_paramlist=(e,t,I,B)=>(Module._SPI_cursor_open_with_paramlist=wasmExports.SPI_cursor_open_with_paramlist)(e,t,I,B),Module._SPI_cursor_parse_open=(e,t,I)=>(Module._SPI_cursor_parse_open=wasmExports.SPI_cursor_parse_open)(e,t,I),Module._SPI_cursor_find=e=>(Module._SPI_cursor_find=wasmExports.SPI_cursor_find)(e),Module._SPI_cursor_fetch=(e,t,I)=>(Module._SPI_cursor_fetch=wasmExports.SPI_cursor_fetch)(e,t,I),Module._SPI_scroll_cursor_fetch=(e,t,I)=>(Module._SPI_scroll_cursor_fetch=wasmExports.SPI_scroll_cursor_fetch)(e,t,I),Module._SPI_scroll_cursor_move=(e,t,I)=>(Module._SPI_scroll_cursor_move=wasmExports.SPI_scroll_cursor_move)(e,t,I),Module._SPI_cursor_close=e=>(Module._SPI_cursor_close=wasmExports.SPI_cursor_close)(e),Module._SPI_result_code_string=e=>(Module._SPI_result_code_string=wasmExports.SPI_result_code_string)(e),Module._SPI_plan_get_plan_sources=e=>(Module._SPI_plan_get_plan_sources=wasmExports.SPI_plan_get_plan_sources)(e),Module._SPI_plan_get_cached_plan=e=>(Module._SPI_plan_get_cached_plan=wasmExports.SPI_plan_get_cached_plan)(e),Module._geterrposition=()=>(Module._geterrposition=wasmExports.geterrposition)(),Module._internalerrposition=e=>(Module._internalerrposition=wasmExports.internalerrposition)(e),Module._internalerrquery=e=>(Module._internalerrquery=wasmExports.internalerrquery)(e),Module._SPI_register_trigger_data=e=>(Module._SPI_register_trigger_data=wasmExports.SPI_register_trigger_data)(e),Module._EOH_get_flat_size=e=>(Module._EOH_get_flat_size=wasmExports.EOH_get_flat_size)(e),Module._EOH_flatten_into=(e,t,I)=>(Module._EOH_flatten_into=wasmExports.EOH_flatten_into)(e,t,I),Module._ExecFetchSlotHeapTuple=(e,t,I)=>(Module._ExecFetchSlotHeapTuple=wasmExports.ExecFetchSlotHeapTuple)(e,t,I),Module._InputFunctionCall=(e,t,I,B)=>(Module._InputFunctionCall=wasmExports.InputFunctionCall)(e,t,I,B),Module._convert_tuples_by_position=(e,t,I)=>(Module._convert_tuples_by_position=wasmExports.convert_tuples_by_position)(e,t,I),Module._SetTuplestoreDestReceiverParams=(e,t,I,B,tr,rr)=>(Module._SetTuplestoreDestReceiverParams=wasmExports.SetTuplestoreDestReceiverParams)(e,t,I,B,tr,rr),Module._detoast_external_attr=e=>(Module._detoast_external_attr=wasmExports.detoast_external_attr)(e),Module._bms_nonempty_difference=(e,t)=>(Module._bms_nonempty_difference=wasmExports.bms_nonempty_difference)(e,t),Module._table_parallelscan_estimate=(e,t)=>(Module._table_parallelscan_estimate=wasmExports.table_parallelscan_estimate)(e,t),Module._table_parallelscan_initialize=(e,t,I)=>(Module._table_parallelscan_initialize=wasmExports.table_parallelscan_initialize)(e,t,I),Module._table_beginscan_parallel=(e,t)=>(Module._table_beginscan_parallel=wasmExports.table_beginscan_parallel)(e,t),Module._BufferUsageAccumDiff=(e,t,I)=>(Module._BufferUsageAccumDiff=wasmExports.BufferUsageAccumDiff)(e,t,I),Module._WalUsageAccumDiff=(e,t,I)=>(Module._WalUsageAccumDiff=wasmExports.WalUsageAccumDiff)(e,t,I),Module._InstrUpdateTupleCount=(e,t)=>(Module._InstrUpdateTupleCount=wasmExports.InstrUpdateTupleCount)(e,t),Module._tuplesort_reset=e=>(Module._tuplesort_reset=wasmExports.tuplesort_reset)(e),Module._get_call_expr_argtype=(e,t)=>(Module._get_call_expr_argtype=wasmExports.get_call_expr_argtype)(e,t),Module._get_typtype=e=>(Module._get_typtype=wasmExports.get_typtype)(e),Module._pull_var_clause=(e,t)=>(Module._pull_var_clause=wasmExports.pull_var_clause)(e,t),Module._bms_is_subset=(e,t)=>(Module._bms_is_subset=wasmExports.bms_is_subset)(e,t),Module._bms_membership=e=>(Module._bms_membership=wasmExports.bms_membership)(e),Module._make_restrictinfo=(e,t,I,B,tr,rr,ir,lr,_r,dr)=>(Module._make_restrictinfo=wasmExports.make_restrictinfo)(e,t,I,B,tr,rr,ir,lr,_r,dr),Module._GetSysCacheHashValue=(e,t,I,B,tr)=>(Module._GetSysCacheHashValue=wasmExports.GetSysCacheHashValue)(e,t,I,B,tr),Module._tlist_member=(e,t)=>(Module._tlist_member=wasmExports.tlist_member)(e,t),Module._add_path=(e,t)=>(Module._add_path=wasmExports.add_path)(e,t),Module._contain_mutable_functions=e=>(Module._contain_mutable_functions=wasmExports.contain_mutable_functions)(e),Module._make_orclause=e=>(Module._make_orclause=wasmExports.make_orclause)(e),Module._extract_actual_clauses=(e,t)=>(Module._extract_actual_clauses=wasmExports.extract_actual_clauses)(e,t),Module._cost_sort=(e,t,I,B,tr,rr,ir,lr,_r)=>(Module._cost_sort=wasmExports.cost_sort)(e,t,I,B,tr,rr,ir,lr,_r),Module._pathkeys_contained_in=(e,t)=>(Module._pathkeys_contained_in=wasmExports.pathkeys_contained_in)(e,t),Module._change_plan_targetlist=(e,t,I)=>(Module._change_plan_targetlist=wasmExports.change_plan_targetlist)(e,t,I),Module._make_foreignscan=(e,t,I,B,tr,rr,ir,lr)=>(Module._make_foreignscan=wasmExports.make_foreignscan)(e,t,I,B,tr,rr,ir,lr),Module._list_member_ptr=(e,t)=>(Module._list_member_ptr=wasmExports.list_member_ptr)(e,t),Module._clamp_row_est=e=>(Module._clamp_row_est=wasmExports.clamp_row_est)(e),Module._standard_planner=(e,t,I,B)=>(Module._standard_planner=wasmExports.standard_planner)(e,t,I,B),Module._estimate_expression_value=(e,t)=>(Module._estimate_expression_value=wasmExports.estimate_expression_value)(e,t),Module._add_new_columns_to_pathtarget=(e,t)=>(Module._add_new_columns_to_pathtarget=wasmExports.add_new_columns_to_pathtarget)(e,t),Module._get_sortgroupref_clause_noerr=(e,t)=>(Module._get_sortgroupref_clause_noerr=wasmExports.get_sortgroupref_clause_noerr)(e,t),Module._get_agg_clause_costs=(e,t,I)=>(Module._get_agg_clause_costs=wasmExports.get_agg_clause_costs)(e,t,I),Module._grouping_is_sortable=e=>(Module._grouping_is_sortable=wasmExports.grouping_is_sortable)(e),Module._create_sort_path=(e,t,I,B,tr)=>(Module._create_sort_path=wasmExports.create_sort_path)(e,t,I,B,tr),Module._copy_pathtarget=e=>(Module._copy_pathtarget=wasmExports.copy_pathtarget)(e),Module._get_sortgrouplist_exprs=(e,t)=>(Module._get_sortgrouplist_exprs=wasmExports.get_sortgrouplist_exprs)(e,t),Module._estimate_num_groups=(e,t,I,B,tr)=>(Module._estimate_num_groups=wasmExports.estimate_num_groups)(e,t,I,B,tr),Module._cost_qual_eval=(e,t,I)=>(Module._cost_qual_eval=wasmExports.cost_qual_eval)(e,t,I),Module._plan_create_index_workers=(e,t)=>(Module._plan_create_index_workers=wasmExports.plan_create_index_workers)(e,t),Module._create_projection_path=(e,t,I,B)=>(Module._create_projection_path=wasmExports.create_projection_path)(e,t,I,B),Module._get_plan_rowmark=(e,t)=>(Module._get_plan_rowmark=wasmExports.get_plan_rowmark)(e,t),Module._find_join_rel=(e,t)=>(Module._find_join_rel=wasmExports.find_join_rel)(e,t),Module._make_canonical_pathkey=(e,t,I,B,tr)=>(Module._make_canonical_pathkey=wasmExports.make_canonical_pathkey)(e,t,I,B,tr),Module._eclass_useful_for_merging=(e,t,I)=>(Module._eclass_useful_for_merging=wasmExports.eclass_useful_for_merging)(e,t,I),Module._update_mergeclause_eclasses=(e,t)=>(Module._update_mergeclause_eclasses=wasmExports.update_mergeclause_eclasses)(e,t),Module._clauselist_selectivity=(e,t,I,B,tr)=>(Module._clauselist_selectivity=wasmExports.clauselist_selectivity)(e,t,I,B,tr),Module._join_clause_is_movable_to=(e,t)=>(Module._join_clause_is_movable_to=wasmExports.join_clause_is_movable_to)(e,t),Module._generate_implied_equalities_for_column=(e,t,I,B,tr)=>(Module._generate_implied_equalities_for_column=wasmExports.generate_implied_equalities_for_column)(e,t,I,B,tr),Module._get_tablespace_page_costs=(e,t,I)=>(Module._get_tablespace_page_costs=wasmExports.get_tablespace_page_costs)(e,t,I),Module._set_baserel_size_estimates=(e,t)=>(Module._set_baserel_size_estimates=wasmExports.set_baserel_size_estimates)(e,t),Module._add_to_flat_tlist=(e,t)=>(Module._add_to_flat_tlist=wasmExports.add_to_flat_tlist)(e,t),Module._get_baserel_parampathinfo=(e,t,I)=>(Module._get_baserel_parampathinfo=wasmExports.get_baserel_parampathinfo)(e,t,I),Module._create_foreignscan_path=(e,t,I,B,tr,rr,ir,lr,_r,dr)=>(Module._create_foreignscan_path=wasmExports.create_foreignscan_path)(e,t,I,B,tr,rr,ir,lr,_r,dr),Module._create_foreign_join_path=(e,t,I,B,tr,rr,ir,lr,_r,dr)=>(Module._create_foreign_join_path=wasmExports.create_foreign_join_path)(e,t,I,B,tr,rr,ir,lr,_r,dr),Module._create_foreign_upper_path=(e,t,I,B,tr,rr,ir,lr,_r)=>(Module._create_foreign_upper_path=wasmExports.create_foreign_upper_path)(e,t,I,B,tr,rr,ir,lr,_r),Module._adjust_limit_rows_costs=(e,t,I,B,tr)=>(Module._adjust_limit_rows_costs=wasmExports.adjust_limit_rows_costs)(e,t,I,B,tr),Module._SearchSysCacheAttName=(e,t)=>(Module._SearchSysCacheAttName=wasmExports.SearchSysCacheAttName)(e,t),Module._get_translated_update_targetlist=(e,t,I,B)=>(Module._get_translated_update_targetlist=wasmExports.get_translated_update_targetlist)(e,t,I,B),Module._add_row_identity_var=(e,t,I,B)=>(Module._add_row_identity_var=wasmExports.add_row_identity_var)(e,t,I,B),Module._get_rel_all_updated_cols=(e,t)=>(Module._get_rel_all_updated_cols=wasmExports.get_rel_all_updated_cols)(e,t),Module._list_append_unique_ptr=(e,t)=>(Module._list_append_unique_ptr=wasmExports.list_append_unique_ptr)(e,t),Module._palloc_extended=(e,t)=>(Module._palloc_extended=wasmExports.palloc_extended)(e,t),Module._pg_reg_getinitialstate=e=>(Module._pg_reg_getinitialstate=wasmExports.pg_reg_getinitialstate)(e),Module._pg_reg_getfinalstate=e=>(Module._pg_reg_getfinalstate=wasmExports.pg_reg_getfinalstate)(e),Module._pg_reg_getnumoutarcs=(e,t)=>(Module._pg_reg_getnumoutarcs=wasmExports.pg_reg_getnumoutarcs)(e,t),Module._pg_reg_getoutarcs=(e,t,I,B)=>(Module._pg_reg_getoutarcs=wasmExports.pg_reg_getoutarcs)(e,t,I,B),Module._pg_reg_getnumcolors=e=>(Module._pg_reg_getnumcolors=wasmExports.pg_reg_getnumcolors)(e),Module._pg_reg_colorisbegin=(e,t)=>(Module._pg_reg_colorisbegin=wasmExports.pg_reg_colorisbegin)(e,t),Module._pg_reg_colorisend=(e,t)=>(Module._pg_reg_colorisend=wasmExports.pg_reg_colorisend)(e,t),Module._pg_reg_getnumcharacters=(e,t)=>(Module._pg_reg_getnumcharacters=wasmExports.pg_reg_getnumcharacters)(e,t),Module._pg_reg_getcharacters=(e,t,I,B)=>(Module._pg_reg_getcharacters=wasmExports.pg_reg_getcharacters)(e,t,I,B),Module._toupper=e=>(Module._toupper=wasmExports.toupper)(e),Module._pg_initdb=()=>(Module._pg_initdb=wasmExports.pg_initdb)(),Module._pg_initdb_main=()=>(Module._pg_initdb_main=wasmExports.pg_initdb_main)(),Module.___cxa_throw=(e,t,I)=>(Module.___cxa_throw=wasmExports.__cxa_throw)(e,t,I),Module._main_repl=()=>(Module._main_repl=wasmExports.main_repl)(),Module._main=(e,t)=>(Module._main=wasmExports.__main_argc_argv)(e,t),Module._setenv=(e,t,I)=>(Module._setenv=wasmExports.setenv)(e,t,I),Module._pg_repl_raf=()=>(Module._pg_repl_raf=wasmExports.pg_repl_raf)(),Module._GetForeignDataWrapper=e=>(Module._GetForeignDataWrapper=wasmExports.GetForeignDataWrapper)(e),Module._GetForeignServer=e=>(Module._GetForeignServer=wasmExports.GetForeignServer)(e),Module._GetForeignServerExtended=(e,t)=>(Module._GetForeignServerExtended=wasmExports.GetForeignServerExtended)(e,t),Module._GetForeignServerByName=(e,t)=>(Module._GetForeignServerByName=wasmExports.GetForeignServerByName)(e,t),Module._GetUserMapping=(e,t)=>(Module._GetUserMapping=wasmExports.GetUserMapping)(e,t),Module._GetForeignTable=e=>(Module._GetForeignTable=wasmExports.GetForeignTable)(e),Module._GetForeignColumnOptions=(e,t)=>(Module._GetForeignColumnOptions=wasmExports.GetForeignColumnOptions)(e,t),Module._initClosestMatch=(e,t,I)=>(Module._initClosestMatch=wasmExports.initClosestMatch)(e,t,I),Module._updateClosestMatch=(e,t)=>(Module._updateClosestMatch=wasmExports.updateClosestMatch)(e,t),Module._getClosestMatch=e=>(Module._getClosestMatch=wasmExports.getClosestMatch)(e),Module._GetExistingLocalJoinPath=e=>(Module._GetExistingLocalJoinPath=wasmExports.GetExistingLocalJoinPath)(e),Module._BaseBackupAddTarget=(e,t,I)=>(Module._BaseBackupAddTarget=wasmExports.BaseBackupAddTarget)(e,t,I),Module._bbsink_forward_begin_backup=e=>(Module._bbsink_forward_begin_backup=wasmExports.bbsink_forward_begin_backup)(e),Module._bbsink_forward_archive_contents=(e,t)=>(Module._bbsink_forward_archive_contents=wasmExports.bbsink_forward_archive_contents)(e,t),Module._bbsink_forward_end_archive=e=>(Module._bbsink_forward_end_archive=wasmExports.bbsink_forward_end_archive)(e),Module._bbsink_forward_begin_archive=(e,t)=>(Module._bbsink_forward_begin_archive=wasmExports.bbsink_forward_begin_archive)(e,t),Module._bbsink_forward_begin_manifest=e=>(Module._bbsink_forward_begin_manifest=wasmExports.bbsink_forward_begin_manifest)(e),Module._bbsink_forward_manifest_contents=(e,t)=>(Module._bbsink_forward_manifest_contents=wasmExports.bbsink_forward_manifest_contents)(e,t),Module._bbsink_forward_end_manifest=e=>(Module._bbsink_forward_end_manifest=wasmExports.bbsink_forward_end_manifest)(e),Module._bbsink_forward_end_backup=(e,t,I)=>(Module._bbsink_forward_end_backup=wasmExports.bbsink_forward_end_backup)(e,t,I),Module._bbsink_forward_cleanup=e=>(Module._bbsink_forward_cleanup=wasmExports.bbsink_forward_cleanup)(e),Module._ResourceOwnerCreate=(e,t)=>(Module._ResourceOwnerCreate=wasmExports.ResourceOwnerCreate)(e,t),Module._escape_json=(e,t)=>(Module._escape_json=wasmExports.escape_json)(e,t),Module._exprIsLengthCoercion=(e,t)=>(Module._exprIsLengthCoercion=wasmExports.exprIsLengthCoercion)(e,t),Module._tbm_add_tuples=(e,t,I,B)=>(Module._tbm_add_tuples=wasmExports.tbm_add_tuples)(e,t,I,B),Module._appendStringInfoStringQuoted=(e,t,I)=>(Module._appendStringInfoStringQuoted=wasmExports.appendStringInfoStringQuoted)(e,t,I),Module._list_make5_impl=(e,t,I,B,tr,rr)=>(Module._list_make5_impl=wasmExports.list_make5_impl)(e,t,I,B,tr,rr),Module._list_delete=(e,t)=>(Module._list_delete=wasmExports.list_delete)(e,t),Module._CleanQuerytext=(e,t,I)=>(Module._CleanQuerytext=wasmExports.CleanQuerytext)(e,t,I),Module._EnableQueryId=()=>(Module._EnableQueryId=wasmExports.EnableQueryId)(),Module._get_rel_type_id=e=>(Module._get_rel_type_id=wasmExports.get_rel_type_id)(e),Module._set_config_option=(e,t,I,B,tr,rr,ir,lr)=>(Module._set_config_option=wasmExports.set_config_option)(e,t,I,B,tr,rr,ir,lr),Module._NewGUCNestLevel=()=>(Module._NewGUCNestLevel=wasmExports.NewGUCNestLevel)(),Module._AtEOXact_GUC=(e,t)=>(Module._AtEOXact_GUC=wasmExports.AtEOXact_GUC)(e,t),Module._parse_int=(e,t,I,B)=>(Module._parse_int=wasmExports.parse_int)(e,t,I,B),Module._strtod=(e,t)=>(Module._strtod=wasmExports.strtod)(e,t),Module._parse_real=(e,t,I,B)=>(Module._parse_real=wasmExports.parse_real)(e,t,I,B),Module._DefineCustomBoolVariable=(e,t,I,B,tr,rr,ir,lr,_r,dr)=>(Module._DefineCustomBoolVariable=wasmExports.DefineCustomBoolVariable)(e,t,I,B,tr,rr,ir,lr,_r,dr),Module._DefineCustomIntVariable=(e,t,I,B,tr,rr,ir,lr,_r,dr,fr,wr)=>(Module._DefineCustomIntVariable=wasmExports.DefineCustomIntVariable)(e,t,I,B,tr,rr,ir,lr,_r,dr,fr,wr),Module._DefineCustomRealVariable=(e,t,I,B,tr,rr,ir,lr,_r,dr,fr,wr)=>(Module._DefineCustomRealVariable=wasmExports.DefineCustomRealVariable)(e,t,I,B,tr,rr,ir,lr,_r,dr,fr,wr),Module._DefineCustomStringVariable=(e,t,I,B,tr,rr,ir,lr,_r,dr)=>(Module._DefineCustomStringVariable=wasmExports.DefineCustomStringVariable)(e,t,I,B,tr,rr,ir,lr,_r,dr),Module._DefineCustomEnumVariable=(e,t,I,B,tr,rr,ir,lr,_r,dr,fr)=>(Module._DefineCustomEnumVariable=wasmExports.DefineCustomEnumVariable)(e,t,I,B,tr,rr,ir,lr,_r,dr,fr),Module._MarkGUCPrefixReserved=e=>(Module._MarkGUCPrefixReserved=wasmExports.MarkGUCPrefixReserved)(e),Module._strcspn=(e,t)=>(Module._strcspn=wasmExports.strcspn)(e,t),Module._BlockSampler_Init=(e,t,I,B)=>(Module._BlockSampler_Init=wasmExports.BlockSampler_Init)(e,t,I,B),Module._sampler_random_init_state=(e,t)=>(Module._sampler_random_init_state=wasmExports.sampler_random_init_state)(e,t),Module._BlockSampler_HasMore=e=>(Module._BlockSampler_HasMore=wasmExports.BlockSampler_HasMore)(e),Module._BlockSampler_Next=e=>(Module._BlockSampler_Next=wasmExports.BlockSampler_Next)(e),Module._sampler_random_fract=e=>(Module._sampler_random_fract=wasmExports.sampler_random_fract)(e),Module._reservoir_init_selection_state=(e,t)=>(Module._reservoir_init_selection_state=wasmExports.reservoir_init_selection_state)(e,t),Module._reservoir_get_next_S=(e,t,I)=>(Module._reservoir_get_next_S=wasmExports.reservoir_get_next_S)(e,t,I),Module._canonicalize_path=e=>(Module._canonicalize_path=wasmExports.canonicalize_path)(e),Module.__bt_mkscankey=(e,t)=>(Module.__bt_mkscankey=wasmExports._bt_mkscankey)(e,t),Module._nocache_index_getattr=(e,t,I)=>(Module._nocache_index_getattr=wasmExports.nocache_index_getattr)(e,t,I),Module._tuplesort_estimate_shared=e=>(Module._tuplesort_estimate_shared=wasmExports.tuplesort_estimate_shared)(e),Module._tuplesort_initialize_shared=(e,t,I)=>(Module._tuplesort_initialize_shared=wasmExports.tuplesort_initialize_shared)(e,t,I),Module._tuplesort_attach_shared=(e,t)=>(Module._tuplesort_attach_shared=wasmExports.tuplesort_attach_shared)(e,t),Module._GetCurrentTransactionNestLevel=()=>(Module._GetCurrentTransactionNestLevel=wasmExports.GetCurrentTransactionNestLevel)(),Module._in_error_recursion_trouble=()=>(Module._in_error_recursion_trouble=wasmExports.in_error_recursion_trouble)(),Module._strrchr=(e,t)=>(Module._strrchr=wasmExports.strrchr)(e,t),Module._errhidestmt=e=>(Module._errhidestmt=wasmExports.errhidestmt)(e),Module._err_generic_string=(e,t)=>(Module._err_generic_string=wasmExports.err_generic_string)(e,t),Module._getinternalerrposition=()=>(Module._getinternalerrposition=wasmExports.getinternalerrposition)(),Module._GetErrorContextStack=()=>(Module._GetErrorContextStack=wasmExports.GetErrorContextStack)(),Module._SplitIdentifierString=(e,t,I)=>(Module._SplitIdentifierString=wasmExports.SplitIdentifierString)(e,t,I),Module._appendStringInfoSpaces=(e,t)=>(Module._appendStringInfoSpaces=wasmExports.appendStringInfoSpaces)(e,t),Module._unpack_sql_state=e=>(Module._unpack_sql_state=wasmExports.unpack_sql_state)(e),Module._CreateTupleDescCopyConstr=e=>(Module._CreateTupleDescCopyConstr=wasmExports.CreateTupleDescCopyConstr)(e),Module._CachedPlanAllowsSimpleValidityCheck=(e,t,I)=>(Module._CachedPlanAllowsSimpleValidityCheck=wasmExports.CachedPlanAllowsSimpleValidityCheck)(e,t,I),Module._CachedPlanIsSimplyValid=(e,t,I)=>(Module._CachedPlanIsSimplyValid=wasmExports.CachedPlanIsSimplyValid)(e,t,I),Module._GetCachedExpression=e=>(Module._GetCachedExpression=wasmExports.GetCachedExpression)(e),Module._FreeCachedExpression=e=>(Module._FreeCachedExpression=wasmExports.FreeCachedExpression)(e),Module._MemoryContextDeleteChildren=e=>(Module._MemoryContextDeleteChildren=wasmExports.MemoryContextDeleteChildren)(e),Module._is_publishable_relation=e=>(Module._is_publishable_relation=wasmExports.is_publishable_relation)(e),Module._GetRelationPublications=e=>(Module._GetRelationPublications=wasmExports.GetRelationPublications)(e),Module._GetSchemaPublications=e=>(Module._GetSchemaPublications=wasmExports.GetSchemaPublications)(e),Module._index_getprocid=(e,t,I)=>(Module._index_getprocid=wasmExports.index_getprocid)(e,t,I),Module._get_rel_relispartition=e=>(Module._get_rel_relispartition=wasmExports.get_rel_relispartition)(e),Module._get_func_namespace=e=>(Module._get_func_namespace=wasmExports.get_func_namespace)(e),Module._get_typsubscript=(e,t)=>(Module._get_typsubscript=wasmExports.get_typsubscript)(e,t),Module._get_namespace_name_or_temp=e=>(Module._get_namespace_name_or_temp=wasmExports.get_namespace_name_or_temp)(e),Module._texteq=e=>(Module._texteq=wasmExports.texteq)(e),Module._GetUserIdAndSecContext=(e,t)=>(Module._GetUserIdAndSecContext=wasmExports.GetUserIdAndSecContext)(e,t),Module._SetUserIdAndSecContext=(e,t)=>(Module._SetUserIdAndSecContext=wasmExports.SetUserIdAndSecContext)(e,t),Module._DirectFunctionCall5Coll=(e,t,I,B,tr,rr,ir)=>(Module._DirectFunctionCall5Coll=wasmExports.DirectFunctionCall5Coll)(e,t,I,B,tr,rr,ir),Module._CallerFInfoFunctionCall2=(e,t,I,B,tr)=>(Module._CallerFInfoFunctionCall2=wasmExports.CallerFInfoFunctionCall2)(e,t,I,B,tr),Module._FunctionCall0Coll=(e,t)=>(Module._FunctionCall0Coll=wasmExports.FunctionCall0Coll)(e,t),Module._OutputFunctionCall=(e,t)=>(Module._OutputFunctionCall=wasmExports.OutputFunctionCall)(e,t),Module._get_fn_expr_rettype=e=>(Module._get_fn_expr_rettype=wasmExports.get_fn_expr_rettype)(e),Module._has_fn_opclass_options=e=>(Module._has_fn_opclass_options=wasmExports.has_fn_opclass_options)(e),Module._get_fn_opclass_options=e=>(Module._get_fn_opclass_options=wasmExports.get_fn_opclass_options)(e),Module._CheckFunctionValidatorAccess=(e,t)=>(Module._CheckFunctionValidatorAccess=wasmExports.CheckFunctionValidatorAccess)(e,t),Module._resolve_polymorphic_argtypes=(e,t,I,B)=>(Module._resolve_polymorphic_argtypes=wasmExports.resolve_polymorphic_argtypes)(e,t,I,B),Module._get_func_arg_info=(e,t,I,B)=>(Module._get_func_arg_info=wasmExports.get_func_arg_info)(e,t,I,B),Module._dlsym=(e,t)=>(Module._dlsym=wasmExports.dlsym)(e,t),Module._dlopen=(e,t)=>(Module._dlopen=wasmExports.dlopen)(e,t),Module._dlerror=()=>(Module._dlerror=wasmExports.dlerror)(),Module._dlclose=e=>(Module._dlclose=wasmExports.dlclose)(e),Module._find_rendezvous_variable=e=>(Module._find_rendezvous_variable=wasmExports.find_rendezvous_variable)(e),Module._fscanf=(e,t,I)=>(Module._fscanf=wasmExports.fscanf)(e,t,I),Module._strlcat=(e,t,I)=>(Module._strlcat=wasmExports.strlcat)(e,t,I),Module._pg_bindtextdomain=e=>(Module._pg_bindtextdomain=wasmExports.pg_bindtextdomain)(e),Module._pg_do_encoding_conversion=(e,t,I,B)=>(Module._pg_do_encoding_conversion=wasmExports.pg_do_encoding_conversion)(e,t,I,B),Module._report_invalid_encoding=(e,t,I)=>(Module._report_invalid_encoding=wasmExports.report_invalid_encoding)(e,t,I),Module._pg_encoding_to_char_private=e=>(Module._pg_encoding_to_char_private=wasmExports.pg_encoding_to_char_private)(e),Module._MemoryContextAllocHuge=(e,t)=>(Module._MemoryContextAllocHuge=wasmExports.MemoryContextAllocHuge)(e,t),Module._namein=e=>(Module._namein=wasmExports.namein)(e),Module._pg_char_to_encoding_private=e=>(Module._pg_char_to_encoding_private=wasmExports.pg_char_to_encoding_private)(e),Module._pg_encoding_max_length=e=>(Module._pg_encoding_max_length=wasmExports.pg_encoding_max_length)(e),Module._pg_server_to_any=(e,t,I)=>(Module._pg_server_to_any=wasmExports.pg_server_to_any)(e,t,I),Module._pg_utf_mblen=e=>(Module._pg_utf_mblen=wasmExports.pg_utf_mblen)(e),Module._pg_wchar2mb_with_len=(e,t,I)=>(Module._pg_wchar2mb_with_len=wasmExports.pg_wchar2mb_with_len)(e,t,I),Module._pg_encoding_mblen=(e,t)=>(Module._pg_encoding_mblen=wasmExports.pg_encoding_mblen)(e,t),Module._check_encoding_conversion_args=(e,t,I,B,tr)=>(Module._check_encoding_conversion_args=wasmExports.check_encoding_conversion_args)(e,t,I,B,tr),Module._report_untranslatable_char=(e,t,I,B)=>(Module._report_untranslatable_char=wasmExports.report_untranslatable_char)(e,t,I,B),Module._local2local=(e,t,I,B,tr,rr,ir)=>(Module._local2local=wasmExports.local2local)(e,t,I,B,tr,rr,ir),Module._latin2mic=(e,t,I,B,tr,rr)=>(Module._latin2mic=wasmExports.latin2mic)(e,t,I,B,tr,rr),Module._mic2latin=(e,t,I,B,tr,rr)=>(Module._mic2latin=wasmExports.mic2latin)(e,t,I,B,tr,rr),Module._latin2mic_with_table=(e,t,I,B,tr,rr,ir)=>(Module._latin2mic_with_table=wasmExports.latin2mic_with_table)(e,t,I,B,tr,rr,ir),Module._mic2latin_with_table=(e,t,I,B,tr,rr,ir)=>(Module._mic2latin_with_table=wasmExports.mic2latin_with_table)(e,t,I,B,tr,rr,ir),Module._pg_encoding_verifymbchar=(e,t,I)=>(Module._pg_encoding_verifymbchar=wasmExports.pg_encoding_verifymbchar)(e,t,I),Module._float_overflow_error=()=>(Module._float_overflow_error=wasmExports.float_overflow_error)(),Module._float_underflow_error=()=>(Module._float_underflow_error=wasmExports.float_underflow_error)(),Module._float4in_internal=(e,t,I,B,tr)=>(Module._float4in_internal=wasmExports.float4in_internal)(e,t,I,B,tr),Module._strtof=(e,t)=>(Module._strtof=wasmExports.strtof)(e,t),Module._float_to_shortest_decimal_buf=(e,t)=>(Module._float_to_shortest_decimal_buf=wasmExports.float_to_shortest_decimal_buf)(e,t),Module._float8in_internal=(e,t,I,B,tr)=>(Module._float8in_internal=wasmExports.float8in_internal)(e,t,I,B,tr),Module._float8out_internal=e=>(Module._float8out_internal=wasmExports.float8out_internal)(e),Module._btfloat4cmp=e=>(Module._btfloat4cmp=wasmExports.btfloat4cmp)(e),Module._btfloat8cmp=e=>(Module._btfloat8cmp=wasmExports.btfloat8cmp)(e),Module._pow=(e,t)=>(Module._pow=wasmExports.pow)(e,t),Module._log10=e=>(Module._log10=wasmExports.log10)(e),Module._acos=e=>(Module._acos=wasmExports.acos)(e),Module._asin=e=>(Module._asin=wasmExports.asin)(e),Module._cos=e=>(Module._cos=wasmExports.cos)(e),Module._sin=e=>(Module._sin=wasmExports.sin)(e),Module._fmod=(e,t)=>(Module._fmod=wasmExports.fmod)(e,t),Module._construct_array=(e,t,I,B,tr,rr)=>(Module._construct_array=wasmExports.construct_array)(e,t,I,B,tr,rr),Module._try_relation_open=(e,t)=>(Module._try_relation_open=wasmExports.try_relation_open)(e,t),Module._forkname_to_number=e=>(Module._forkname_to_number=wasmExports.forkname_to_number)(e),Module._numeric_lt=e=>(Module._numeric_lt=wasmExports.numeric_lt)(e),Module._int64_to_numeric=e=>(Module._int64_to_numeric=wasmExports.int64_to_numeric)(e),Module._numeric_sub=e=>(Module._numeric_sub=wasmExports.numeric_sub)(e),Module._numeric_ge=e=>(Module._numeric_ge=wasmExports.numeric_ge)(e),Module._inet_in=e=>(Module._inet_in=wasmExports.inet_in)(e),Module._format_operator=e=>(Module._format_operator=wasmExports.format_operator)(e),Module._RelationIsVisible=e=>(Module._RelationIsVisible=wasmExports.RelationIsVisible)(e),Module._pg_get_indexdef_columns_extended=(e,t)=>(Module._pg_get_indexdef_columns_extended=wasmExports.pg_get_indexdef_columns_extended)(e,t),Module._accumArrayResult=(e,t,I,B,tr)=>(Module._accumArrayResult=wasmExports.accumArrayResult)(e,t,I,B,tr),Module._makeArrayResult=(e,t)=>(Module._makeArrayResult=wasmExports.makeArrayResult)(e,t),Module._init_local_reloptions=(e,t)=>(Module._init_local_reloptions=wasmExports.init_local_reloptions)(e,t),Module._add_local_int_reloption=(e,t,I,B,tr,rr,ir)=>(Module._add_local_int_reloption=wasmExports.add_local_int_reloption)(e,t,I,B,tr,rr,ir),Module._pg_inet_net_ntop=(e,t,I,B,tr)=>(Module._pg_inet_net_ntop=wasmExports.pg_inet_net_ntop)(e,t,I,B,tr),Module._network_cmp=e=>(Module._network_cmp=wasmExports.network_cmp)(e),Module._convert_network_to_scalar=(e,t,I)=>(Module._convert_network_to_scalar=wasmExports.convert_network_to_scalar)(e,t,I),Module._JsonbValueToJsonb=e=>(Module._JsonbValueToJsonb=wasmExports.JsonbValueToJsonb)(e),Module._pushJsonbValue=(e,t,I)=>(Module._pushJsonbValue=wasmExports.pushJsonbValue)(e,t,I),Module._numeric_cmp=e=>(Module._numeric_cmp=wasmExports.numeric_cmp)(e),Module._timetz_cmp=e=>(Module._timetz_cmp=wasmExports.timetz_cmp)(e),Module._date_cmp=e=>(Module._date_cmp=wasmExports.date_cmp)(e),Module._time_cmp=e=>(Module._time_cmp=wasmExports.time_cmp)(e),Module._timestamp_cmp=e=>(Module._timestamp_cmp=wasmExports.timestamp_cmp)(e),Module._domain_check=(e,t,I,B,tr)=>(Module._domain_check=wasmExports.domain_check)(e,t,I,B,tr),Module._initArrayResult=(e,t,I)=>(Module._initArrayResult=wasmExports.initArrayResult)(e,t,I),Module._path_is_prefix_of_path=(e,t)=>(Module._path_is_prefix_of_path=wasmExports.path_is_prefix_of_path)(e,t),Module._path_is_relative_and_below_cwd=e=>(Module._path_is_relative_and_below_cwd=wasmExports.path_is_relative_and_below_cwd)(e),Module._ArrayGetIntegerTypmods=(e,t)=>(Module._ArrayGetIntegerTypmods=wasmExports.ArrayGetIntegerTypmods)(e,t),Module._bpchareq=e=>(Module._bpchareq=wasmExports.bpchareq)(e),Module._varstr_cmp=(e,t,I,B,tr)=>(Module._varstr_cmp=wasmExports.varstr_cmp)(e,t,I,B,tr),Module._bpcharlt=e=>(Module._bpcharlt=wasmExports.bpcharlt)(e),Module._bpcharle=e=>(Module._bpcharle=wasmExports.bpcharle)(e),Module._bpchargt=e=>(Module._bpchargt=wasmExports.bpchargt)(e),Module._bpcharge=e=>(Module._bpcharge=wasmExports.bpcharge)(e),Module._bpcharcmp=e=>(Module._bpcharcmp=wasmExports.bpcharcmp)(e),Module._current_query=e=>(Module._current_query=wasmExports.current_query)(e),Module._str_tolower=(e,t,I)=>(Module._str_tolower=wasmExports.str_tolower)(e,t,I),Module._TransferExpandedObject=(e,t)=>(Module._TransferExpandedObject=wasmExports.TransferExpandedObject)(e,t),Module._macaddr_cmp=e=>(Module._macaddr_cmp=wasmExports.macaddr_cmp)(e),Module._macaddr_lt=e=>(Module._macaddr_lt=wasmExports.macaddr_lt)(e),Module._macaddr_le=e=>(Module._macaddr_le=wasmExports.macaddr_le)(e),Module._macaddr_eq=e=>(Module._macaddr_eq=wasmExports.macaddr_eq)(e),Module._macaddr_ge=e=>(Module._macaddr_ge=wasmExports.macaddr_ge)(e),Module._macaddr_gt=e=>(Module._macaddr_gt=wasmExports.macaddr_gt)(e),Module._quote_ident=e=>(Module._quote_ident=wasmExports.quote_ident)(e),Module._timestamp_in=e=>(Module._timestamp_in=wasmExports.timestamp_in)(e),Module._ParseDateTime=(e,t,I,B,tr,rr,ir)=>(Module._ParseDateTime=wasmExports.ParseDateTime)(e,t,I,B,tr,rr,ir),Module._DecodeDateTime=(e,t,I,B,tr,rr,ir,lr)=>(Module._DecodeDateTime=wasmExports.DecodeDateTime)(e,t,I,B,tr,rr,ir,lr),Module.___multi3=(e,t,I,B,tr)=>(Module.___multi3=wasmExports.__multi3)(e,t,I,B,tr),Module._timestamptz_in=e=>(Module._timestamptz_in=wasmExports.timestamptz_in)(e),Module._timestamp_eq=e=>(Module._timestamp_eq=wasmExports.timestamp_eq)(e),Module._timestamp_lt=e=>(Module._timestamp_lt=wasmExports.timestamp_lt)(e),Module._timestamp_gt=e=>(Module._timestamp_gt=wasmExports.timestamp_gt)(e),Module._timestamp_le=e=>(Module._timestamp_le=wasmExports.timestamp_le)(e),Module._timestamp_ge=e=>(Module._timestamp_ge=wasmExports.timestamp_ge)(e),Module._interval_eq=e=>(Module._interval_eq=wasmExports.interval_eq)(e),Module._interval_lt=e=>(Module._interval_lt=wasmExports.interval_lt)(e),Module._interval_gt=e=>(Module._interval_gt=wasmExports.interval_gt)(e),Module._interval_le=e=>(Module._interval_le=wasmExports.interval_le)(e),Module._interval_ge=e=>(Module._interval_ge=wasmExports.interval_ge)(e),Module._interval_cmp=e=>(Module._interval_cmp=wasmExports.interval_cmp)(e),Module._timestamp_mi=e=>(Module._timestamp_mi=wasmExports.timestamp_mi)(e),Module._interval_um=e=>(Module._interval_um=wasmExports.interval_um)(e),Module._interval_mi=e=>(Module._interval_mi=wasmExports.interval_mi)(e),Module._IsValidJsonNumber=(e,t)=>(Module._IsValidJsonNumber=wasmExports.IsValidJsonNumber)(e,t),Module._btnamecmp=e=>(Module._btnamecmp=wasmExports.btnamecmp)(e),Module._strncpy=(e,t,I)=>(Module._strncpy=wasmExports.strncpy)(e,t,I),Module._expand_array=(e,t,I)=>(Module._expand_array=wasmExports.expand_array)(e,t,I),Module._pg_get_encoding_from_locale=(e,t)=>(Module._pg_get_encoding_from_locale=wasmExports.pg_get_encoding_from_locale)(e,t),Module._localtime=e=>(Module._localtime=wasmExports.localtime)(e),Module._strftime=(e,t,I,B)=>(Module._strftime=wasmExports.strftime)(e,t,I,B),Module._numeric_is_nan=e=>(Module._numeric_is_nan=wasmExports.numeric_is_nan)(e),Module._numeric_eq=e=>(Module._numeric_eq=wasmExports.numeric_eq)(e),Module._numeric_gt=e=>(Module._numeric_gt=wasmExports.numeric_gt)(e),Module._numeric_le=e=>(Module._numeric_le=wasmExports.numeric_le)(e),Module._numeric_div=e=>(Module._numeric_div=wasmExports.numeric_div)(e),Module._numeric_float8_no_overflow=e=>(Module._numeric_float8_no_overflow=wasmExports.numeric_float8_no_overflow)(e),Module._numeric_float4=e=>(Module._numeric_float4=wasmExports.numeric_float4)(e),Module._date_eq=e=>(Module._date_eq=wasmExports.date_eq)(e),Module._date_lt=e=>(Module._date_lt=wasmExports.date_lt)(e),Module._date_le=e=>(Module._date_le=wasmExports.date_le)(e),Module._date_gt=e=>(Module._date_gt=wasmExports.date_gt)(e),Module._date_ge=e=>(Module._date_ge=wasmExports.date_ge)(e),Module._date_mi=e=>(Module._date_mi=wasmExports.date_mi)(e),Module._time_eq=e=>(Module._time_eq=wasmExports.time_eq)(e),Module._time_lt=e=>(Module._time_lt=wasmExports.time_lt)(e),Module._time_le=e=>(Module._time_le=wasmExports.time_le)(e),Module._time_gt=e=>(Module._time_gt=wasmExports.time_gt)(e),Module._time_ge=e=>(Module._time_ge=wasmExports.time_ge)(e),Module._time_mi_time=e=>(Module._time_mi_time=wasmExports.time_mi_time)(e),Module._get_extension_oid=(e,t)=>(Module._get_extension_oid=wasmExports.get_extension_oid)(e,t),Module._pg_ltoa=(e,t)=>(Module._pg_ltoa=wasmExports.pg_ltoa)(e,t),Module._varbit_in=e=>(Module._varbit_in=wasmExports.varbit_in)(e),Module._biteq=e=>(Module._biteq=wasmExports.biteq)(e),Module._bitlt=e=>(Module._bitlt=wasmExports.bitlt)(e),Module._bitle=e=>(Module._bitle=wasmExports.bitle)(e),Module._bitgt=e=>(Module._bitgt=wasmExports.bitgt)(e),Module._bitge=e=>(Module._bitge=wasmExports.bitge)(e),Module._bitcmp=e=>(Module._bitcmp=wasmExports.bitcmp)(e),Module._tidin=e=>(Module._tidin=wasmExports.tidin)(e),Module._tidout=e=>(Module._tidout=wasmExports.tidout)(e),Module._cash_cmp=e=>(Module._cash_cmp=wasmExports.cash_cmp)(e),Module._arraycontsel=e=>(Module._arraycontsel=wasmExports.arraycontsel)(e),Module._arraycontjoinsel=e=>(Module._arraycontjoinsel=wasmExports.arraycontjoinsel)(e),Module._text_lt=e=>(Module._text_lt=wasmExports.text_lt)(e),Module._text_le=e=>(Module._text_le=wasmExports.text_le)(e),Module._text_gt=e=>(Module._text_gt=wasmExports.text_gt)(e),Module._text_ge=e=>(Module._text_ge=wasmExports.text_ge)(e),Module._bttextcmp=e=>(Module._bttextcmp=wasmExports.bttextcmp)(e),Module._byteaeq=e=>(Module._byteaeq=wasmExports.byteaeq)(e),Module._bytealt=e=>(Module._bytealt=wasmExports.bytealt)(e),Module._byteale=e=>(Module._byteale=wasmExports.byteale)(e),Module._byteagt=e=>(Module._byteagt=wasmExports.byteagt)(e),Module._byteage=e=>(Module._byteage=wasmExports.byteage)(e),Module._byteacmp=e=>(Module._byteacmp=wasmExports.byteacmp)(e),Module._to_hex32=e=>(Module._to_hex32=wasmExports.to_hex32)(e),Module._varstr_levenshtein=(e,t,I,B,tr,rr,ir,lr)=>(Module._varstr_levenshtein=wasmExports.varstr_levenshtein)(e,t,I,B,tr,rr,ir,lr),Module._utf8_to_unicode=e=>(Module._utf8_to_unicode=wasmExports.utf8_to_unicode)(e),Module._format_type_extended=(e,t,I)=>(Module._format_type_extended=wasmExports.format_type_extended)(e,t,I),Module._array_create_iterator=(e,t,I)=>(Module._array_create_iterator=wasmExports.array_create_iterator)(e,t,I),Module._array_iterate=(e,t,I)=>(Module._array_iterate=wasmExports.array_iterate)(e,t,I),Module._make_expanded_record_from_typeid=(e,t,I)=>(Module._make_expanded_record_from_typeid=wasmExports.make_expanded_record_from_typeid)(e,t,I),Module._make_expanded_record_from_tupdesc=(e,t)=>(Module._make_expanded_record_from_tupdesc=wasmExports.make_expanded_record_from_tupdesc)(e,t),Module._make_expanded_record_from_exprecord=(e,t)=>(Module._make_expanded_record_from_exprecord=wasmExports.make_expanded_record_from_exprecord)(e,t),Module._expanded_record_set_tuple=(e,t,I,B)=>(Module._expanded_record_set_tuple=wasmExports.expanded_record_set_tuple)(e,t,I,B),Module._expanded_record_get_tuple=e=>(Module._expanded_record_get_tuple=wasmExports.expanded_record_get_tuple)(e),Module._deconstruct_expanded_record=e=>(Module._deconstruct_expanded_record=wasmExports.deconstruct_expanded_record)(e),Module._expanded_record_lookup_field=(e,t,I)=>(Module._expanded_record_lookup_field=wasmExports.expanded_record_lookup_field)(e,t,I),Module._expanded_record_set_field_internal=(e,t,I,B,tr,rr)=>(Module._expanded_record_set_field_internal=wasmExports.expanded_record_set_field_internal)(e,t,I,B,tr,rr),Module._expanded_record_set_fields=(e,t,I,B)=>(Module._expanded_record_set_fields=wasmExports.expanded_record_set_fields)(e,t,I,B),Module._macaddr8_cmp=e=>(Module._macaddr8_cmp=wasmExports.macaddr8_cmp)(e),Module._macaddr8_lt=e=>(Module._macaddr8_lt=wasmExports.macaddr8_lt)(e),Module._macaddr8_le=e=>(Module._macaddr8_le=wasmExports.macaddr8_le)(e),Module._macaddr8_eq=e=>(Module._macaddr8_eq=wasmExports.macaddr8_eq)(e),Module._macaddr8_ge=e=>(Module._macaddr8_ge=wasmExports.macaddr8_ge)(e),Module._macaddr8_gt=e=>(Module._macaddr8_gt=wasmExports.macaddr8_gt)(e),Module._enum_lt=e=>(Module._enum_lt=wasmExports.enum_lt)(e),Module._enum_le=e=>(Module._enum_le=wasmExports.enum_le)(e),Module._enum_ge=e=>(Module._enum_ge=wasmExports.enum_ge)(e),Module._enum_gt=e=>(Module._enum_gt=wasmExports.enum_gt)(e),Module._enum_cmp=e=>(Module._enum_cmp=wasmExports.enum_cmp)(e),Module._uuid_in=e=>(Module._uuid_in=wasmExports.uuid_in)(e),Module._uuid_out=e=>(Module._uuid_out=wasmExports.uuid_out)(e),Module._uuid_cmp=e=>(Module._uuid_cmp=wasmExports.uuid_cmp)(e),Module._gen_random_uuid=e=>(Module._gen_random_uuid=wasmExports.gen_random_uuid)(e),Module._generic_restriction_selectivity=(e,t,I,B,tr,rr)=>(Module._generic_restriction_selectivity=wasmExports.generic_restriction_selectivity)(e,t,I,B,tr,rr),Module._genericcostestimate=(e,t,I,B)=>(Module._genericcostestimate=wasmExports.genericcostestimate)(e,t,I,B),Module._pg_xml_init=e=>(Module._pg_xml_init=wasmExports.pg_xml_init)(e),Module._xmlInitParser=()=>(Module._xmlInitParser=wasmExports.xmlInitParser)(),Module._xml_ereport=(e,t,I,B)=>(Module._xml_ereport=wasmExports.xml_ereport)(e,t,I,B),Module._pg_xml_done=(e,t)=>(Module._pg_xml_done=wasmExports.pg_xml_done)(e,t),Module._xmlXPathNewContext=e=>(Module._xmlXPathNewContext=wasmExports.xmlXPathNewContext)(e),Module._xmlXPathFreeContext=e=>(Module._xmlXPathFreeContext=wasmExports.xmlXPathFreeContext)(e),Module._xmlFreeDoc=e=>(Module._xmlFreeDoc=wasmExports.xmlFreeDoc)(e),Module._xmlXPathCompile=e=>(Module._xmlXPathCompile=wasmExports.xmlXPathCompile)(e),Module._xmlXPathCompiledEval=(e,t)=>(Module._xmlXPathCompiledEval=wasmExports.xmlXPathCompiledEval)(e,t),Module._xmlXPathFreeCompExpr=e=>(Module._xmlXPathFreeCompExpr=wasmExports.xmlXPathFreeCompExpr)(e),Module._xmlStrdup=e=>(Module._xmlStrdup=wasmExports.xmlStrdup)(e),Module._strnlen=(e,t)=>(Module._strnlen=wasmExports.strnlen)(e,t),Module._xmlXPathCastNodeToString=e=>(Module._xmlXPathCastNodeToString=wasmExports.xmlXPathCastNodeToString)(e),Module._heap_modify_tuple_by_cols=(e,t,I,B,tr,rr)=>(Module._heap_modify_tuple_by_cols=wasmExports.heap_modify_tuple_by_cols)(e,t,I,B,tr,rr),Module._ResourceOwnerReleaseAllPlanCacheRefs=e=>(Module._ResourceOwnerReleaseAllPlanCacheRefs=wasmExports.ResourceOwnerReleaseAllPlanCacheRefs)(e),Module._RegisterResourceReleaseCallback=(e,t)=>(Module._RegisterResourceReleaseCallback=wasmExports.RegisterResourceReleaseCallback)(e,t),Module._PinPortal=e=>(Module._PinPortal=wasmExports.PinPortal)(e),Module._UnpinPortal=e=>(Module._UnpinPortal=wasmExports.UnpinPortal)(e),Module._btint2cmp=e=>(Module._btint2cmp=wasmExports.btint2cmp)(e),Module._btint4cmp=e=>(Module._btint4cmp=wasmExports.btint4cmp)(e),Module._btoidcmp=e=>(Module._btoidcmp=wasmExports.btoidcmp)(e),Module._btcharcmp=e=>(Module._btcharcmp=wasmExports.btcharcmp)(e),Module._btint8cmp=e=>(Module._btint8cmp=wasmExports.btint8cmp)(e),Module._btboolcmp=e=>(Module._btboolcmp=wasmExports.btboolcmp)(e),Module._GetPublicationByName=(e,t)=>(Module._GetPublicationByName=wasmExports.GetPublicationByName)(e,t),Module._GetTopMostAncestorInPublication=(e,t,I)=>(Module._GetTopMostAncestorInPublication=wasmExports.GetTopMostAncestorInPublication)(e,t,I),Module._pub_collist_to_bitmapset=(e,t,I)=>(Module._pub_collist_to_bitmapset=wasmExports.pub_collist_to_bitmapset)(e,t,I),Module._getExtensionOfObject=(e,t)=>(Module._getExtensionOfObject=wasmExports.getExtensionOfObject)(e,t),Module._visibilitymap_prepare_truncate=(e,t)=>(Module._visibilitymap_prepare_truncate=wasmExports.visibilitymap_prepare_truncate)(e,t),Module._log_newpage_range=(e,t,I,B,tr)=>(Module._log_newpage_range=wasmExports.log_newpage_range)(e,t,I,B,tr),Module._function_parse_error_transpose=e=>(Module._function_parse_error_transpose=wasmExports.function_parse_error_transpose)(e),Module._IndexGetRelation=(e,t)=>(Module._IndexGetRelation=wasmExports.IndexGetRelation)(e,t),Module._RelnameGetRelid=e=>(Module._RelnameGetRelid=wasmExports.RelnameGetRelid)(e),Module._standard_ProcessUtility=(e,t,I,B,tr,rr,ir,lr)=>(Module._standard_ProcessUtility=wasmExports.standard_ProcessUtility)(e,t,I,B,tr,rr,ir,lr),Module._Async_Notify=(e,t)=>(Module._Async_Notify=wasmExports.Async_Notify)(e,t),Module._sigaddset=(e,t)=>(Module._sigaddset=wasmExports.sigaddset)(e,t),Module._fsync_pgdata=(e,t)=>(Module._fsync_pgdata=wasmExports.fsync_pgdata)(e,t),Module._get_restricted_token=()=>(Module._get_restricted_token=wasmExports.get_restricted_token)(),Module._pg_malloc=e=>(Module._pg_malloc=wasmExports.pg_malloc)(e),Module._pg_realloc=(e,t)=>(Module._pg_realloc=wasmExports.pg_realloc)(e,t),Module._pg_strdup=e=>(Module._pg_strdup=wasmExports.pg_strdup)(e),Module._simple_prompt=(e,t)=>(Module._simple_prompt=wasmExports.simple_prompt)(e,t),Module._interactive_file=()=>(Module._interactive_file=wasmExports.interactive_file)(),Module._interactive_one=()=>(Module._interactive_one=wasmExports.interactive_one)(),Module._pg_shutdown=()=>(Module._pg_shutdown=wasmExports.pg_shutdown)(),Module._interactive_write=e=>(Module._interactive_write=wasmExports.interactive_write)(e),Module._interactive_read=()=>(Module._interactive_read=wasmExports.interactive_read)(),Module._visibilitymap_pin=(e,t,I)=>(Module._visibilitymap_pin=wasmExports.visibilitymap_pin)(e,t,I),Module._HeapTupleSatisfiesVacuum=(e,t,I)=>(Module._HeapTupleSatisfiesVacuum=wasmExports.HeapTupleSatisfiesVacuum)(e,t,I),Module._visibilitymap_clear=(e,t,I,B)=>(Module._visibilitymap_clear=wasmExports.visibilitymap_clear)(e,t,I,B),Module._vac_estimate_reltuples=(e,t,I,B)=>(Module._vac_estimate_reltuples=wasmExports.vac_estimate_reltuples)(e,t,I,B),Module._heap_tuple_needs_eventual_freeze=e=>(Module._heap_tuple_needs_eventual_freeze=wasmExports.heap_tuple_needs_eventual_freeze)(e),Module._HeapTupleSatisfiesUpdate=(e,t,I)=>(Module._HeapTupleSatisfiesUpdate=wasmExports.HeapTupleSatisfiesUpdate)(e,t,I),Module._HeapTupleGetUpdateXid=e=>(Module._HeapTupleGetUpdateXid=wasmExports.HeapTupleGetUpdateXid)(e),Module._HeapTupleSatisfiesVisibility=(e,t,I)=>(Module._HeapTupleSatisfiesVisibility=wasmExports.HeapTupleSatisfiesVisibility)(e,t,I),Module._GetMultiXactIdMembers=(e,t,I,B)=>(Module._GetMultiXactIdMembers=wasmExports.GetMultiXactIdMembers)(e,t,I,B),Module._XLogRecGetBlockTagExtended=(e,t,I,B,tr,rr)=>(Module._XLogRecGetBlockTagExtended=wasmExports.XLogRecGetBlockTagExtended)(e,t,I,B,tr,rr),Module._toast_open_indexes=(e,t,I,B)=>(Module._toast_open_indexes=wasmExports.toast_open_indexes)(e,t,I,B),Module._init_toast_snapshot=e=>(Module._init_toast_snapshot=wasmExports.init_toast_snapshot)(e),Module._toast_close_indexes=(e,t,I)=>(Module._toast_close_indexes=wasmExports.toast_close_indexes)(e,t,I),Module._index_getprocinfo=(e,t,I)=>(Module._index_getprocinfo=wasmExports.index_getprocinfo)(e,t,I),Module._identify_opfamily_groups=(e,t)=>(Module._identify_opfamily_groups=wasmExports.identify_opfamily_groups)(e,t),Module._check_amproc_signature=(e,t,I,B,tr,rr)=>(Module._check_amproc_signature=wasmExports.check_amproc_signature)(e,t,I,B,tr,rr),Module._check_amoptsproc_signature=e=>(Module._check_amoptsproc_signature=wasmExports.check_amoptsproc_signature)(e),Module._check_amop_signature=(e,t,I,B)=>(Module._check_amop_signature=wasmExports.check_amop_signature)(e,t,I,B),Module._RelationGetIndexScan=(e,t,I)=>(Module._RelationGetIndexScan=wasmExports.RelationGetIndexScan)(e,t,I),Module.__hash_get_indextuple_hashkey=e=>(Module.__hash_get_indextuple_hashkey=wasmExports._hash_get_indextuple_hashkey)(e),Module.__hash_getbuf=(e,t,I,B)=>(Module.__hash_getbuf=wasmExports._hash_getbuf)(e,t,I,B),Module.__hash_relbuf=(e,t)=>(Module.__hash_relbuf=wasmExports._hash_relbuf)(e,t),Module.__hash_getbuf_with_strategy=(e,t,I,B,tr)=>(Module.__hash_getbuf_with_strategy=wasmExports._hash_getbuf_with_strategy)(e,t,I,B,tr),Module._build_reloptions=(e,t,I,B,tr,rr)=>(Module._build_reloptions=wasmExports.build_reloptions)(e,t,I,B,tr,rr),Module._index_form_tuple=(e,t,I)=>(Module._index_form_tuple=wasmExports.index_form_tuple)(e,t,I),Module.__hash_ovflblkno_to_bitno=(e,t)=>(Module.__hash_ovflblkno_to_bitno=wasmExports._hash_ovflblkno_to_bitno)(e,t),Module._brin_build_desc=e=>(Module._brin_build_desc=wasmExports.brin_build_desc)(e),Module._brin_deform_tuple=(e,t,I)=>(Module._brin_deform_tuple=wasmExports.brin_deform_tuple)(e,t,I),Module._brin_free_desc=e=>(Module._brin_free_desc=wasmExports.brin_free_desc)(e),Module._XLogRecGetBlockRefInfo=(e,t,I,B,tr)=>(Module._XLogRecGetBlockRefInfo=wasmExports.XLogRecGetBlockRefInfo)(e,t,I,B,tr),Module._ginPostingListDecode=(e,t)=>(Module._ginPostingListDecode=wasmExports.ginPostingListDecode)(e,t),Module._add_reloption_kind=()=>(Module._add_reloption_kind=wasmExports.add_reloption_kind)(),Module._register_reloptions_validator=(e,t)=>(Module._register_reloptions_validator=wasmExports.register_reloptions_validator)(e,t),Module._add_int_reloption=(e,t,I,B,tr,rr,ir)=>(Module._add_int_reloption=wasmExports.add_int_reloption)(e,t,I,B,tr,rr,ir),Module._XLogFindNextRecord=(e,t)=>(Module._XLogFindNextRecord=wasmExports.XLogFindNextRecord)(e,t),Module._RestoreBlockImage=(e,t,I)=>(Module._RestoreBlockImage=wasmExports.RestoreBlockImage)(e,t,I),Module._GenericXLogStart=e=>(Module._GenericXLogStart=wasmExports.GenericXLogStart)(e),Module._GenericXLogRegisterBuffer=(e,t,I)=>(Module._GenericXLogRegisterBuffer=wasmExports.GenericXLogRegisterBuffer)(e,t,I),Module._GenericXLogFinish=e=>(Module._GenericXLogFinish=wasmExports.GenericXLogFinish)(e),Module._GenericXLogAbort=e=>(Module._GenericXLogAbort=wasmExports.GenericXLogAbort)(e),Module._read_local_xlog_page_no_wait=(e,t,I,B,tr)=>(Module._read_local_xlog_page_no_wait=wasmExports.read_local_xlog_page_no_wait)(e,t,I,B,tr),Module._XLogRecStoreStats=(e,t)=>(Module._XLogRecStoreStats=wasmExports.XLogRecStoreStats)(e,t),Module._ReadMultiXactIdRange=(e,t)=>(Module._ReadMultiXactIdRange=wasmExports.ReadMultiXactIdRange)(e,t),Module._MultiXactIdPrecedesOrEquals=(e,t)=>(Module._MultiXactIdPrecedesOrEquals=wasmExports.MultiXactIdPrecedesOrEquals)(e,t),Module._RegisterXactCallback=(e,t)=>(Module._RegisterXactCallback=wasmExports.RegisterXactCallback)(e,t),Module._RegisterSubXactCallback=(e,t)=>(Module._RegisterSubXactCallback=wasmExports.RegisterSubXactCallback)(e,t),Module._ReleaseCurrentSubTransaction=()=>(Module._ReleaseCurrentSubTransaction=wasmExports.ReleaseCurrentSubTransaction)(),Module._WaitForParallelWorkersToAttach=e=>(Module._WaitForParallelWorkersToAttach=wasmExports.WaitForParallelWorkersToAttach)(e),Module.__bt_allequalimage=(e,t)=>(Module.__bt_allequalimage=wasmExports._bt_allequalimage)(e,t),Module.__bt_checkpage=(e,t)=>(Module.__bt_checkpage=wasmExports._bt_checkpage)(e,t),Module.__bt_relbuf=(e,t)=>(Module.__bt_relbuf=wasmExports._bt_relbuf)(e,t),Module.__bt_metaversion=(e,t,I)=>(Module.__bt_metaversion=wasmExports._bt_metaversion)(e,t,I),Module.__bt_search=(e,t,I,B,tr,rr)=>(Module.__bt_search=wasmExports._bt_search)(e,t,I,B,tr,rr),Module.__bt_compare=(e,t,I,B)=>(Module.__bt_compare=wasmExports._bt_compare)(e,t,I,B),Module.__bt_binsrch_insert=(e,t)=>(Module.__bt_binsrch_insert=wasmExports._bt_binsrch_insert)(e,t),Module.__bt_freestack=e=>(Module.__bt_freestack=wasmExports._bt_freestack)(e),Module.__bt_form_posting=(e,t,I)=>(Module.__bt_form_posting=wasmExports._bt_form_posting)(e,t,I),Module.__bt_check_natts=(e,t,I,B)=>(Module.__bt_check_natts=wasmExports._bt_check_natts)(e,t,I,B),Module._gistcheckpage=(e,t)=>(Module._gistcheckpage=wasmExports.gistcheckpage)(e,t),Module._EndCopyFrom=e=>(Module._EndCopyFrom=wasmExports.EndCopyFrom)(e),Module._ProcessCopyOptions=(e,t,I,B)=>(Module._ProcessCopyOptions=wasmExports.ProcessCopyOptions)(e,t,I,B),Module._CopyFromErrorCallback=e=>(Module._CopyFromErrorCallback=wasmExports.CopyFromErrorCallback)(e),Module._NextCopyFrom=(e,t,I,B)=>(Module._NextCopyFrom=wasmExports.NextCopyFrom)(e,t,I,B),Module._nextval=e=>(Module._nextval=wasmExports.nextval)(e),Module._defGetStreamingMode=e=>(Module._defGetStreamingMode=wasmExports.defGetStreamingMode)(e),Module._ExplainBeginOutput=e=>(Module._ExplainBeginOutput=wasmExports.ExplainBeginOutput)(e),Module._NewExplainState=()=>(Module._NewExplainState=wasmExports.NewExplainState)(),Module._ExplainEndOutput=e=>(Module._ExplainEndOutput=wasmExports.ExplainEndOutput)(e),Module._ExplainPrintPlan=(e,t)=>(Module._ExplainPrintPlan=wasmExports.ExplainPrintPlan)(e,t),Module._ExplainPrintTriggers=(e,t)=>(Module._ExplainPrintTriggers=wasmExports.ExplainPrintTriggers)(e,t),Module._ExplainPrintJITSummary=(e,t)=>(Module._ExplainPrintJITSummary=wasmExports.ExplainPrintJITSummary)(e,t),Module._ExplainPropertyInteger=(e,t,I,B)=>(Module._ExplainPropertyInteger=wasmExports.ExplainPropertyInteger)(e,t,I,B),Module._ExplainQueryText=(e,t)=>(Module._ExplainQueryText=wasmExports.ExplainQueryText)(e,t),Module._ExplainPropertyText=(e,t,I)=>(Module._ExplainPropertyText=wasmExports.ExplainPropertyText)(e,t,I),Module._ExplainQueryParameters=(e,t,I)=>(Module._ExplainQueryParameters=wasmExports.ExplainQueryParameters)(e,t,I),Module._pg_is_ascii=e=>(Module._pg_is_ascii=wasmExports.pg_is_ascii)(e),Module._fputs=(e,t)=>(Module._fputs=wasmExports.fputs)(e,t),Module._popen=(e,t)=>(Module._popen=wasmExports.popen)(e,t),Module._float_to_shortest_decimal_bufn=(e,t)=>(Module._float_to_shortest_decimal_bufn=wasmExports.float_to_shortest_decimal_bufn)(e,t),Module._pg_prng_uint64=e=>(Module._pg_prng_uint64=wasmExports.pg_prng_uint64)(e),Module._scram_ClientKey=(e,t,I,B,tr)=>(Module._scram_ClientKey=wasmExports.scram_ClientKey)(e,t,I,B,tr),Module._pg_encoding_dsplen=(e,t)=>(Module._pg_encoding_dsplen=wasmExports.pg_encoding_dsplen)(e,t),Module._getcwd=(e,t)=>(Module._getcwd=wasmExports.getcwd)(e,t),Module._pg_get_user_home_dir=(e,t,I)=>(Module._pg_get_user_home_dir=wasmExports.pg_get_user_home_dir)(e,t,I),Module._nanosleep=(e,t)=>(Module._nanosleep=wasmExports.nanosleep)(e,t),Module._snprintf=(e,t,I,B)=>(Module._snprintf=wasmExports.snprintf)(e,t,I,B),Module._pg_strerror_r=(e,t,I)=>(Module._pg_strerror_r=wasmExports.pg_strerror_r)(e,t,I),Module._pthread_mutex_lock=e=>(Module._pthread_mutex_lock=wasmExports.pthread_mutex_lock)(e),Module._pthread_mutex_unlock=e=>(Module._pthread_mutex_unlock=wasmExports.pthread_mutex_unlock)(e),Module._strncat=(e,t,I)=>(Module._strncat=wasmExports.strncat)(e,t,I),Module._PQexec=(e,t)=>(Module._PQexec=wasmExports.PQexec)(e,t),Module._PQsetSingleRowMode=e=>(Module._PQsetSingleRowMode=wasmExports.PQsetSingleRowMode)(e),Module._PQcmdStatus=e=>(Module._PQcmdStatus=wasmExports.PQcmdStatus)(e),Module._pthread_sigmask=(e,t,I)=>(Module._pthread_sigmask=wasmExports.pthread_sigmask)(e,t,I),Module._sigismember=(e,t)=>(Module._sigismember=wasmExports.sigismember)(e,t),Module._sigpending=e=>(Module._sigpending=wasmExports.sigpending)(e),Module._sigwait=(e,t)=>(Module._sigwait=wasmExports.sigwait)(e,t),Module._isolat1ToUTF8=(e,t,I,B)=>(Module._isolat1ToUTF8=wasmExports.isolat1ToUTF8)(e,t,I,B),Module._UTF8Toisolat1=(e,t,I,B)=>(Module._UTF8Toisolat1=wasmExports.UTF8Toisolat1)(e,t,I,B),Module._vfprintf=(e,t,I)=>(Module._vfprintf=wasmExports.vfprintf)(e,t,I),Module._vsnprintf=(e,t,I,B)=>(Module._vsnprintf=wasmExports.vsnprintf)(e,t,I,B),Module._xmlParserValidityWarning=(e,t,I)=>(Module._xmlParserValidityWarning=wasmExports.xmlParserValidityWarning)(e,t,I),Module._xmlParserValidityError=(e,t,I)=>(Module._xmlParserValidityError=wasmExports.xmlParserValidityError)(e,t,I),Module._xmlParserError=(e,t,I)=>(Module._xmlParserError=wasmExports.xmlParserError)(e,t,I),Module._xmlParserWarning=(e,t,I)=>(Module._xmlParserWarning=wasmExports.xmlParserWarning)(e,t,I),Module._fprintf=(e,t,I)=>(Module._fprintf=wasmExports.fprintf)(e,t,I),Module.___xmlParserInputBufferCreateFilename=(e,t)=>(Module.___xmlParserInputBufferCreateFilename=wasmExports.__xmlParserInputBufferCreateFilename)(e,t),Module.___xmlOutputBufferCreateFilename=(e,t,I)=>(Module.___xmlOutputBufferCreateFilename=wasmExports.__xmlOutputBufferCreateFilename)(e,t,I),Module._xmlSAX2InternalSubset=(e,t,I,B)=>(Module._xmlSAX2InternalSubset=wasmExports.xmlSAX2InternalSubset)(e,t,I,B),Module._xmlSAX2IsStandalone=e=>(Module._xmlSAX2IsStandalone=wasmExports.xmlSAX2IsStandalone)(e),Module._xmlSAX2HasInternalSubset=e=>(Module._xmlSAX2HasInternalSubset=wasmExports.xmlSAX2HasInternalSubset)(e),Module._xmlSAX2HasExternalSubset=e=>(Module._xmlSAX2HasExternalSubset=wasmExports.xmlSAX2HasExternalSubset)(e),Module._xmlSAX2ResolveEntity=(e,t,I)=>(Module._xmlSAX2ResolveEntity=wasmExports.xmlSAX2ResolveEntity)(e,t,I),Module._xmlSAX2GetEntity=(e,t)=>(Module._xmlSAX2GetEntity=wasmExports.xmlSAX2GetEntity)(e,t),Module._xmlSAX2EntityDecl=(e,t,I,B,tr,rr)=>(Module._xmlSAX2EntityDecl=wasmExports.xmlSAX2EntityDecl)(e,t,I,B,tr,rr),Module._xmlSAX2NotationDecl=(e,t,I,B)=>(Module._xmlSAX2NotationDecl=wasmExports.xmlSAX2NotationDecl)(e,t,I,B),Module._xmlSAX2AttributeDecl=(e,t,I,B,tr,rr,ir)=>(Module._xmlSAX2AttributeDecl=wasmExports.xmlSAX2AttributeDecl)(e,t,I,B,tr,rr,ir),Module._xmlSAX2ElementDecl=(e,t,I,B)=>(Module._xmlSAX2ElementDecl=wasmExports.xmlSAX2ElementDecl)(e,t,I,B),Module._xmlSAX2UnparsedEntityDecl=(e,t,I,B,tr)=>(Module._xmlSAX2UnparsedEntityDecl=wasmExports.xmlSAX2UnparsedEntityDecl)(e,t,I,B,tr),Module._xmlSAX2SetDocumentLocator=(e,t)=>(Module._xmlSAX2SetDocumentLocator=wasmExports.xmlSAX2SetDocumentLocator)(e,t),Module._xmlSAX2StartDocument=e=>(Module._xmlSAX2StartDocument=wasmExports.xmlSAX2StartDocument)(e),Module._xmlSAX2EndDocument=e=>(Module._xmlSAX2EndDocument=wasmExports.xmlSAX2EndDocument)(e),Module._xmlSAX2StartElement=(e,t,I)=>(Module._xmlSAX2StartElement=wasmExports.xmlSAX2StartElement)(e,t,I),Module._xmlSAX2EndElement=(e,t)=>(Module._xmlSAX2EndElement=wasmExports.xmlSAX2EndElement)(e,t),Module._xmlSAX2Reference=(e,t)=>(Module._xmlSAX2Reference=wasmExports.xmlSAX2Reference)(e,t),Module._xmlSAX2Characters=(e,t,I)=>(Module._xmlSAX2Characters=wasmExports.xmlSAX2Characters)(e,t,I),Module._xmlSAX2ProcessingInstruction=(e,t,I)=>(Module._xmlSAX2ProcessingInstruction=wasmExports.xmlSAX2ProcessingInstruction)(e,t,I),Module._xmlSAX2Comment=(e,t)=>(Module._xmlSAX2Comment=wasmExports.xmlSAX2Comment)(e,t),Module._xmlSAX2GetParameterEntity=(e,t)=>(Module._xmlSAX2GetParameterEntity=wasmExports.xmlSAX2GetParameterEntity)(e,t),Module._xmlSAX2CDataBlock=(e,t,I)=>(Module._xmlSAX2CDataBlock=wasmExports.xmlSAX2CDataBlock)(e,t,I),Module._xmlSAX2ExternalSubset=(e,t,I,B)=>(Module._xmlSAX2ExternalSubset=wasmExports.xmlSAX2ExternalSubset)(e,t,I,B),Module._xmlSAX2GetPublicId=e=>(Module._xmlSAX2GetPublicId=wasmExports.xmlSAX2GetPublicId)(e),Module._xmlSAX2GetSystemId=e=>(Module._xmlSAX2GetSystemId=wasmExports.xmlSAX2GetSystemId)(e),Module._xmlSAX2GetLineNumber=e=>(Module._xmlSAX2GetLineNumber=wasmExports.xmlSAX2GetLineNumber)(e),Module._xmlSAX2GetColumnNumber=e=>(Module._xmlSAX2GetColumnNumber=wasmExports.xmlSAX2GetColumnNumber)(e),Module._xmlSAX2IgnorableWhitespace=(e,t,I)=>(Module._xmlSAX2IgnorableWhitespace=wasmExports.xmlSAX2IgnorableWhitespace)(e,t,I),Module._xmlHashDefaultDeallocator=(e,t)=>(Module._xmlHashDefaultDeallocator=wasmExports.xmlHashDefaultDeallocator)(e,t),Module._iconv_open=(e,t)=>(Module._iconv_open=wasmExports.iconv_open)(e,t),Module._iconv_close=e=>(Module._iconv_close=wasmExports.iconv_close)(e),Module._iconv=(e,t,I,B,tr)=>(Module._iconv=wasmExports.iconv)(e,t,I,B,tr),Module._UTF8ToHtml=(e,t,I,B)=>(Module._UTF8ToHtml=wasmExports.UTF8ToHtml)(e,t,I,B),Module._xmlReadMemory=(e,t,I,B,tr)=>(Module._xmlReadMemory=wasmExports.xmlReadMemory)(e,t,I,B,tr),Module._xmlSAX2StartElementNs=(e,t,I,B,tr,rr,ir,lr,_r)=>(Module._xmlSAX2StartElementNs=wasmExports.xmlSAX2StartElementNs)(e,t,I,B,tr,rr,ir,lr,_r),Module._xmlSAX2EndElementNs=(e,t,I,B)=>(Module._xmlSAX2EndElementNs=wasmExports.xmlSAX2EndElementNs)(e,t,I,B),Module.___cxa_atexit=(e,t,I)=>(Module.___cxa_atexit=wasmExports.__cxa_atexit)(e,t,I),Module._xmlDocGetRootElement=e=>(Module._xmlDocGetRootElement=wasmExports.xmlDocGetRootElement)(e),Module._xmlFileMatch=e=>(Module._xmlFileMatch=wasmExports.xmlFileMatch)(e),Module._xmlFileOpen=e=>(Module._xmlFileOpen=wasmExports.xmlFileOpen)(e),Module._xmlFileRead=(e,t,I)=>(Module._xmlFileRead=wasmExports.xmlFileRead)(e,t,I),Module._xmlFileClose=e=>(Module._xmlFileClose=wasmExports.xmlFileClose)(e),Module._gzread=(e,t,I)=>(Module._gzread=wasmExports.gzread)(e,t,I),Module._gzclose=e=>(Module._gzclose=wasmExports.gzclose)(e),Module._gzdirect=e=>(Module._gzdirect=wasmExports.gzdirect)(e),Module._gzdopen=(e,t)=>(Module._gzdopen=wasmExports.gzdopen)(e,t),Module._gzopen=(e,t)=>(Module._gzopen=wasmExports.gzopen)(e,t),Module._gzwrite=(e,t,I)=>(Module._gzwrite=wasmExports.gzwrite)(e,t,I),Module._xmlUCSIsCatNd=e=>(Module._xmlUCSIsCatNd=wasmExports.xmlUCSIsCatNd)(e),Module._xmlUCSIsCatP=e=>(Module._xmlUCSIsCatP=wasmExports.xmlUCSIsCatP)(e),Module._xmlUCSIsCatZ=e=>(Module._xmlUCSIsCatZ=wasmExports.xmlUCSIsCatZ)(e),Module._xmlUCSIsCatC=e=>(Module._xmlUCSIsCatC=wasmExports.xmlUCSIsCatC)(e),Module._xmlUCSIsCatL=e=>(Module._xmlUCSIsCatL=wasmExports.xmlUCSIsCatL)(e),Module._xmlUCSIsCatLu=e=>(Module._xmlUCSIsCatLu=wasmExports.xmlUCSIsCatLu)(e),Module._xmlUCSIsCatLl=e=>(Module._xmlUCSIsCatLl=wasmExports.xmlUCSIsCatLl)(e),Module._xmlUCSIsCatLt=e=>(Module._xmlUCSIsCatLt=wasmExports.xmlUCSIsCatLt)(e),Module._xmlUCSIsCatLm=e=>(Module._xmlUCSIsCatLm=wasmExports.xmlUCSIsCatLm)(e),Module._xmlUCSIsCatLo=e=>(Module._xmlUCSIsCatLo=wasmExports.xmlUCSIsCatLo)(e),Module._xmlUCSIsCatM=e=>(Module._xmlUCSIsCatM=wasmExports.xmlUCSIsCatM)(e),Module._xmlUCSIsCatMn=e=>(Module._xmlUCSIsCatMn=wasmExports.xmlUCSIsCatMn)(e),Module._xmlUCSIsCatMc=e=>(Module._xmlUCSIsCatMc=wasmExports.xmlUCSIsCatMc)(e),Module._xmlUCSIsCatMe=e=>(Module._xmlUCSIsCatMe=wasmExports.xmlUCSIsCatMe)(e),Module._xmlUCSIsCatN=e=>(Module._xmlUCSIsCatN=wasmExports.xmlUCSIsCatN)(e),Module._xmlUCSIsCatNl=e=>(Module._xmlUCSIsCatNl=wasmExports.xmlUCSIsCatNl)(e),Module._xmlUCSIsCatNo=e=>(Module._xmlUCSIsCatNo=wasmExports.xmlUCSIsCatNo)(e),Module._xmlUCSIsCatPc=e=>(Module._xmlUCSIsCatPc=wasmExports.xmlUCSIsCatPc)(e),Module._xmlUCSIsCatPd=e=>(Module._xmlUCSIsCatPd=wasmExports.xmlUCSIsCatPd)(e),Module._xmlUCSIsCatPs=e=>(Module._xmlUCSIsCatPs=wasmExports.xmlUCSIsCatPs)(e),Module._xmlUCSIsCatPe=e=>(Module._xmlUCSIsCatPe=wasmExports.xmlUCSIsCatPe)(e),Module._xmlUCSIsCatPi=e=>(Module._xmlUCSIsCatPi=wasmExports.xmlUCSIsCatPi)(e),Module._xmlUCSIsCatPf=e=>(Module._xmlUCSIsCatPf=wasmExports.xmlUCSIsCatPf)(e),Module._xmlUCSIsCatPo=e=>(Module._xmlUCSIsCatPo=wasmExports.xmlUCSIsCatPo)(e),Module._xmlUCSIsCatZs=e=>(Module._xmlUCSIsCatZs=wasmExports.xmlUCSIsCatZs)(e),Module._xmlUCSIsCatZl=e=>(Module._xmlUCSIsCatZl=wasmExports.xmlUCSIsCatZl)(e),Module._xmlUCSIsCatZp=e=>(Module._xmlUCSIsCatZp=wasmExports.xmlUCSIsCatZp)(e),Module._xmlUCSIsCatS=e=>(Module._xmlUCSIsCatS=wasmExports.xmlUCSIsCatS)(e),Module._xmlUCSIsCatSm=e=>(Module._xmlUCSIsCatSm=wasmExports.xmlUCSIsCatSm)(e),Module._xmlUCSIsCatSc=e=>(Module._xmlUCSIsCatSc=wasmExports.xmlUCSIsCatSc)(e),Module._xmlUCSIsCatSk=e=>(Module._xmlUCSIsCatSk=wasmExports.xmlUCSIsCatSk)(e),Module._xmlUCSIsCatSo=e=>(Module._xmlUCSIsCatSo=wasmExports.xmlUCSIsCatSo)(e),Module._xmlUCSIsCatCc=e=>(Module._xmlUCSIsCatCc=wasmExports.xmlUCSIsCatCc)(e),Module._xmlUCSIsCatCf=e=>(Module._xmlUCSIsCatCf=wasmExports.xmlUCSIsCatCf)(e),Module._xmlUCSIsCatCo=e=>(Module._xmlUCSIsCatCo=wasmExports.xmlUCSIsCatCo)(e),Module._xmlUCSIsAegeanNumbers=e=>(Module._xmlUCSIsAegeanNumbers=wasmExports.xmlUCSIsAegeanNumbers)(e),Module._xmlUCSIsAlphabeticPresentationForms=e=>(Module._xmlUCSIsAlphabeticPresentationForms=wasmExports.xmlUCSIsAlphabeticPresentationForms)(e),Module._xmlUCSIsArabic=e=>(Module._xmlUCSIsArabic=wasmExports.xmlUCSIsArabic)(e),Module._xmlUCSIsArabicPresentationFormsA=e=>(Module._xmlUCSIsArabicPresentationFormsA=wasmExports.xmlUCSIsArabicPresentationFormsA)(e),Module._xmlUCSIsArabicPresentationFormsB=e=>(Module._xmlUCSIsArabicPresentationFormsB=wasmExports.xmlUCSIsArabicPresentationFormsB)(e),Module._xmlUCSIsArmenian=e=>(Module._xmlUCSIsArmenian=wasmExports.xmlUCSIsArmenian)(e),Module._xmlUCSIsArrows=e=>(Module._xmlUCSIsArrows=wasmExports.xmlUCSIsArrows)(e),Module._xmlUCSIsBasicLatin=e=>(Module._xmlUCSIsBasicLatin=wasmExports.xmlUCSIsBasicLatin)(e),Module._xmlUCSIsBengali=e=>(Module._xmlUCSIsBengali=wasmExports.xmlUCSIsBengali)(e),Module._xmlUCSIsBlockElements=e=>(Module._xmlUCSIsBlockElements=wasmExports.xmlUCSIsBlockElements)(e),Module._xmlUCSIsBopomofo=e=>(Module._xmlUCSIsBopomofo=wasmExports.xmlUCSIsBopomofo)(e),Module._xmlUCSIsBopomofoExtended=e=>(Module._xmlUCSIsBopomofoExtended=wasmExports.xmlUCSIsBopomofoExtended)(e),Module._xmlUCSIsBoxDrawing=e=>(Module._xmlUCSIsBoxDrawing=wasmExports.xmlUCSIsBoxDrawing)(e),Module._xmlUCSIsBraillePatterns=e=>(Module._xmlUCSIsBraillePatterns=wasmExports.xmlUCSIsBraillePatterns)(e),Module._xmlUCSIsBuhid=e=>(Module._xmlUCSIsBuhid=wasmExports.xmlUCSIsBuhid)(e),Module._xmlUCSIsByzantineMusicalSymbols=e=>(Module._xmlUCSIsByzantineMusicalSymbols=wasmExports.xmlUCSIsByzantineMusicalSymbols)(e),Module._xmlUCSIsCJKCompatibility=e=>(Module._xmlUCSIsCJKCompatibility=wasmExports.xmlUCSIsCJKCompatibility)(e),Module._xmlUCSIsCJKCompatibilityForms=e=>(Module._xmlUCSIsCJKCompatibilityForms=wasmExports.xmlUCSIsCJKCompatibilityForms)(e),Module._xmlUCSIsCJKCompatibilityIdeographs=e=>(Module._xmlUCSIsCJKCompatibilityIdeographs=wasmExports.xmlUCSIsCJKCompatibilityIdeographs)(e),Module._xmlUCSIsCJKCompatibilityIdeographsSupplement=e=>(Module._xmlUCSIsCJKCompatibilityIdeographsSupplement=wasmExports.xmlUCSIsCJKCompatibilityIdeographsSupplement)(e),Module._xmlUCSIsCJKRadicalsSupplement=e=>(Module._xmlUCSIsCJKRadicalsSupplement=wasmExports.xmlUCSIsCJKRadicalsSupplement)(e),Module._xmlUCSIsCJKSymbolsandPunctuation=e=>(Module._xmlUCSIsCJKSymbolsandPunctuation=wasmExports.xmlUCSIsCJKSymbolsandPunctuation)(e),Module._xmlUCSIsCJKUnifiedIdeographs=e=>(Module._xmlUCSIsCJKUnifiedIdeographs=wasmExports.xmlUCSIsCJKUnifiedIdeographs)(e),Module._xmlUCSIsCJKUnifiedIdeographsExtensionA=e=>(Module._xmlUCSIsCJKUnifiedIdeographsExtensionA=wasmExports.xmlUCSIsCJKUnifiedIdeographsExtensionA)(e),Module._xmlUCSIsCJKUnifiedIdeographsExtensionB=e=>(Module._xmlUCSIsCJKUnifiedIdeographsExtensionB=wasmExports.xmlUCSIsCJKUnifiedIdeographsExtensionB)(e),Module._xmlUCSIsCherokee=e=>(Module._xmlUCSIsCherokee=wasmExports.xmlUCSIsCherokee)(e),Module._xmlUCSIsCombiningDiacriticalMarks=e=>(Module._xmlUCSIsCombiningDiacriticalMarks=wasmExports.xmlUCSIsCombiningDiacriticalMarks)(e),Module._xmlUCSIsCombiningDiacriticalMarksforSymbols=e=>(Module._xmlUCSIsCombiningDiacriticalMarksforSymbols=wasmExports.xmlUCSIsCombiningDiacriticalMarksforSymbols)(e),Module._xmlUCSIsCombiningHalfMarks=e=>(Module._xmlUCSIsCombiningHalfMarks=wasmExports.xmlUCSIsCombiningHalfMarks)(e),Module._xmlUCSIsCombiningMarksforSymbols=e=>(Module._xmlUCSIsCombiningMarksforSymbols=wasmExports.xmlUCSIsCombiningMarksforSymbols)(e),Module._xmlUCSIsControlPictures=e=>(Module._xmlUCSIsControlPictures=wasmExports.xmlUCSIsControlPictures)(e),Module._xmlUCSIsCurrencySymbols=e=>(Module._xmlUCSIsCurrencySymbols=wasmExports.xmlUCSIsCurrencySymbols)(e),Module._xmlUCSIsCypriotSyllabary=e=>(Module._xmlUCSIsCypriotSyllabary=wasmExports.xmlUCSIsCypriotSyllabary)(e),Module._xmlUCSIsCyrillic=e=>(Module._xmlUCSIsCyrillic=wasmExports.xmlUCSIsCyrillic)(e),Module._xmlUCSIsCyrillicSupplement=e=>(Module._xmlUCSIsCyrillicSupplement=wasmExports.xmlUCSIsCyrillicSupplement)(e),Module._xmlUCSIsDeseret=e=>(Module._xmlUCSIsDeseret=wasmExports.xmlUCSIsDeseret)(e),Module._xmlUCSIsDevanagari=e=>(Module._xmlUCSIsDevanagari=wasmExports.xmlUCSIsDevanagari)(e),Module._xmlUCSIsDingbats=e=>(Module._xmlUCSIsDingbats=wasmExports.xmlUCSIsDingbats)(e),Module._xmlUCSIsEnclosedAlphanumerics=e=>(Module._xmlUCSIsEnclosedAlphanumerics=wasmExports.xmlUCSIsEnclosedAlphanumerics)(e),Module._xmlUCSIsEnclosedCJKLettersandMonths=e=>(Module._xmlUCSIsEnclosedCJKLettersandMonths=wasmExports.xmlUCSIsEnclosedCJKLettersandMonths)(e),Module._xmlUCSIsEthiopic=e=>(Module._xmlUCSIsEthiopic=wasmExports.xmlUCSIsEthiopic)(e),Module._xmlUCSIsGeneralPunctuation=e=>(Module._xmlUCSIsGeneralPunctuation=wasmExports.xmlUCSIsGeneralPunctuation)(e),Module._xmlUCSIsGeometricShapes=e=>(Module._xmlUCSIsGeometricShapes=wasmExports.xmlUCSIsGeometricShapes)(e),Module._xmlUCSIsGeorgian=e=>(Module._xmlUCSIsGeorgian=wasmExports.xmlUCSIsGeorgian)(e),Module._xmlUCSIsGothic=e=>(Module._xmlUCSIsGothic=wasmExports.xmlUCSIsGothic)(e),Module._xmlUCSIsGreek=e=>(Module._xmlUCSIsGreek=wasmExports.xmlUCSIsGreek)(e),Module._xmlUCSIsGreekExtended=e=>(Module._xmlUCSIsGreekExtended=wasmExports.xmlUCSIsGreekExtended)(e),Module._xmlUCSIsGreekandCoptic=e=>(Module._xmlUCSIsGreekandCoptic=wasmExports.xmlUCSIsGreekandCoptic)(e),Module._xmlUCSIsGujarati=e=>(Module._xmlUCSIsGujarati=wasmExports.xmlUCSIsGujarati)(e),Module._xmlUCSIsGurmukhi=e=>(Module._xmlUCSIsGurmukhi=wasmExports.xmlUCSIsGurmukhi)(e),Module._xmlUCSIsHalfwidthandFullwidthForms=e=>(Module._xmlUCSIsHalfwidthandFullwidthForms=wasmExports.xmlUCSIsHalfwidthandFullwidthForms)(e),Module._xmlUCSIsHangulCompatibilityJamo=e=>(Module._xmlUCSIsHangulCompatibilityJamo=wasmExports.xmlUCSIsHangulCompatibilityJamo)(e),Module._xmlUCSIsHangulJamo=e=>(Module._xmlUCSIsHangulJamo=wasmExports.xmlUCSIsHangulJamo)(e),Module._xmlUCSIsHangulSyllables=e=>(Module._xmlUCSIsHangulSyllables=wasmExports.xmlUCSIsHangulSyllables)(e),Module._xmlUCSIsHanunoo=e=>(Module._xmlUCSIsHanunoo=wasmExports.xmlUCSIsHanunoo)(e),Module._xmlUCSIsHebrew=e=>(Module._xmlUCSIsHebrew=wasmExports.xmlUCSIsHebrew)(e),Module._xmlUCSIsHighPrivateUseSurrogates=e=>(Module._xmlUCSIsHighPrivateUseSurrogates=wasmExports.xmlUCSIsHighPrivateUseSurrogates)(e),Module._xmlUCSIsHighSurrogates=e=>(Module._xmlUCSIsHighSurrogates=wasmExports.xmlUCSIsHighSurrogates)(e),Module._xmlUCSIsHiragana=e=>(Module._xmlUCSIsHiragana=wasmExports.xmlUCSIsHiragana)(e),Module._xmlUCSIsIPAExtensions=e=>(Module._xmlUCSIsIPAExtensions=wasmExports.xmlUCSIsIPAExtensions)(e),Module._xmlUCSIsIdeographicDescriptionCharacters=e=>(Module._xmlUCSIsIdeographicDescriptionCharacters=wasmExports.xmlUCSIsIdeographicDescriptionCharacters)(e),Module._xmlUCSIsKanbun=e=>(Module._xmlUCSIsKanbun=wasmExports.xmlUCSIsKanbun)(e),Module._xmlUCSIsKangxiRadicals=e=>(Module._xmlUCSIsKangxiRadicals=wasmExports.xmlUCSIsKangxiRadicals)(e),Module._xmlUCSIsKannada=e=>(Module._xmlUCSIsKannada=wasmExports.xmlUCSIsKannada)(e),Module._xmlUCSIsKatakana=e=>(Module._xmlUCSIsKatakana=wasmExports.xmlUCSIsKatakana)(e),Module._xmlUCSIsKatakanaPhoneticExtensions=e=>(Module._xmlUCSIsKatakanaPhoneticExtensions=wasmExports.xmlUCSIsKatakanaPhoneticExtensions)(e),Module._xmlUCSIsKhmer=e=>(Module._xmlUCSIsKhmer=wasmExports.xmlUCSIsKhmer)(e),Module._xmlUCSIsKhmerSymbols=e=>(Module._xmlUCSIsKhmerSymbols=wasmExports.xmlUCSIsKhmerSymbols)(e),Module._xmlUCSIsLao=e=>(Module._xmlUCSIsLao=wasmExports.xmlUCSIsLao)(e),Module._xmlUCSIsLatin1Supplement=e=>(Module._xmlUCSIsLatin1Supplement=wasmExports.xmlUCSIsLatin1Supplement)(e),Module._xmlUCSIsLatinExtendedA=e=>(Module._xmlUCSIsLatinExtendedA=wasmExports.xmlUCSIsLatinExtendedA)(e),Module._xmlUCSIsLatinExtendedB=e=>(Module._xmlUCSIsLatinExtendedB=wasmExports.xmlUCSIsLatinExtendedB)(e),Module._xmlUCSIsLatinExtendedAdditional=e=>(Module._xmlUCSIsLatinExtendedAdditional=wasmExports.xmlUCSIsLatinExtendedAdditional)(e),Module._xmlUCSIsLetterlikeSymbols=e=>(Module._xmlUCSIsLetterlikeSymbols=wasmExports.xmlUCSIsLetterlikeSymbols)(e),Module._xmlUCSIsLimbu=e=>(Module._xmlUCSIsLimbu=wasmExports.xmlUCSIsLimbu)(e),Module._xmlUCSIsLinearBIdeograms=e=>(Module._xmlUCSIsLinearBIdeograms=wasmExports.xmlUCSIsLinearBIdeograms)(e),Module._xmlUCSIsLinearBSyllabary=e=>(Module._xmlUCSIsLinearBSyllabary=wasmExports.xmlUCSIsLinearBSyllabary)(e),Module._xmlUCSIsLowSurrogates=e=>(Module._xmlUCSIsLowSurrogates=wasmExports.xmlUCSIsLowSurrogates)(e),Module._xmlUCSIsMalayalam=e=>(Module._xmlUCSIsMalayalam=wasmExports.xmlUCSIsMalayalam)(e),Module._xmlUCSIsMathematicalAlphanumericSymbols=e=>(Module._xmlUCSIsMathematicalAlphanumericSymbols=wasmExports.xmlUCSIsMathematicalAlphanumericSymbols)(e),Module._xmlUCSIsMathematicalOperators=e=>(Module._xmlUCSIsMathematicalOperators=wasmExports.xmlUCSIsMathematicalOperators)(e),Module._xmlUCSIsMiscellaneousMathematicalSymbolsA=e=>(Module._xmlUCSIsMiscellaneousMathematicalSymbolsA=wasmExports.xmlUCSIsMiscellaneousMathematicalSymbolsA)(e),Module._xmlUCSIsMiscellaneousMathematicalSymbolsB=e=>(Module._xmlUCSIsMiscellaneousMathematicalSymbolsB=wasmExports.xmlUCSIsMiscellaneousMathematicalSymbolsB)(e),Module._xmlUCSIsMiscellaneousSymbols=e=>(Module._xmlUCSIsMiscellaneousSymbols=wasmExports.xmlUCSIsMiscellaneousSymbols)(e),Module._xmlUCSIsMiscellaneousSymbolsandArrows=e=>(Module._xmlUCSIsMiscellaneousSymbolsandArrows=wasmExports.xmlUCSIsMiscellaneousSymbolsandArrows)(e),Module._xmlUCSIsMiscellaneousTechnical=e=>(Module._xmlUCSIsMiscellaneousTechnical=wasmExports.xmlUCSIsMiscellaneousTechnical)(e),Module._xmlUCSIsMongolian=e=>(Module._xmlUCSIsMongolian=wasmExports.xmlUCSIsMongolian)(e),Module._xmlUCSIsMusicalSymbols=e=>(Module._xmlUCSIsMusicalSymbols=wasmExports.xmlUCSIsMusicalSymbols)(e),Module._xmlUCSIsMyanmar=e=>(Module._xmlUCSIsMyanmar=wasmExports.xmlUCSIsMyanmar)(e),Module._xmlUCSIsNumberForms=e=>(Module._xmlUCSIsNumberForms=wasmExports.xmlUCSIsNumberForms)(e),Module._xmlUCSIsOgham=e=>(Module._xmlUCSIsOgham=wasmExports.xmlUCSIsOgham)(e),Module._xmlUCSIsOldItalic=e=>(Module._xmlUCSIsOldItalic=wasmExports.xmlUCSIsOldItalic)(e),Module._xmlUCSIsOpticalCharacterRecognition=e=>(Module._xmlUCSIsOpticalCharacterRecognition=wasmExports.xmlUCSIsOpticalCharacterRecognition)(e),Module._xmlUCSIsOriya=e=>(Module._xmlUCSIsOriya=wasmExports.xmlUCSIsOriya)(e),Module._xmlUCSIsOsmanya=e=>(Module._xmlUCSIsOsmanya=wasmExports.xmlUCSIsOsmanya)(e),Module._xmlUCSIsPhoneticExtensions=e=>(Module._xmlUCSIsPhoneticExtensions=wasmExports.xmlUCSIsPhoneticExtensions)(e),Module._xmlUCSIsPrivateUse=e=>(Module._xmlUCSIsPrivateUse=wasmExports.xmlUCSIsPrivateUse)(e),Module._xmlUCSIsPrivateUseArea=e=>(Module._xmlUCSIsPrivateUseArea=wasmExports.xmlUCSIsPrivateUseArea)(e),Module._xmlUCSIsRunic=e=>(Module._xmlUCSIsRunic=wasmExports.xmlUCSIsRunic)(e),Module._xmlUCSIsShavian=e=>(Module._xmlUCSIsShavian=wasmExports.xmlUCSIsShavian)(e),Module._xmlUCSIsSinhala=e=>(Module._xmlUCSIsSinhala=wasmExports.xmlUCSIsSinhala)(e),Module._xmlUCSIsSmallFormVariants=e=>(Module._xmlUCSIsSmallFormVariants=wasmExports.xmlUCSIsSmallFormVariants)(e),Module._xmlUCSIsSpacingModifierLetters=e=>(Module._xmlUCSIsSpacingModifierLetters=wasmExports.xmlUCSIsSpacingModifierLetters)(e),Module._xmlUCSIsSpecials=e=>(Module._xmlUCSIsSpecials=wasmExports.xmlUCSIsSpecials)(e),Module._xmlUCSIsSuperscriptsandSubscripts=e=>(Module._xmlUCSIsSuperscriptsandSubscripts=wasmExports.xmlUCSIsSuperscriptsandSubscripts)(e),Module._xmlUCSIsSupplementalArrowsA=e=>(Module._xmlUCSIsSupplementalArrowsA=wasmExports.xmlUCSIsSupplementalArrowsA)(e),Module._xmlUCSIsSupplementalArrowsB=e=>(Module._xmlUCSIsSupplementalArrowsB=wasmExports.xmlUCSIsSupplementalArrowsB)(e),Module._xmlUCSIsSupplementalMathematicalOperators=e=>(Module._xmlUCSIsSupplementalMathematicalOperators=wasmExports.xmlUCSIsSupplementalMathematicalOperators)(e),Module._xmlUCSIsSupplementaryPrivateUseAreaA=e=>(Module._xmlUCSIsSupplementaryPrivateUseAreaA=wasmExports.xmlUCSIsSupplementaryPrivateUseAreaA)(e),Module._xmlUCSIsSupplementaryPrivateUseAreaB=e=>(Module._xmlUCSIsSupplementaryPrivateUseAreaB=wasmExports.xmlUCSIsSupplementaryPrivateUseAreaB)(e),Module._xmlUCSIsSyriac=e=>(Module._xmlUCSIsSyriac=wasmExports.xmlUCSIsSyriac)(e),Module._xmlUCSIsTagalog=e=>(Module._xmlUCSIsTagalog=wasmExports.xmlUCSIsTagalog)(e),Module._xmlUCSIsTagbanwa=e=>(Module._xmlUCSIsTagbanwa=wasmExports.xmlUCSIsTagbanwa)(e),Module._xmlUCSIsTags=e=>(Module._xmlUCSIsTags=wasmExports.xmlUCSIsTags)(e),Module._xmlUCSIsTaiLe=e=>(Module._xmlUCSIsTaiLe=wasmExports.xmlUCSIsTaiLe)(e),Module._xmlUCSIsTaiXuanJingSymbols=e=>(Module._xmlUCSIsTaiXuanJingSymbols=wasmExports.xmlUCSIsTaiXuanJingSymbols)(e),Module._xmlUCSIsTamil=e=>(Module._xmlUCSIsTamil=wasmExports.xmlUCSIsTamil)(e),Module._xmlUCSIsTelugu=e=>(Module._xmlUCSIsTelugu=wasmExports.xmlUCSIsTelugu)(e),Module._xmlUCSIsThaana=e=>(Module._xmlUCSIsThaana=wasmExports.xmlUCSIsThaana)(e),Module._xmlUCSIsThai=e=>(Module._xmlUCSIsThai=wasmExports.xmlUCSIsThai)(e),Module._xmlUCSIsTibetan=e=>(Module._xmlUCSIsTibetan=wasmExports.xmlUCSIsTibetan)(e),Module._xmlUCSIsUgaritic=e=>(Module._xmlUCSIsUgaritic=wasmExports.xmlUCSIsUgaritic)(e),Module._xmlUCSIsUnifiedCanadianAboriginalSyllabics=e=>(Module._xmlUCSIsUnifiedCanadianAboriginalSyllabics=wasmExports.xmlUCSIsUnifiedCanadianAboriginalSyllabics)(e),Module._xmlUCSIsVariationSelectors=e=>(Module._xmlUCSIsVariationSelectors=wasmExports.xmlUCSIsVariationSelectors)(e),Module._xmlUCSIsVariationSelectorsSupplement=e=>(Module._xmlUCSIsVariationSelectorsSupplement=wasmExports.xmlUCSIsVariationSelectorsSupplement)(e),Module._xmlUCSIsYiRadicals=e=>(Module._xmlUCSIsYiRadicals=wasmExports.xmlUCSIsYiRadicals)(e),Module._xmlUCSIsYiSyllables=e=>(Module._xmlUCSIsYiSyllables=wasmExports.xmlUCSIsYiSyllables)(e),Module._xmlUCSIsYijingHexagramSymbols=e=>(Module._xmlUCSIsYijingHexagramSymbols=wasmExports.xmlUCSIsYijingHexagramSymbols)(e),Module._xmlUCSIsCatCs=e=>(Module._xmlUCSIsCatCs=wasmExports.xmlUCSIsCatCs)(e),Module.___small_fprintf=(e,t,I)=>(Module.___small_fprintf=wasmExports.__small_fprintf)(e,t,I),Module._xmlXPathBooleanFunction=(e,t)=>(Module._xmlXPathBooleanFunction=wasmExports.xmlXPathBooleanFunction)(e,t),Module._xmlXPathCeilingFunction=(e,t)=>(Module._xmlXPathCeilingFunction=wasmExports.xmlXPathCeilingFunction)(e,t),Module._xmlXPathCountFunction=(e,t)=>(Module._xmlXPathCountFunction=wasmExports.xmlXPathCountFunction)(e,t),Module._xmlXPathConcatFunction=(e,t)=>(Module._xmlXPathConcatFunction=wasmExports.xmlXPathConcatFunction)(e,t),Module._xmlXPathContainsFunction=(e,t)=>(Module._xmlXPathContainsFunction=wasmExports.xmlXPathContainsFunction)(e,t),Module._xmlXPathIdFunction=(e,t)=>(Module._xmlXPathIdFunction=wasmExports.xmlXPathIdFunction)(e,t),Module._xmlXPathFalseFunction=(e,t)=>(Module._xmlXPathFalseFunction=wasmExports.xmlXPathFalseFunction)(e,t),Module._xmlXPathFloorFunction=(e,t)=>(Module._xmlXPathFloorFunction=wasmExports.xmlXPathFloorFunction)(e,t),Module._xmlXPathLastFunction=(e,t)=>(Module._xmlXPathLastFunction=wasmExports.xmlXPathLastFunction)(e,t),Module._xmlXPathLangFunction=(e,t)=>(Module._xmlXPathLangFunction=wasmExports.xmlXPathLangFunction)(e,t),Module._xmlXPathLocalNameFunction=(e,t)=>(Module._xmlXPathLocalNameFunction=wasmExports.xmlXPathLocalNameFunction)(e,t),Module._xmlXPathNotFunction=(e,t)=>(Module._xmlXPathNotFunction=wasmExports.xmlXPathNotFunction)(e,t),Module._xmlXPathNamespaceURIFunction=(e,t)=>(Module._xmlXPathNamespaceURIFunction=wasmExports.xmlXPathNamespaceURIFunction)(e,t),Module._xmlXPathNormalizeFunction=(e,t)=>(Module._xmlXPathNormalizeFunction=wasmExports.xmlXPathNormalizeFunction)(e,t),Module._xmlXPathNumberFunction=(e,t)=>(Module._xmlXPathNumberFunction=wasmExports.xmlXPathNumberFunction)(e,t),Module._xmlXPathPositionFunction=(e,t)=>(Module._xmlXPathPositionFunction=wasmExports.xmlXPathPositionFunction)(e,t),Module._xmlXPathRoundFunction=(e,t)=>(Module._xmlXPathRoundFunction=wasmExports.xmlXPathRoundFunction)(e,t),Module._xmlXPathStringFunction=(e,t)=>(Module._xmlXPathStringFunction=wasmExports.xmlXPathStringFunction)(e,t),Module._xmlXPathStringLengthFunction=(e,t)=>(Module._xmlXPathStringLengthFunction=wasmExports.xmlXPathStringLengthFunction)(e,t),Module._xmlXPathStartsWithFunction=(e,t)=>(Module._xmlXPathStartsWithFunction=wasmExports.xmlXPathStartsWithFunction)(e,t),Module._xmlXPathSubstringFunction=(e,t)=>(Module._xmlXPathSubstringFunction=wasmExports.xmlXPathSubstringFunction)(e,t),Module._xmlXPathSubstringBeforeFunction=(e,t)=>(Module._xmlXPathSubstringBeforeFunction=wasmExports.xmlXPathSubstringBeforeFunction)(e,t),Module._xmlXPathSubstringAfterFunction=(e,t)=>(Module._xmlXPathSubstringAfterFunction=wasmExports.xmlXPathSubstringAfterFunction)(e,t),Module._xmlXPathSumFunction=(e,t)=>(Module._xmlXPathSumFunction=wasmExports.xmlXPathSumFunction)(e,t),Module._xmlXPathTrueFunction=(e,t)=>(Module._xmlXPathTrueFunction=wasmExports.xmlXPathTrueFunction)(e,t),Module._xmlXPathTranslateFunction=(e,t)=>(Module._xmlXPathTranslateFunction=wasmExports.xmlXPathTranslateFunction)(e,t),Module._xmlXPathNextSelf=(e,t)=>(Module._xmlXPathNextSelf=wasmExports.xmlXPathNextSelf)(e,t),Module._xmlXPathNextChild=(e,t)=>(Module._xmlXPathNextChild=wasmExports.xmlXPathNextChild)(e,t),Module._xmlXPathNextDescendant=(e,t)=>(Module._xmlXPathNextDescendant=wasmExports.xmlXPathNextDescendant)(e,t),Module._xmlXPathNextDescendantOrSelf=(e,t)=>(Module._xmlXPathNextDescendantOrSelf=wasmExports.xmlXPathNextDescendantOrSelf)(e,t),Module._xmlXPathNextParent=(e,t)=>(Module._xmlXPathNextParent=wasmExports.xmlXPathNextParent)(e,t),Module._xmlXPathNextAncestor=(e,t)=>(Module._xmlXPathNextAncestor=wasmExports.xmlXPathNextAncestor)(e,t),Module._xmlXPathNextAncestorOrSelf=(e,t)=>(Module._xmlXPathNextAncestorOrSelf=wasmExports.xmlXPathNextAncestorOrSelf)(e,t),Module._xmlXPathNextFollowingSibling=(e,t)=>(Module._xmlXPathNextFollowingSibling=wasmExports.xmlXPathNextFollowingSibling)(e,t),Module._xmlXPathNextPrecedingSibling=(e,t)=>(Module._xmlXPathNextPrecedingSibling=wasmExports.xmlXPathNextPrecedingSibling)(e,t),Module._xmlXPathNextFollowing=(e,t)=>(Module._xmlXPathNextFollowing=wasmExports.xmlXPathNextFollowing)(e,t),Module._xmlXPathNextNamespace=(e,t)=>(Module._xmlXPathNextNamespace=wasmExports.xmlXPathNextNamespace)(e,t),Module._xmlXPathNextAttribute=(e,t)=>(Module._xmlXPathNextAttribute=wasmExports.xmlXPathNextAttribute)(e,t),Module._zcalloc=(e,t,I)=>(Module._zcalloc=wasmExports.zcalloc)(e,t,I),Module._zcfree=(e,t)=>(Module._zcfree=wasmExports.zcfree)(e,t),Module._strerror=e=>(Module._strerror=wasmExports.strerror)(e);var ___dl_seterr=(e,t)=>(___dl_seterr=wasmExports.__dl_seterr)(e,t);Module._putc=(e,t)=>(Module._putc=wasmExports.putc)(e,t),Module._gmtime=e=>(Module._gmtime=wasmExports.gmtime)(e);var _htonl=e=>(_htonl=wasmExports.htonl)(e),_htons=e=>(_htons=wasmExports.htons)(e);Module._ioctl=(e,t,I)=>(Module._ioctl=wasmExports.ioctl)(e,t,I);var _emscripten_builtin_memalign=(e,t)=>(_emscripten_builtin_memalign=wasmExports.emscripten_builtin_memalign)(e,t),_ntohs=e=>(_ntohs=wasmExports.ntohs)(e);Module._srand=e=>(Module._srand=wasmExports.srand)(e),Module._rand=()=>(Module._rand=wasmExports.rand)();var __emscripten_timeout=(e,t)=>(__emscripten_timeout=wasmExports._emscripten_timeout)(e,t);Module.___floatsitf=(e,t)=>(Module.___floatsitf=wasmExports.__floatsitf)(e,t),Module.___multf3=(e,t,I,B,tr)=>(Module.___multf3=wasmExports.__multf3)(e,t,I,B,tr),Module.___extenddftf2=(e,t)=>(Module.___extenddftf2=wasmExports.__extenddftf2)(e,t),Module.___getf2=(e,t,I,B)=>(Module.___getf2=wasmExports.__getf2)(e,t,I,B),Module.___subtf3=(e,t,I,B,tr)=>(Module.___subtf3=wasmExports.__subtf3)(e,t,I,B,tr),Module.___letf2=(e,t,I,B)=>(Module.___letf2=wasmExports.__letf2)(e,t,I,B),Module.___lttf2=(e,t,I,B)=>(Module.___lttf2=wasmExports.__lttf2)(e,t,I,B);var _setThrew=(e,t)=>(_setThrew=wasmExports.setThrew)(e,t),__emscripten_tempret_set=e=>(__emscripten_tempret_set=wasmExports._emscripten_tempret_set)(e),__emscripten_tempret_get=()=>(__emscripten_tempret_get=wasmExports._emscripten_tempret_get)();Module.___fixtfsi=(e,t)=>(Module.___fixtfsi=wasmExports.__fixtfsi)(e,t);var __emscripten_stack_restore=e=>(__emscripten_stack_restore=wasmExports._emscripten_stack_restore)(e),__emscripten_stack_alloc=e=>(__emscripten_stack_alloc=wasmExports._emscripten_stack_alloc)(e),_emscripten_stack_get_current=()=>(_emscripten_stack_get_current=wasmExports.emscripten_stack_get_current)();Module._ScanKeywords=18770052,Module._stderr=18792480,Module._stdout=18792784,Module._TopMemoryContext=18830716,Module._MainLWLockArray=18800668,Module._MyProc=18802328,Module._MyProcPid=18824228,Module._MyLatch=18824260,Module._CurrentMemoryContext=18830712,Module._InterruptPending=18824092,Module._pg_global_prng_state=18936304,Module._CurrentResourceOwner=18830692,Module._InterruptHoldoffCount=18824132,Module._IsUnderPostmaster=18824165,Module._wal_level=18758340,Module._MyDatabaseId=18824148,Module._error_context_stack=18816816,Module._PG_exception_stack=18816820,Module.___THREW__=18950052,Module.___threwValue=18950056,Module._ShmemVariableCache=18849760,Module._shmem_startup_hook=18794508,Module._debug_query_string=18848300,Module._CritSectionCount=18824140,Module._old_snapshot_threshold=18823756,Module._TopTransactionResourceOwner=18830700,Module._LocalBufferBlockPointers=18800556,Module._BufferBlocks=18795304,Module._pgBufferUsage=18813728,Module._GUC_check_errdetail_string=18814680,Module._NBuffers=18690456,Module._BufferDescriptors=18795300,Module._ParallelWorkerNumber=18767008,Module._stdin=18792632,Module._ScanKeywordTokens=17487664,Module._post_parse_analyze_hook=18802584,Module._progname=18848060,Module._DataDir=18824144,Module._MyStartTime=18824232,Module._MyProcPort=18824248,Module._Log_directory=18803120,Module._Log_filename=18803124,Module._ConfigReloadPending=18803272,Module._ShutdownRequestPending=18803276,Module._process_shared_preload_libraries_in_progress=18824080,Module._wal_segment_size=18758360,Module._application_name=18815988,Module._XactIsoLevel=18758700,Module._RmgrTable=18758816,Module._CacheMemoryContext=18830728,Module._TopTransactionContext=18830736,Module._TTSOpsVirtual=18638668,Module._WalReceiverFunctions=18803712,Module._TTSOpsMinimalTuple=18638764,Module._cluster_name=18640444,Module._work_mem=18690432,Module._ClientAuthentication_hook=18804032,Module._cma_rsize=18848108,Module._SOCKET_DATA=18854312,Module._SOCKET_FILE=18854308,Module._TTSOpsHeapTuple=18638716,Module._SnapshotAnyData=18690240,Module._ExecutorStart_hook=18813600,Module._ExecutorRun_hook=18813604,Module._ExecutorFinish_hook=18813608,Module._ExecutorEnd_hook=18813612,Module._SPI_processed=18813624,Module._SPI_tuptable=18813632,Module._SPI_result=18813636,Module._pgWalUsage=18813840,Module._cpu_operator_cost=18638912,Module._planner_hook=18813876,Module._maintenance_work_mem=18690448,Module._max_parallel_maintenance_workers=18690452,Module._cpu_tuple_cost=18638896,Module._seq_page_cost=18638880,Module._check_function_bodies=18640389,Module._quote_all_identifiers=18848065,Module._extra_float_digits=18692128,Module._IntervalStyle=18824172,Module._pg_crc32_table=18115504,Module._oldSnapshotControl=18823760,Module._shmem_request_hook=18824084,Module._DateStyle=18690420,Module._pg_number_of_ones=18433360,Module._xmlStructuredError=18936668,Module._xmlStructuredErrorContext=18936676,Module._xmlGenericErrorContext=18936672,Module._xmlGenericError=18774356,Module._xmlIsBaseCharGroup=18774120,Module._xmlIsDigitGroup=18774152,Module._xmlIsCombiningGroup=18774136,Module._xmlIsExtenderGroup=18774168,Module._xmlFree=18774320,Module._ProcessUtility_hook=18848012,Module._single_mode_feed=18848076,Module._cma_wsize=18848116,Module._check_password_hook=18850784,Module._IDB_STAGE=18854320,Module._IDB_PIPE_FP=18854316,Module._pg_scram_mech=18774064,Module._pg_g_threadlock=18772168,Module._pgresStatus=18773856,Module._xmlIsPubidChar_tab=18433648,Module._xmlGetWarningsDefaultValue=18774348,Module._xmlMalloc=18774324,Module._xmlRealloc=18774332,Module._xmlLastError=18936688,Module._xmlMallocAtomic=18774328,Module._xmlMemStrdup=18774336,Module._xmlBufferAllocScheme=18774340,Module._xmlDefaultBufferSize=18774344,Module._xmlParserDebugEntities=18936628,Module._xmlDoValidityCheckingDefaultValue=18936632,Module._xmlLoadExtDtdDefaultValue=18936636,Module._xmlPedanticParserDefaultValue=18936640,Module._xmlLineNumbersDefaultValue=18936644,Module._xmlKeepBlanksDefaultValue=18774352,Module._xmlSubstituteEntitiesDefaultValue=18936648,Module._xmlRegisterNodeDefaultValue=18936652,Module._xmlDeregisterNodeDefaultValue=18936656,Module._xmlParserInputBufferCreateFilenameValue=18936660,Module._xmlOutputBufferCreateFilenameValue=18936664,Module._xmlIndentTreeOutput=18774360,Module._xmlTreeIndentString=18774364,Module._xmlSaveNoEmptyTags=18936680,Module._xmlDefaultSAXHandler=18774368,Module._xmlDefaultSAXLocator=18774480,Module._xmlParserMaxDepth=18775140,Module._xmlStringText=18435456,Module._xmlStringComment=18435471,Module._xmlStringTextNoenc=18435461,Module._xmlXPathNAN=18937352,Module._xmlXPathNINF=18937368,Module._xmlXPathPINF=18937360,Module._z_errmsg=18791696,Module.__length_code=18455120,Module.__dist_code=18454608;function invoke_i(e){var t=stackSave();try{return getWasmTableEntry(e)()}catch(I){if(stackRestore(t),I!==I+0)throw I;_setThrew(1,0)}}function invoke_v(e){var t=stackSave();try{getWasmTableEntry(e)()}catch(I){if(stackRestore(t),I!==I+0)throw I;_setThrew(1,0)}}function invoke_vi(e,t){var I=stackSave();try{getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;_setThrew(1,0)}}function invoke_iii(e,t,I){var B=stackSave();try{return getWasmTableEntry(e)(t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;_setThrew(1,0)}}function invoke_iiiiii(e,t,I,B,tr,rr){var ir=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr)}catch(lr){if(stackRestore(ir),lr!==lr+0)throw lr;_setThrew(1,0)}}function invoke_viii(e,t,I,B){var tr=stackSave();try{getWasmTableEntry(e)(t,I,B)}catch(rr){if(stackRestore(tr),rr!==rr+0)throw rr;_setThrew(1,0)}}function invoke_viiiiiii(e,t,I,B,tr,rr,ir,lr){var _r=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr)}catch(dr){if(stackRestore(_r),dr!==dr+0)throw dr;_setThrew(1,0)}}function invoke_iiii(e,t,I,B){var tr=stackSave();try{return getWasmTableEntry(e)(t,I,B)}catch(rr){if(stackRestore(tr),rr!==rr+0)throw rr;_setThrew(1,0)}}function invoke_viiii(e,t,I,B,tr){var rr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr)}catch(ir){if(stackRestore(rr),ir!==ir+0)throw ir;_setThrew(1,0)}}function invoke_iiiii(e,t,I,B,tr){var rr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr)}catch(ir){if(stackRestore(rr),ir!==ir+0)throw ir;_setThrew(1,0)}}function invoke_vii(e,t,I){var B=stackSave();try{getWasmTableEntry(e)(t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;_setThrew(1,0)}}function invoke_ii(e,t){var I=stackSave();try{return getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;_setThrew(1,0)}}function invoke_viiiiiiii(e,t,I,B,tr,rr,ir,lr,_r){var dr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r)}catch(fr){if(stackRestore(dr),fr!==fr+0)throw fr;_setThrew(1,0)}}function invoke_viiiii(e,t,I,B,tr,rr){var ir=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr)}catch(lr){if(stackRestore(ir),lr!==lr+0)throw lr;_setThrew(1,0)}}function invoke_ij(e,t){var I=stackSave();try{return getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;_setThrew(1,0)}}function invoke_ji(e,t){var I=stackSave();try{return getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;return _setThrew(1,0),0n}}function invoke_ijiiiiii(e,t,I,B,tr,rr,ir,lr){var _r=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr)}catch(dr){if(stackRestore(_r),dr!==dr+0)throw dr;_setThrew(1,0)}}function invoke_vij(e,t,I){var B=stackSave();try{getWasmTableEntry(e)(t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;_setThrew(1,0)}}function invoke_vj(e,t){var I=stackSave();try{getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;_setThrew(1,0)}}function invoke_viijii(e,t,I,B,tr,rr){var ir=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr)}catch(lr){if(stackRestore(ir),lr!==lr+0)throw lr;_setThrew(1,0)}}function invoke_iiiiiji(e,t,I,B,tr,rr,ir){var lr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir)}catch(_r){if(stackRestore(lr),_r!==_r+0)throw _r;_setThrew(1,0)}}function invoke_viijiiii(e,t,I,B,tr,rr,ir,lr){var _r=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr)}catch(dr){if(stackRestore(_r),dr!==dr+0)throw dr;_setThrew(1,0)}}function invoke_viij(e,t,I,B){var tr=stackSave();try{getWasmTableEntry(e)(t,I,B)}catch(rr){if(stackRestore(tr),rr!==rr+0)throw rr;_setThrew(1,0)}}function invoke_jiiiiiiii(e,t,I,B,tr,rr,ir,lr,_r){var dr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r)}catch(fr){if(stackRestore(dr),fr!==fr+0)throw fr;return _setThrew(1,0),0n}}function invoke_jiiiii(e,t,I,B,tr,rr){var ir=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr)}catch(lr){if(stackRestore(ir),lr!==lr+0)throw lr;return _setThrew(1,0),0n}}function invoke_iiiiiiiii(e,t,I,B,tr,rr,ir,lr,_r){var dr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r)}catch(fr){if(stackRestore(dr),fr!==fr+0)throw fr;_setThrew(1,0)}}function invoke_vji(e,t,I){var B=stackSave();try{getWasmTableEntry(e)(t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;_setThrew(1,0)}}function invoke_iiiijii(e,t,I,B,tr,rr,ir){var lr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir)}catch(_r){if(stackRestore(lr),_r!==_r+0)throw _r;_setThrew(1,0)}}function invoke_vijiji(e,t,I,B,tr,rr){var ir=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr)}catch(lr){if(stackRestore(ir),lr!==lr+0)throw lr;_setThrew(1,0)}}function invoke_viji(e,t,I,B){var tr=stackSave();try{getWasmTableEntry(e)(t,I,B)}catch(rr){if(stackRestore(tr),rr!==rr+0)throw rr;_setThrew(1,0)}}function invoke_iiij(e,t,I,B){var tr=stackSave();try{return getWasmTableEntry(e)(t,I,B)}catch(rr){if(stackRestore(tr),rr!==rr+0)throw rr;_setThrew(1,0)}}function invoke_iiiiiiii(e,t,I,B,tr,rr,ir,lr){var _r=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr)}catch(dr){if(stackRestore(_r),dr!==dr+0)throw dr;_setThrew(1,0)}}function invoke_iiiiiii(e,t,I,B,tr,rr,ir){var lr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir)}catch(_r){if(stackRestore(lr),_r!==_r+0)throw _r;_setThrew(1,0)}}function invoke_di(e,t){var I=stackSave();try{return getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;_setThrew(1,0)}}function invoke_id(e,t){var I=stackSave();try{return getWasmTableEntry(e)(t)}catch(B){if(stackRestore(I),B!==B+0)throw B;_setThrew(1,0)}}function invoke_ijiiiii(e,t,I,B,tr,rr,ir){var lr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir)}catch(_r){if(stackRestore(lr),_r!==_r+0)throw _r;_setThrew(1,0)}}function invoke_jiiii(e,t,I,B,tr){var rr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr)}catch(ir){if(stackRestore(rr),ir!==ir+0)throw ir;return _setThrew(1,0),0n}}function invoke_viiiiii(e,t,I,B,tr,rr,ir){var lr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr,ir)}catch(_r){if(stackRestore(lr),_r!==_r+0)throw _r;_setThrew(1,0)}}function invoke_viiiiiiiiiiii(e,t,I,B,tr,rr,ir,lr,_r,dr,fr,wr,xr){var vr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r,dr,fr,wr,xr)}catch(Mr){if(stackRestore(vr),Mr!==Mr+0)throw Mr;_setThrew(1,0)}}function invoke_jii(e,t,I){var B=stackSave();try{return getWasmTableEntry(e)(t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;return _setThrew(1,0),0n}}function invoke_iiiij(e,t,I,B,tr){var rr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr)}catch(ir){if(stackRestore(rr),ir!==ir+0)throw ir;_setThrew(1,0)}}function invoke_iiiiiiiiii(e,t,I,B,tr,rr,ir,lr,_r,dr){var fr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r,dr)}catch(wr){if(stackRestore(fr),wr!==wr+0)throw wr;_setThrew(1,0)}}function invoke_viiji(e,t,I,B,tr){var rr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr)}catch(ir){if(stackRestore(rr),ir!==ir+0)throw ir;_setThrew(1,0)}}function invoke_iiji(e,t,I,B){var tr=stackSave();try{return getWasmTableEntry(e)(t,I,B)}catch(rr){if(stackRestore(tr),rr!==rr+0)throw rr;_setThrew(1,0)}}function invoke_vid(e,t,I){var B=stackSave();try{getWasmTableEntry(e)(t,I)}catch(tr){if(stackRestore(B),tr!==tr+0)throw tr;_setThrew(1,0)}}function invoke_viiiiiiiii(e,t,I,B,tr,rr,ir,lr,_r,dr){var fr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r,dr)}catch(wr){if(stackRestore(fr),wr!==wr+0)throw wr;_setThrew(1,0)}}function invoke_viiij(e,t,I,B,tr){var rr=stackSave();try{getWasmTableEntry(e)(t,I,B,tr)}catch(ir){if(stackRestore(rr),ir!==ir+0)throw ir;_setThrew(1,0)}}function invoke_iiiiiiiiiiiiiiiii(e,t,I,B,tr,rr,ir,lr,_r,dr,fr,wr,xr,vr,Mr,Ar,Ir){var Cr=stackSave();try{return getWasmTableEntry(e)(t,I,B,tr,rr,ir,lr,_r,dr,fr,wr,xr,vr,Mr,Ar,Ir)}catch(gr){if(stackRestore(Cr),gr!==gr+0)throw gr;_setThrew(1,0)}}Module.addRunDependency=addRunDependency,Module.removeRunDependency=removeRunDependency,Module.callMain=callMain,Module.ccall=ccall,Module.cwrap=cwrap,Module.setValue=setValue,Module.getValue=getValue,Module.UTF8ToString=UTF8ToString,Module.stringToNewUTF8=stringToNewUTF8,Module.stringToUTF8OnStack=stringToUTF8OnStack,Module.FS_createPreloadedFile=FS_createPreloadedFile,Module.FS_unlink=FS_unlink,Module.FS_createPath=FS_createPath,Module.FS_createDevice=FS_createDevice,Module.FS=FS,Module.FS_createDataFile=FS_createDataFile,Module.FS_createLazyFile=FS_createLazyFile;var calledRun;dependenciesFulfilled=function e(){calledRun||run(),calledRun||(dependenciesFulfilled=e)};function callMain(e=[]){var t=resolveGlobalSymbol("main").sym;if(t){e.unshift(thisProgram);var I=e.length,B=stackAlloc((I+1)*4),tr=B;e.forEach(ir=>{HEAPU32[tr>>2]=stringToUTF8OnStack(ir),tr+=4}),HEAPU32[tr>>2]=0;try{var rr=t(I,B);return exitJS(rr,!0),rr}catch(ir){return handleException(ir)}}}function run(e=arguments_){if(runDependencies>0||(preRun(),runDependencies>0))return;function t(){var I;calledRun||(calledRun=!0,Module.calledRun=!0,!ABORT&&(initRuntime(),preMain(),readyPromiseResolve(Module),(I=Module.onRuntimeInitialized)==null||I.call(Module),shouldRunNow&&callMain(e),postRun()))}Module.setStatus?(Module.setStatus("Running..."),setTimeout(()=>{setTimeout(()=>Module.setStatus(""),1),t()},1)):t()}if(Module.preInit)for(typeof Module.preInit=="function"&&(Module.preInit=[Module.preInit]);Module.preInit.length>0;)Module.preInit.pop()();var shouldRunNow=!0;return Module.noInitialRun&&(shouldRunNow=!1),run(),moduleRtn=readyPromise,moduleRtn}})(),ke=Qe,Te=ke,Y,W,j,J,$,_e,ie,me,Z,ae,oe,se,V,G,k,K,O,qe,re,pe=class vs extends z{constructor(t={},I={}){super(),R$2(this,O),R$2(this,Y,!1),R$2(this,W,!1),R$2(this,j,!1),R$2(this,J,!1),R$2(this,$,!1),R$2(this,_e,new H),R$2(this,ie,new H),R$2(this,me,new H),R$2(this,Z,!1),this.debug=0,R$2(this,ae),R$2(this,oe,[]),R$2(this,se,new ye),R$2(this,V),R$2(this,G),R$2(this,k,new Map),R$2(this,K,new Set),typeof t=="string"?I={dataDir:t,...I}:I=t,this.dataDir=I.dataDir,I.parsers!==void 0&&(this.parsers={...this.parsers,...I.parsers}),I.serializers!==void 0&&(this.serializers={...this.serializers,...I.serializers}),(I==null?void 0:I.debug)!==void 0&&(this.debug=I.debug),(I==null?void 0:I.relaxedDurability)!==void 0&&x$2(this,$,I.relaxedDurability),x$2(this,ae,I.extensions??{}),this.waitReady=T(this,O,qe).call(this,I??{})}static async create(t,I){let B=typeof t=="string"?{dataDir:t,...I??{}}:t??{},tr=new vs(B);return await tr.waitReady,tr}get Module(){return this.mod}get ready(){return h$1(this,Y)&&!h$1(this,W)&&!h$1(this,j)}get closed(){return h$1(this,j)}async close(){await this._checkReady(),x$2(this,W,!0);for(let t of h$1(this,oe))await t();try{await this.execProtocol(O$1.end()),this.mod._pg_shutdown()}catch(t){let I=t;if(!(I.name==="ExitStatus"&&I.status===0))throw t}await this.fs.closeFs(),x$2(this,j,!0),x$2(this,W,!1)}async[Symbol.asyncDispose](){await this.close()}async _handleBlob(t){x$2(this,V,t?await t.arrayBuffer():void 0)}async _cleanupBlob(){x$2(this,V,void 0)}async _getWrittenBlob(){if(!h$1(this,G))return;let t=new Blob(h$1(this,G));return x$2(this,G,void 0),t}async _checkReady(){if(h$1(this,W))throw new Error("PGlite is closing");if(h$1(this,j))throw new Error("PGlite is closed");h$1(this,Y)||await this.waitReady}execProtocolRawSync(t){let I=t.length,B=this.mod;B._interactive_write(I),B.HEAPU8.set(t,1),B._interactive_one();let tr=I+2,rr=tr+B._interactive_read();return B.HEAPU8.subarray(tr,rr)}async execProtocolRaw(t,{syncToFs:I=!0}={}){let B=t.length,tr=this.mod;tr._interactive_write(B),tr.HEAPU8.set(t,1),tr._interactive_one();let rr=B+2,ir=rr+tr._interactive_read(),lr=tr.HEAPU8.subarray(rr,ir);return I&&await this.syncToFs(),lr}async execProtocol(t,{syncToFs:I=!0,throwOnError:B=!0,onNotice:tr}={}){let rr=await this.execProtocolRaw(t,{syncToFs:I}),ir=[];return h$1(this,se).parse(rr,lr=>{if(lr instanceof E){if(x$2(this,se,new ye),B)throw lr}else if(lr instanceof ne)this.debug>0&&console.warn(lr),tr&&tr(lr);else if(lr instanceof ee$1)switch(lr.text){case"BEGIN":x$2(this,J,!0);break;case"COMMIT":case"ROLLBACK":x$2(this,J,!1);break}else if(lr instanceof X){let _r=h$1(this,k).get(lr.channel);_r&&_r.forEach(dr=>{queueMicrotask(()=>dr(lr.payload))}),h$1(this,K).forEach(dr=>{queueMicrotask(()=>dr(lr.channel,lr.payload))})}ir.push(lr)}),{messages:ir,data:rr}}isInTransaction(){return h$1(this,J)}async syncToFs(){if(h$1(this,Z))return;x$2(this,Z,!0);let t=async()=>{await h$1(this,me).runExclusive(async()=>{x$2(this,Z,!1),await this.fs.syncToFs(h$1(this,$))})};h$1(this,$)?t():await t()}async listen(t,I){var tr;let B=Nr(t);h$1(this,k).has(B)||h$1(this,k).set(B,new Set),h$1(this,k).get(B).add(I);try{await this.exec(`LISTEN ${t}`)}catch(rr){throw h$1(this,k).get(B).delete(I),((tr=h$1(this,k).get(B))==null?void 0:tr.size)===0&&h$1(this,k).delete(B),rr}return async()=>{await this.unlisten(B,I)}}async unlisten(t,I){var tr,rr;let B=Nr(t);I?((tr=h$1(this,k).get(B))==null||tr.delete(I),((rr=h$1(this,k).get(B))==null?void 0:rr.size)===0&&(await this.exec(`UNLISTEN ${t}`),h$1(this,k).delete(B))):(await this.exec(`UNLISTEN ${t}`),h$1(this,k).delete(B))}onNotification(t){return h$1(this,K).add(t),()=>{h$1(this,K).delete(t)}}offNotification(t){h$1(this,K).delete(t)}async dumpDataDir(t){var B;let I=((B=this.dataDir)==null?void 0:B.split("/").pop())??"pgdata";return this.fs.dumpTar(I,t)}_runExclusiveQuery(t){return h$1(this,_e).runExclusive(t)}_runExclusiveTransaction(t){return h$1(this,ie).runExclusive(t)}async clone(){let t=await this.dumpDataDir("none");return new vs({loadDataDir:t})}};Y=new WeakMap,W=new WeakMap,j=new WeakMap,J=new WeakMap,$=new WeakMap,_e=new WeakMap,ie=new WeakMap,me=new WeakMap,Z=new WeakMap,ae=new WeakMap,oe=new WeakMap,se=new WeakMap,V=new WeakMap,G=new WeakMap,k=new WeakMap,K=new WeakMap,O=new WeakSet,qe=async function(e){if(e.fs)this.fs=e.fs;else{let{dataDir:dr,fsType:fr}=Fe(e.dataDir);this.fs=await Ae(dr,fr)}let t={},I=[],B=[`PGDATA=${C}`,`PREFIX=${Vr}`,`PGUSER=${e.username??"postgres"}`,`PGDATABASE=${e.database??"template1"}`,"MODE=REACT","REPL=N",...this.debug?["-d",this.debug.toString()]:[]];e.wasmModule||Rr();let tr=e.fsBundle?e.fsBundle.arrayBuffer():Er(),rr;tr.then(dr=>{rr=dr});let ir={WASM_PREFIX:Vr,arguments:B,INITIAL_MEMORY:e.initialMemory,noExitRuntime:!0,...this.debug>0?{print:console.info,printErr:console.error}:{print:()=>{},printErr:()=>{}},instantiateWasm:(dr,fr)=>(Tr(dr,e.wasmModule).then(({instance:wr,module:xr})=>{fr(wr,xr)}),{}),getPreloadedPackage:(dr,fr)=>{if(dr==="postgres.data"){if(rr.byteLength!==fr)throw new Error(`Invalid FS bundle size: ${rr.byteLength} !== ${fr}`);return rr}throw new Error(`Unknown package: ${dr}`)},preRun:[dr=>{let fr=dr.FS.makedev(64,0),wr={open:xr=>{},close:xr=>{},read:(xr,vr,Mr,Ar,Ir)=>{let Cr=h$1(this,V);if(!Cr)throw new Error("No /dev/blob File or Blob provided to read from");let gr=new Uint8Array(Cr);if(Ir>=gr.length)return 0;let hr=Math.min(gr.length-Ir,Ar);for(let yr=0;yr<hr;yr++)vr[Mr+yr]=gr[Ir+yr];return hr},write:(xr,vr,Mr,Ar,Ir)=>(h$1(this,G)??x$2(this,G,[]),h$1(this,G).push(vr.slice(Mr,Mr+Ar)),Ar),llseek:(xr,vr,Mr)=>{let Ar=h$1(this,V);if(!Ar)throw new Error("No /dev/blob File or Blob provided to llseek");let Ir=vr;if(Mr===1?Ir+=xr.position:Mr===2&&(Ir=new Uint8Array(Ar).length),Ir<0)throw new dr.FS.ErrnoError(28);return Ir}};dr.FS.registerDevice(fr,wr),dr.FS.mkdev("/dev/blob",fr)}]},{emscriptenOpts:lr}=await this.fs.init(this,ir);ir=lr;for(let[dr,fr]of Object.entries(h$1(this,ae)))if(fr instanceof URL)t[dr]=ge(fr);else{let wr=await fr.setup(this,ir);if(wr.emscriptenOpts&&(ir=wr.emscriptenOpts),wr.namespaceObj){let xr=this;xr[dr]=wr.namespaceObj}wr.bundlePath&&(t[dr]=ge(wr.bundlePath)),wr.init&&I.push(wr.init),wr.close&&h$1(this,oe).push(wr.close)}if(ir.pg_extensions=t,await tr,this.mod=await Te(ir),await this.fs.initialSyncFs(),e.loadDataDir){if(this.mod.FS.analyzePath(C+"/PG_VERSION").exists)throw new Error("Database already exists, cannot load from tarball");T(this,O,re).call(this,"pglite: loading data from tarball"),await ce$1(this.mod.FS,e.loadDataDir,C)}this.mod.FS.analyzePath(C+"/PG_VERSION").exists?T(this,O,re).call(this,"pglite: found DB, resuming"):T(this,O,re).call(this,"pglite: no db"),await Pe(this.mod,(...dr)=>T(this,O,re).call(this,...dr));let _r=this.mod._pg_initdb();if(!_r)throw new Error("INITDB failed to return value");if(_r&1)throw new Error("INITDB failed");if(_r&2){let dr=e.username??"postgres",fr=e.database??"template1";if(_r&4){if(!(_r&12))throw new Error("Invalid db/user combination")}else if(fr!=="template1"&&dr!=="postgres")throw new Error("INITDB created a new datadir, but an alternative db/user was requested")}await this.syncToFs(),x$2(this,Y,!0),await this.exec("SET search_path TO public;"),await this._initArrayTypes();for(let dr of I)await dr()},re=function(...e){this.debug>0&&console.log(...e)};var Ue=pe;u$1();const BOOTSTRAP_SQL=`
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`;function actAsSql(e){if(e&&!/^[0-9a-f-]{36}$/.test(e))throw new Error("bad user id");return e?`set role authenticated; select set_config('request.jwt.claim.sub', '${e}', false);`:"set role anon; select set_config('request.jwt.claim.sub', '', false);"}const RESET_ROLE_SQL="reset role; select set_config('request.jwt.claim.sub', '', false);",RUBRIC_A=[["שאלת חקר","group",3,"שלב 2: השאלה ותתי-השאלות.",["3: השאלה ספציפית, משמעותית, ומראה חשיבה ביקורתית עמוקה.","2: השאלה מספקת, אבל יכולה להיות ממוקדת יותר.","1: השאלה לא ברורה או מנוסחת באופן לקוי."]],["מקור טקסטואלי 1 וסיכומו","group",10,"שלב 4: מהימנות המקור והסיכום.",["9–10: המקור אמין, רלוונטי וברמה אקדמית. הנקודות המרכזיות מסוכמות במבנה של סיכום מיטבי.","6–8: המקור אמין ורלוונטי, אבל לא ברמה אקדמית. הסיכום מרכז את כל הנקודות החשובות, אבל בלי מבנה של סיכום.","3–5: המקור רלוונטי במידה מסוימת. רק חלק מהנקודות הרלוונטיות בסיכום.","1–2: המקור לא רלוונטי, או שהסיכום לא מייצג את הנקודות החשובות."]],["מקור טקסטואלי 2 וסיכומו","group",10,"שלב 4: מהימנות המקור והסיכום.",["9–10: המקור אמין, רלוונטי וברמה אקדמית. הנקודות המרכזיות מסוכמות במבנה של סיכום מיטבי.","6–8: המקור אמין ורלוונטי, אבל לא ברמה אקדמית. הסיכום מרכז את כל הנקודות החשובות, אבל בלי מבנה של סיכום.","3–5: המקור רלוונטי במידה מסוימת. רק חלק מהנקודות הרלוונטיות בסיכום.","1–2: המקור לא רלוונטי, או שהסיכום לא מייצג את הנקודות החשובות."]],["מקור חזותי","group",9,"שלב 5: הניתוח, והמשוב על הסיכום של ה-AI.",["9: המקור החזותי משמעותי, מנותח היטב ומשפר את ההבנה.","6–8: המקור החזותי רלוונטי ומנותח באופן מספק.","2–5: המקור החזותי רלוונטי במידה מסוימת, עם ניתוח בסיסי.","1: המקור החזותי לא רלוונטי, או מנותח באופן לקוי."]],["ראיון מומחה.ית","group",9,"שלב 6: ההכנה, הראיון והתובנות.",["9: המומחה.ית מוסמך.ת מאוד; ההכנה מתאימה; הראיון מעמיק ומניב תובנות בעלות ערך.","5–8: המומחה.ית מוסמך.ת; ההכנה סבירה; הראיון מבוצע היטב, עם תובנות טובות.","3–4: למומחה.ית יש רלוונטיות מסוימת; ההכנה לא מספקת; הראיון נותן מידע בסיסי.","1–2: הכישורים של המומחה.ית לא ברורים; לראיון חסר עומק."]],["כתיבה ממזגת ועמדה אישית","group",10,'שלב 7 (בשנה שעברה: "מאמר עמדה טיעוני"). ארבעה ממדים: עמדה אישית, תוכן הפסקאות, ניסוח ושפה, מבנה ומעברים.',["9–10: בפסקה האחרונה תשובה לשאלת החקר ועמדה אישית שמחוברת ישירות לממצאים, מנותחת ומבוססת. תשובה ברורה לשאלה, עם שלושה טיעונים חזקים שתומכים בה. שפה גבוהה ומדויקת, בלי שגיאות כתיב או דקדוק. בנוי בצורה מסודרת: חמש פסקאות ברורות לפי מבנה פסקה.","7–8: בפסקה האחרונה תשובה ועמדה אישית, אבל לא תמיד מחוברת בצורה חזקה לממצאים. יש תשובה לשאלה, אבל ייתכנו טיעונים חלשים או חסרים. הניסוח ברובו ברמה גבוהה, עם כמה מילים או ביטויים פחות מדויקים; כמעט בלי שגיאות. חמש פסקאות, אבל המעברים פחות ברורים וחלק מהפסקאות לא במבנה.","4–6: בפסקה האחרונה תשובה שלא קשורה לממצאים, וחסרה עמדה אישית. התשובה לשאלה לא ברורה או חסרה טיעונים. שפה פשוטה יותר או טעויות ניסוח, וייתכנו שגיאות כתיב ודקדוק רבות. פסקאות חסרות או לא ברורות, וברובן אין מבנה פסקה.","1–3: אין עמדה אישית או תשובה, או שהן לא קשורות לממצאים. אין תשובה לשאלה, או שהטיעונים לא רלוונטיים. ניסוח לקוי, עם שגיאות כתיב ודקדוק רבות. אין סדר, חסרות פסקאות חיוניות, ואין מבנה פסקה."]],["תוצר יצירתי","group",15,"שלבים 8–9: התוצר, הטיוטות ופסקת ההסבר. הקשר בין החומר, הצבע והפונט למסר.",["15: התוצר מעביר את המסר שלמדו מהפרויקט (לא דווקא את המידע). החומרים, הצבעים והפונטים נבחרו כדי לעזור להעביר את המסר. הוגשו כמה טיוטות, וההסבר מתייחס לכל חלקי התוצר: המסר, החומרים והמחשבה שמאחורי העבודה.","10: התוצר מעביר את המסר, אבל הקשר בין המסר לידע עמום, וחסרים יצירתיות ודיוק. חלק מהחומרים, הצבעים והפונטים תומכים במסר. הוגשו שתי טיוטות. יש הסבר, אבל חסר בו הסבר על חלק מהחלקים.","7: התוצר מעביר יותר את הידע מאשר את המסר. החומרים, הצבעים והפונטים לא עוזרים להעביר את המסר. ההסבר חסר ושטחי.","1–3: התוצר לא קשור לפרויקט. אין קשר בין החומרים, הצבעים והפונטים למסר. לא הוגשו טיוטות ולא הוגש הסבר."]],["הגשת העבודה: רפלקציה, מבוא וביבליוגרפיה","group",10,"שלב 10 והעבודה המלאה (מודפסת).",["9–10: רפלקציה אישית וקבוצתית שעונה על כל הממדים, מעמיקה וכנה, ומשתפת גם באתגרים וגם בהצלחות. העבודה מוגשת מודפסת עם כל חלקיה, כולל הטיוטות לפי ההוראות, עם ביבליוגרפיה מדויקת ובפונט ובעימוד הנכונים.","6–8: רפלקציה אישית וקבוצתית שעונה על כל הממדים, אבל שטחית ולא משתפת באתגרים בכנות. העבודה מודפסת, אבל בלי הטיוטות. רוב המקורות לפי כללי הביבליוגרפיה. הפונט לא נכון.","3–5: ברפלקציה חסרים חלקים רבים והיא שטחית. חלקים מהעבודה חסרים. אין ביבליוגרפיה.","1–2: אין רפלקציה. העבודה מודפסת בלי עימוד קבוע. אין ביבליוגרפיה."]],["ניהול זמנים","group",8,"לאורך כל הפרויקט: תכנון, עמידה בזמנים ושימוש בייעוץ.",["8: שימוש מיטבי בזמן, עם תכנון מקדים וחכם. בלי בזבוז זמן מסיבות לא לגיטימיות. עמדו בזמנים, והשתמשו בייעוץ ובהכוונה כשהיה צריך, בכבוד ובחכמה.","4: לפעמים עבודה רצינית ולפעמים בזבוז זמן מסיבות לא לגיטימיות. תכנון הזמנים בתחילת היום נעשה רק בחלק מהזמן, ולפעמים לא היה הגיוני. לא עמדו בזמנים לגמרי, ולא השתמשו בייעוץ ובהכוונה בצורה מיטיבה.","0: לא היה ניהול זמנים, והיה בזבוז זמן בחלק נכבד מהפרויקט. העבודה לא הוגשה בזמן. לא היה שימוש בייעוץ ובהכוונה."]],["מסע הרפלקציה היומי","student",8,"הרפלקציה היומית באתר (אישית: בכל יום של הפרויקט).",["8: כתב.ה רפלקציה בכל יום, בעקביות ובלי חוסרים, מלאה ועם התייחסות רצינית. התייחסות ברורה למטרות של אותו יום ולמידת ההצלחה בהשגתן.","4: כתב.ה ברוב הימים, עם חוסרים מעטים. תובנות כלליות בלבד, בלי התעמקות בתהליך. התייחסות חלקית או לא ברורה למטרות היומיות.","0: כתב.ה במיעוט הימים או בכלל לא. רפלקציות שטחיות, בלי תובנות על התהליך. אין התייחסות למטרות היומיות."]],["מילוי השלבים באתר","group",8,'כל עשרת השלבים באתר (בשנה שעברה: "הגשת מצגת מלאה").',["8: כל השלבים מולאו, בלי לדלג על שלבים בדרך.","5: השלבים מולאו בחלקם. דילגו על חלק מהשלבים שמהותיים לתהליך משמעותי ואיכותי.","2: מולאו שלבים מעטים. לא היה מעקב אחר השלבים.","0: השלבים לא מולאו."]]],RUBRIC_BIZ=[["המוצר והשאלה הגדולה","group",4,"שלבים 1–2: הצוות וההסכם, שלושת הרעיונות, מבחן המוצר והשאלה הגדולה.",["4: לכל תפקיד יש אחראי.ת, וההסכם מסכם איך מחליטים. שלושה רעיונות עם שם, סיבה וקישור, ומבחן מוצר לכל אחד. הבחירה במוצר מוסברת, והמוצר בטוח וחוקי. השאלה הגדולה ברורה, ואפשר לענות עליה בעזרת מה שיאספו.","3: יש רעיונות ובחירה מוסברת, אבל מבחן המוצר חלקי, או שהשאלה הגדולה כללית מדי.","2: נבחר מוצר בלי הסבר של ממש, או שהשאלה הגדולה לא ברורה.","1: אין בחירה מוסברת ואין שאלה גדולה."]],["הלקוחות והסקר","group",9,"שלב 3: קהל היעד, הפרסונה, הסקר והמסקנה ממנו.",["9: קהל יעד ופרסונה מפורטים. נשאלו לפחות 10 אנשים מקהל היעד, לא רק חברים.ות קרובים.ות. המסקנה נשענת על תוצאות הסקר.","6–8: יש קהל יעד, פרסונה וסקר של 10 אנשים, אבל רובם חברים.ות קרובים.ות, או שהמסקנה כללית.","3–5: בסקר פחות מ-10 אנשים, או שאין ממנו מסקנה.","1–2: אין סקר, או שאין קהל יעד ברור."]],["הספק והעלות","group",8,"שלב 4: הספקים, שער הדולר, המיסים ובחירת הספק.",["8: לפחות שני ספקים עם שם, מחיר וקישור. כל מחיר בדולרים מומר לפי שער שנרשם, והמיסים נבדקו. הבחירה בספק מוסברת, כולל דירוג וביקורות.","5–7: שני ספקים ובחירה, אבל ההמרה או המיסים חסרים, או שלא נבדקו הביקורות.","2–4: ספק אחד בלבד, או מחירים בלי המרה.","1: אין ספק עם מחיר."]],["השוק והיתרון התחרותי","group",6,"שלב 5: המתחרים בארץ, הפער במחיר והיתרון שלנו.",["6: לפחות שני מתחרים עם מחיר, של מוצר דומה באמת. הפער בין העלות שלנו למחיר בשוק מוסבר. היתרון התחרותי ברור ומבוסס.","4–5: יש מתחרים ויתרון, אבל ההשוואה לא מדויקת (מוצר לא דומה), או שהיתרון לא מוסבר.","2–3: מתחרה אחד, או יתרון בלי הסבר.","1: אין מתחרים ואין יתרון."]],["ראיון בעל.ת עסק","group",8,"שלב 6: הבחירה במרואיין.ת, השאלות, התשובות ומה לוקחים מהראיון.",["8: המרואיין.ת רלוונטי.ת לתחום. נבחרו לפחות 4 שאלות טובות, לכל שאלה כתובה תשובה, וכתוב מה משנים בזכות הראיון.","5–7: הראיון התקיים וכל התשובות כתובות, אבל השאלות כלליות, או שלא כתוב מה משנים בעקבותיו.","2–4: חלק מהתשובות חסרות, והראיון נותן מידע בסיסי בלבד.","1: הראיון לא התקיים או לא תועד."]],["התוכנית הכספית","group",10,"שלב 7: הכמות, העלויות, המחיר, התוצאות והסיכונים.",["9–10: הכמות, העלויות הקבועות והמחיר הגיוניים: המחיר גבוה מהעלות ליחידה, והכמות לא קטנה מהמינימום של הספק. ההסבר במילים מראה שהצוות מבין מה המספרים אומרים. יש לפחות שני סיכונים, ולכל אחד תוכנית.","6–8: המספרים נכונים, אבל ההסבר במילים חלקי, או שהסיכונים כלליים.","3–5: יש מספרים, אבל יש בהם טעויות (למשל מחיר נמוך מהעלות), ואין הסבר.","1–2: התוכנית הכספית לא מולאה."]],["המותג והמודעה","group",10,"שלב 8: השם, הסלוגן והלוגו, הצעת הערך, התמהיל השיווקי והמודעה.",["9–10: השם, הסלוגן והלוגו מתאימים לקהל היעד ומעבירים את הצעת הערך. המקום והקידום מתאימים ללקוחות. המודעה ברורה: רואים מה המוצר, כמה הוא עולה ואיך קונים.","6–8: יש שם, סלוגן, הצעת ערך ומודעה, אבל הקשר שלהם לקהל היעד חלש, או שחסר במודעה המחיר או איך קונים.","3–5: המודעה לא ברורה, או שחסרים חלקים מהמותג.","1–2: אין מותג ואין מודעה."]],["התשובה לשאלה הגדולה","group",8,"שלב 9: ניתוח SWOT, התשובה לשאלה הגדולה ותקציר המנהלים.",["8: בכל חלק של ה-SWOT יש לפחות שני דברים. התשובה לשאלה הגדולה ברורה, ויש לה סיבות שמחוברות לממצאים: הסקר, הספק, השוק, הראיון והמספרים. תקציר המנהלים קצר, מדויק ומסכם את התוכנית.","5–7: יש SWOT ותשובה, אבל הסיבות לא תמיד מחוברות לממצאים, או שהתקציר חלקי.","2–4: התשובה לא ברורה או לא נשענת על הממצאים. ה-SWOT חלקי.","1: אין תשובה לשאלה הגדולה."]],["הפיץ' והגשת התוכנית העסקית","group",13,"שלב 10: התוכנית העסקית המלאה, המצגת וההצגה.",[`12–13: התוכנית העסקית מלאה, בלי "עוד חסר". הפיץ' ברור ומשכנע, בתוך 5 דקות, עם בקשה ברורה מהקהל. כל הצוות מציג ויודע להסביר את המספרים.`,"8–11: התוכנית מלאה ברובה. הפיץ' ברור, אבל ארוך מדי, או שהבקשה לא ברורה. לא כל הצוות יודע להסביר את המספרים.","4–7: חסרים חלקים בתוכנית. הפיץ' לא מאורגן, או שרק חלק מהצוות מציג.","1–3: לא הוצג פיץ', או שהתוכנית לא הוגשה."]],RUBRIC_A.find(([e])=>e==="ניהול זמנים"),["מסע הרפלקציה השבועי","student",8,"הרפלקציה השבועית באתר (אישית: פעם בשבוע, בבלוק האחרון של השבוע; ארבע רפלקציות בפרויקט).",["8: כתב.ה את ארבע הרפלקציות השבועיות, מלאות ועם התייחסות רצינית. התייחסות ברורה למטרות של השבוע ולמידת ההצלחה בהשגתן.","4: כתב.ה שתיים או שלוש רפלקציות. תובנות כלליות בלבד, בלי התעמקות בתהליך. התייחסות חלקית או לא ברורה למטרות.","0: כתב.ה רפלקציה אחת או אף אחת. רפלקציות שטחיות, בלי תובנות על התהליך. אין התייחסות למטרות."]],["מילוי השלבים באתר","group",8,"כל עשרת השלבים באתר, כולל שאלות ההבנה.",RUBRIC_A.find(([e])=>e==="מילוי השלבים באתר")[4]]],STAGE_NOTE="בשעות חינוך, בתחילת הפרויקט",CONNECT_LESSON={id:"connect-lesson",position:1,title:"מערך הכנה: מה זה קישוריות?",kind:"lesson",stage_slug:null,exam_position:null,minutes:115,summary:`שיעור פתיחה לפרויקט, ${STAGE_NOTE}: ארבע תחנות קצרות מהמצגת "מה זה נטוורקינג", ואחרי כל תחנה — מסקנה בדף התובנות. בסוף מגדירים יחד מה זה קישוריות, תולים את הפוסטר, וכל נער.ה כותב.ת 3 שאלות לשלב 2. כשעתיים; לשיעור אחד יש גרסה מקוצרת.`,body:[{title:"למה השיעור הזה, ומה יוצא ממנו",blocks:[{p:"הנושא של המחצית הוא קישוריות (נטוורקינג). לפני שהנערים.ות מקימים.ות זוגות ומנסחים.ות שאלת חקר, כדאי שיבינו מה זה קישוריות — לא מהגדרה במילון, אלא ממה שהם.ן עושים.ות בכיתה: ארבע תחנות קצרות, ואחרי כל אחת מסקנה."},{p:'השיעור בנוי על המצגת "מה זה נטוורקינג" שהכין.ה מורה מהצוות. ההוראות לנערים.ות כאן הן כמו בשקופיות. מה שנוסף כאן (נושאי שיחה, פרויקטים דמיוניים, לאן לכוון את הדיון) מסומן "הצעה".'},{h:"בסוף השיעור הנערים.ות:"},{li:'ניסו ארבע דרכים ליצור קשר: בין רעיונות, בין אנשים שכמעט לא מכירים, בין מי שצריך.ה עזרה למי שיכול.ה לעזור, ודרך "מישהו.י שמכיר.ה מישהו.י".'},{li:'ניסחו הגדרה אישית: "קישוריות היא היכולת ל..."'},{li:"כתבו 3 שאלות על קישוריות שמעניינות אותם.ן."},{h:"איך זה ממשיך בפרויקט החקר (ט1, ט3)"},{li:'שלב 1 (הקמת זוג): "במה אני טוב.ה" מכרטיסי הביקור ומשוק קח-תן עוזר למפות חוזקות ולבחור בן.ת זוג.'},{li:'שלב 2 (שאלת חקר): השאלות מסוף דף התובנות נכנסות למשימה הראשונה באתר ("שלוש שאלות שעלו לנו בסדנאות של אירוע הפתיחה").'},{li:'שלב 3 (מקור חזותי ומומחה): "מישהו.י שמכיר.ה מישהו.י" — כך מחפשים מומחה.ית לראיון.'},{h:'איך זה ממשיך ב"העסק שלנו" (ט2)'},{li:'שלב 1 (הצוות שלנו): "במה כל אחד.ת מאיתנו חזק.ה" — מכרטיסי הביקור ומשוק קח-תן.'},{li:"שלב 3 (מחקר שוק): סקר של 10 אנשים לפחות — פונים גם למי שכמעט לא מכירים, כמו בספיד קונקט."},{li:'שלב 6 (שואלים בעל.ת עסק): "מישהו.י שמכיר.ה מישהו.י" — כך מוצאים בעל.ת עסק לראיון.'},{h:"מתי"},{p:"בשעות חינוך — לא בבלוקים של הפרויקט (הלוח שלהם מלא). רצוי לפני שלב 2 (שאלת חקר): 3 השאלות מסוף דף התובנות נכנסות למשימה הראשונה שלו."},{p:'כל התחנות — כשעתיים. אפשר לפצל בין כמה שעות חינוך, ולעצור תמיד אחרי מסקנה של תחנה. למשל (הצעה): פתיחה ותחנות 1–2 (45 דקות); תחנה 3, ובסופה ממלאים את כרטיסי הביקור (35 דקות); תחנה 4 והמסקנה הסופית (כ-30 דקות). לכיתה שיש לה רק שעת חינוך אחת לשיעור הזה — הגרסה המקוצרת בסוף העמוד. ב"העסק שלנו" (ט2): הגרסה המקוצרת.'}]},{title:"מה להכין",blocks:[{li:'המצגת "מה זה נטוורקינג", להקרנה (PDF, 2MB). בשקופיות יש שתי טעויות קטנות — ראו "שימו לב" בתחנות 3 ו-4.',file:"decks/networking.pdf"},{li:"דף התובנות — עותק לכל נער.ה (שני עמודים: הדף, וכרטיסי ביקור לגזירה).",to:"connect-insights"},{li:'הפוסטר "אז מה זה קישוריות?" — לתלייה בסוף השיעור.',to:"connect-poster"},{li:"NARAVIEW: ליצור משחק לפני השיעור — בוחרים ערך פתיחה וערך יעד בוויקיפדיה, ומקבלים קוד להקרנה (הוא נשלח גם במייל). הנערים.ות נכנסים.ות עם כינוי ועם הקוד, מטלפון או ממחשב."},{li:"פתקיות דביקות בשני צבעים, ירוק וורוד: אחת מכל צבע לכל נער.ה."},{li:'שני דפים גדולים על הקיר: "קיר ההצעות" ו"קיר הבקשות".'},{li:"מספריים לכרטיסי הביקור (8 לכל נער.ה, בעמוד השני של דף התובנות)."},{li:"שעון עצר וסימן קולי לספיד קונקט, ומקום פנוי לשני מעגלים."}]},{title:"מהלך השיעור (כשעתיים)",blocks:[{table:{head:["זמן","מה עושים","בדף התובנות"],rows:[["5 דקות",'פתיחה: "נצא לתהליך של מיני-חקר כדי להבין טוב יותר מה זה קישוריות." מה עולה לכם.ן מהמילה "קישוריות"? רושמים מילים על הלוח, וחוזרים אליהן בסוף.',"שם וכיתה"],["20 + 5 דקות","תחנה 1: משחק NARAVIEW, ומסקנה","תחנה 1"],["10 + 5 דקות","תחנה 2: ספיד קונקט, ומסקנה","תחנה 2"],["20 + 5 דקות","תחנה 3: שוק קח-תן, ומסקנה","תחנה 3"],["25 + 5 דקות","תחנה 4: בורסת הידע (כרטיסי ביקור), ומסקנה","תחנה 4"],["10 דקות","מסקנה סופית: אז מה זה קישוריות? הפוסטר, ו-3 שאלות לפרויקט","ההגדרה שלי ו-3 שאלות"]]}},{p:"סך הכול כ-115 דקות. במצגת כתוב 20 דקות לבורסת הידע; כאן 25, כי בסעיף 3 שלה (קבוצות ופרויקט דמיוני) צריך עוד כמה דקות."},{h:'בכל "הסקת מסקנות" (כמו בשקופית)'},{p:'"מה הבנתם.ן מהמשחק בהקשר של ההגדרה של קישוריות?" כל נער.ה כותב.ת במקום של התחנה בדף התובנות.'},{tip:'בשקופית כתוב "תכתבו תשובה מלאה של: כן, ו...". המטרה: שכל נער.ה ירחיב.ה את התשובה מעבר למשפט אחד. "כן" — התשובה לשאלה; "ו..." — עוד משפט שמרחיב: למה, דוגמה, מה זה אומר עליי. למשל, "מה הספר האהוב עליך?" — "אני אוהב.ת את הארי פוטר" (כן), "הוא ספר הרפתקאות, ואני אוהב.ת הרפתקאות" (ו...). כדאי להדגים בקול לפני המסקנה הראשונה. ככה עונים גם בשיחות של ספיד קונקט — "ו..." הוא מה שמשאיר מקום לשאלה הבאה.',label:"כן, ו..."}]},{title:"תחנה 1: משחק NARAVIEW — המסע בוויקיפדיה (20 דקות)",blocks:[{h:"האתגר"},{p:'מתחילים מערך אחד בוויקיפדיה, ובעזרת הקישורים שבתוך הערך מנסים להגיע לערך אחר שנקבע מראש. לדוגמה: מ"במבי" ל"הרצל".'},{h:"הוראות לנערים.ות"},{ol:["כתבו בגוגל: NARAVIEW, ולחצו על הקישור הנכון.","אם האתר נפתח באנגלית — לחצו למעלה מימין על ENGLISH ושנו לעברית.",'לחצו על "הצטרפות למשחק", והכניסו את הקוד שעל הלוח.',"זו תחרות: מהרו להגיע מהערך הראשון לשני!"]},{tip:'בקשו ממי שהגיע.ה ראשון.ה להקריא את המסלול: דרך אילו ערכים עבר.ה? איזה ערך היה "צומת" שפתח הרבה כיוונים?',label:"בסוף המשחק"},{tip:'שני דברים רחוקים מחוברים בכמה צעדים בלבד, דרך חוליות באמצע. יש "צמתים" — ערכים, וגם אנשים — שמחוברים להרבה אחרים, ודרכם מגיעים רחוק. ← לחבר בין אנשים.',label:"לאן לכוון את המסקנה (הצעה)"}]},{title:"תחנה 2: ספיד קונקט (10 דקות)",blocks:[{h:"מטרה"},{p:'לתרגל "שיחת חולין" (small talk) ממוקדת, לצאת מאזור הנוחות ולמצוא מכנה משותף מהיר עם אנשים שונים.'},{h:"הוראות לנערים.ות"},{ol:["הסתדרו במעגל פנימי ובמעגל חיצוני, תוך 60 שניות.","המורה מקריא.ה שאלה או נושא שיחה. יש לכם.ן בדיוק 2 דקות לדבר עליו עם מי שמולכם.ן — עדיף מישהו.י שאתם.ן מכירים.ות פחות.","אחרי 2 דקות נשמע סימן: המעגל הפנימי נשאר במקום, והמעגל החיצוני זז צעד אחד ימינה."]},{h:"נושאים לשיחה (הצעה — נושא לכל סבב)"},{li:"משהו שלמדתם.ן לבד, בלי שמישהו.י לימד.ה אתכם.ן."},{li:"מקום שאתם.ן אוהבים.ות להיות בו, ולמה."},{li:"מי במשפחה או בין החברים שכולם פונים אליו.ה — ובמה?"},{li:"משהו שהייתם.ן רוצים.ות ללמוד השנה, אם היה לכם.ן ממי."},{li:"אפליקציה, משחק או חוג שבזכותם הכרתם.ן מישהו.י חדש.ה."},{tip:"לפני שהמעגל זז — כל אחד.ת שואל.ת שאלה אחת על מה שהשני.ה סיפר.ה.",label:"כלל אחד לשיחה (הצעה)"},{tip:"בשתי דקות אפשר למצוא משהו משותף גם עם מי שכמעט לא מכירים. מי ששואל.ת ומקשיב.ה יוצר.ת קשר מהר יותר ממי שרק מספר.ת על עצמו.ה. ← מציאת עניין משותף; הקשבה וסקרנות.",label:"לאן לכוון את המסקנה (הצעה)"}]},{title:"תחנה 3: שוק קח-תן (20 דקות)",blocks:[{h:"מטרה"},{p:"למצוא כישורים חבויים."},{h:"הוראות לנערים.ות"},{ol:["כל נער.ה מקבל.ת שתי פתקיות דביקות: ירוקה וורודה.",'בפתק הירוק כתבו הצעה: "אני יכול.ה לעזור ב..." (למשל: להסביר מתמטיקה, לערוך סרטונים לטיקטוק, לארגן מסיבה, להקשיב לבעיות, רעיונות לפרויקט, ללמד אקורדים בגיטרה). אל תשכחו לכתוב את השם שלכם.ן!','בפתק הוורוד כתבו בקשה: "אני צריך.ה עזרה ב..." (למשל: להבין את החומר בהיסטוריה, טיפים למשחק רשת מסוים, למצוא מוטיבציה לספורט, ללמוד לאפות עוגה). כתבו דברים אמיתיים, גם קטנים — ואת השם שלכם.ן!',"הדביקו את ההצעות על קיר ההצעות, ואת הבקשות על קיר הבקשות.",{t:"הסתובבו בכיתה, קראו את הפתקים, ויזמו שיחה עם 3 אנשים:",sub:["מישהו.י שאתם.ן יכולים.ות לעזור לו.ה (לפי הפתק הוורוד שלו.ה — הבקשה)","מישהו.י שיכול.ה לעזור לכם.ן (לפי הפתק הירוק שלו.ה — ההצעה)","מישהו.י שההצעה או הבקשה שלו.ה מעניינת אתכם.ן במיוחד"]}]},{tip:'בשקופית, בסעיף 5, הצבעים הפוכים ("לפי הפתק הירוק שלו" ליד מי שאפשר לעזור לו). עוזרים לפי הבקשה (ורוד), ומקבלים עזרה לפי ההצעה (ירוק) — כדאי להגיד את זה בעל פה.',label:"שימו לב"},{tip:"השאירו את שני הקירות תלויים עד סוף הפרויקט: בתוצר היצירתי (שלב 8) שימושי לדעת מי עורך.ת סרטונים, מצייר.ת או מנגן.ת.",label:"אחרי השיעור (הצעה)"},{tip:'כל אחד.ת גם צריך.ה וגם יכול.ה לתת, וקשר טוב עובד לשני הכיוונים. ובכיתה יש "משאבים חבויים" — רואים אותם רק כששואלים. ← ערך הדדי: לעזור ולהיעזר.',label:"לאן לכוון את המסקנה (הצעה)"}]},{title:"תחנה 4: בורסת הידע — כרטיסי ביקור (25 דקות)",blocks:[{h:"מטרה (הצעה)"},{p:"לגלות שהקשרים שלנו הם רשת: לא רק את מי אני מכיר.ה, אלא גם את מי הם מכירים — ולמצוא את האדם המתאים למשימה."},{tip:"במצגת המטרה של התחנה הזו זהה לזו של ספיד קונקט (כנראה הועתקה). אפשר להקריא את המטרה מכאן.",label:"שימו לב"},{h:"הוראות לנערים.ות"},{ol:["10 דקות: מלאו 8 כרטיסי ביקור על עצמכם.ן — בכל כרטיס אותו מידע.","10 דקות: הסתובבו, הציגו לאחרים במה אתם.ן טובים.ות, מה אתם.ן אוהבים.ות ומה אתם.ן יודעים.ות, ואספו כרטיסי ביקור: מומחיות, איכויות, כישרונות.",{t:"המורה מחלק.ת את הכיתה לקבוצות של 4, וכל קבוצה מקבלת פרויקט דמיוני. הסתכלו על כל הכרטיסים שאספתם.ן ומצאו:",sub:["מישהו.י שיכול.ה לעזור לכם.ן מיד","מישהו.י שאולי מכיר.ה מישהו.י שיכול.ה לעזור לכם.ן"]}]},{h:"מה כותבים בכרטיס (הצעה — כך הוא מודפס בדף התובנות)"},{li:"שם"},{li:"אני טוב.ה ב..."},{li:"אני אוהב.ת..."},{li:"אני יודע.ת הרבה על..."},{li:'אני מכיר.ה מישהו.י ש... (למשל: "הדודה שלי צלמת") — בלי השורה הזו אין את מי למצוא בסעיף ב׳.'},{h:"פרויקטים דמיוניים (הצעה — אחד לכל קבוצה)"},{li:"לארגן יום כיף לשכבה ז׳"},{li:"להפיק סרטון קצר על השכונה"},{li:"לפתוח דוכן בהפסקה ולתרום את הרווח"},{li:"לבנות גינה בחצר בית הספר"},{li:"לארגן טורניר בין הכיתות"},{li:"להוציא עיתון שכבה"},{tip:'שמונה כרטיסים בכיס לא עוזרים, אם לא יודעים מה כל אחד.ת יודע.ת. ו"מישהו.י שמכיר.ה מישהו.י" פותח.ת דלתות — כך תמצאו גם מומחה.ית לראיון בשלב 3. ← יצירת קשרים, לא רק איסוף אנשי קשר; לחבר בין אנשים.',label:"לאן לכוון את המסקנה (הצעה)"}]},{title:"מסקנה סופית: אז מה זה קישוריות? (10 דקות)",blocks:[{ol:['שאלו: "אז מה זה קישוריות?" — כמה נערים.ות מקריאים.ות את ההגדרה שכתבו בדף ("קישוריות היא היכולת ל..."). השוו למילים שנרשמו על הלוח בפתיחה.',{t:"הקרינו את השקופית האחרונה — חמשת המרכיבים:",sub:['יצירת קשרים (לא רק "איסוף אנשי קשר")',"מציאת עניין משותף","ערך הדדי (לעזור ולהיעזר)",'הקשבה וסקרנות (לא רק "לדבר על עצמך")',"לחבר בין אנשים"]},"תלו את הפוסטר. יש בו מקום להגדרה של הכיתה: נסחו אותה יחד, וכתבו בטוש.",'כל נער.ה כותב.ת בסוף הדף 3 שאלות על קישוריות שמעניינות אותו.ה, ושומר.ת את הדף: בשלב 2 הזוג בוחר מהן את "שלוש השאלות שעלו לנו בסדנאות".']}]},{title:'גרסה מקוצרת לשעת חינוך אחת (45 דקות) — וב"העסק שלנו" (ט2)',blocks:[{p:'לכיתה שיש לה רק שעת חינוך אחת לשיעור הזה, ובכיתה של "העסק שלנו" (ט2):'},{table:{head:["זמן","מה עושים"],rows:[["5 דקות","פתיחה, וחלוקת דף התובנות"],["10 + 3 דקות","ספיד קונקט (3 סבבים), ומסקנה"],["15 + 4 דקות","שוק קח-תן, ומסקנה"],["8 דקות","מסקנה סופית: הפוסטר ו-3 שאלות (בט2: את מי אני מכיר.ה שיכול.ה לעזור לעסק)"]]}},{p:"בדף התובנות ממלאים רק את תחנות 2 ו-3. NARAVIEW ובורסת הידע — אם יש עוד שיעור."},{tip:"שוק קח-תן הוא בעצם היצע וביקוש: מה אני יכול.ה לתת, ומי צריך.ה את זה — כמו עסק. כדאי לומר את זה בקול במסקנה. ובסוף, במקום 3 שאלות לשלב 2: כל נער.ה כותב.ת בתחתית הדף את מי הוא.היא מכיר.ה שיכול.ה לעזור לעסק — בעל.ת עסק לראיון (שלב 6), ומי יענה על הסקר (שלב 3).",label:'ב"העסק שלנו" (ט2)'}]}]},CONNECT_INSIGHTS={id:"connect-insights",position:2,title:"דף תובנות: חוקרים.ות קישוריות",kind:"handout",stage_slug:null,exam_position:null,minutes:null,summary:`הדף המלווה של שיעור ההכנה, ${STAGE_NOTE} (מתוך "חוקרים קישוריות — דף תובנות אישי"): לכל תחנה — מה הבנתי ומרכיב אחד של קישוריות; הגדרה אישית; 3 שאלות לשלב 2. בעמוד השני — 8 כרטיסי ביקור לגזירה, לבורסת הידע. עותק לכל נער.ה.`,body:[{blocks:[{fill:["שם","כיתה"]},{p:'אחרי כל תחנה כתבו מה הבנתם.ן, ומרכיב אחד של קישוריות שאפשר ללמוד ממנה. תשובה מלאה של "כן, ו...": התשובה, ועוד משפט שמרחיב אותה.'}]},{title:"תחנה 1: משחק NARAVIEW (המסע בוויקיפדיה)",blocks:[{p:'מה הבנתם.ן מהמשחק בהקשר של "קישוריות"?'},{lines:2},{fill:["מרכיב אחד של קישוריות שאפשר ללמוד מהמשחק"]}]},{title:"תחנה 2: ספיד קונקט (Speed Connect)",blocks:[{p:"מה הבנתם.ן על יצירת קשר ראשוני? האם קל או קשה לצאת מאזור הנוחות?"},{lines:2},{fill:["מרכיב אחד של קישוריות שאפשר ללמוד מהמשחק"]}]},{title:"תחנה 3: שוק קח-תן",blocks:[{p:"מה גיליתם.ן על הכיתה? האם יש כאן משאבים שלא ידעתם.ן עליהם? אם כן — איזה חלק מהמשחק אפשר לכם.ן ללמוד דברים חדשים?"},{lines:2},{fill:["מרכיב אחד של קישוריות שאפשר ללמוד מהמשחק"]}]},{title:"תחנה 4: בורסת הידע (כרטיסי ביקור)",blocks:[{p:"מי יכול.ה לעזור לקבוצה שלכם.ן מיד, ומי אולי מכיר.ה מישהו.י שיכול.ה לעזור? מה זה מלמד על הקשרים שלנו?"},{lines:2},{fill:["מרכיב אחד של קישוריות שאפשר ללמוד מהמשחק"]}]},{title:"סיכום: הגדרת הקישוריות שלי",blocks:[{p:'השלימו: "קישוריות היא היכולת ל..."'},{lines:2}]},{title:"3 שאלות על קישוריות שמעניינות אותי",blocks:[{p:'שמרו את הדף: בשלב 2 של הפרויקט תבחרו מהשאלות האלה, ביחד עם בן.ת הזוג. ב"העסק שלנו" (ט2) — במקום שאלות: את מי אני מכיר.ה שיכול.ה לעזור לעסק (בעל.ת עסק לראיון, אנשים לסקר).'},{lines:3,numbered:!0}]},{title:"כרטיסי ביקור לגזירה (בורסת הידע)",newPage:!0,blocks:[{p:"מלאו את כל 8 הכרטיסים באותו מידע, וגזרו לאורך הקו המקווקו."},{cards:{n:8,fields:["שם","אני טוב.ה ב...","אני אוהב.ת...","אני יודע.ת הרבה על...","אני מכיר.ה מישהו.י ש..."]}}]}]},CONNECT_POSTER={id:"connect-poster",position:3,title:"פוסטר: אז מה זה קישוריות?",kind:"poster",stage_slug:null,exam_position:null,minutes:null,summary:"לתלייה בכיתה בסוף שיעור ההכנה: חמשת המרכיבים מהשקופית האחרונה, ובאיזו תחנה פגשנו כל אחד. יש בו מקום ריק להגדרה שהכיתה מנסחת יחד. להדפסה ב-A4 או ב-A3.",body:[{title:"אז מה זה קישוריות?",poster:{kicker:"חוקרים.ות קישוריות · פרויקט שכבה ט׳",title:"אז מה זה קישוריות?",lead:"לא כמה אנשי קשר יש לך בטלפון — אלא מה שקורה בין אנשים.",items:[{icon:"🤝",title:"יוצרים קשר",sub:'לא רק "אוספים אנשי קשר"',text:"שמונה כרטיסי ביקור בכיס לא עוזרים, אם לא יודעים מה כל אחד.ת יודע.ת ואוהב.ת.",from:"בורסת הידע"},{icon:"🎯",title:"מוצאים עניין משותף",text:"בשתי דקות אפשר למצוא משהו שמחבר — גם עם מי שכמעט לא הכרנו.",from:"ספיד קונקט"},{icon:"🔄",title:"נותנים וגם מקבלים",sub:"ערך הדדי: לעזור ולהיעזר",text:"כל אחד.ת יכול.ה לעזור במשהו, וכל אחד.ת צריך.ה עזרה במשהו.",from:"שוק קח-תן"},{icon:"👂",title:"מקשיבים וסקרנים",sub:'לא רק "מדברים על עצמנו"',text:'שואלים על מה שהשני.ה סיפר.ה, ועונים בהרחבה: "כן, ו..."',from:"ספיד קונקט"},{icon:"🔗",title:"מחברים בין אנשים",text:'בין "במבי" ל"הרצל" יש רק כמה קישורים. גם בין אנשים: מישהו.י מכיר.ה מישהו.י, שמכיר.ה מישהו.י...',from:"NARAVIEW ובורסת הידע"}],blank:"ההגדרה של הכיתה שלנו: קישוריות היא היכולת ל...",foot:"ובפרויקט: מחפשים.ות מומחה.ית לראיון? שאלו את הכיתה — מישהו.י מכיר.ה מישהו.י."}}]},LEAD_LESSON={id:"lead-lesson",position:4,title:"מערך הכנה: איך מובילים פרויקט בעצמכם?",kind:"lesson",stage_slug:null,exam_position:null,minutes:45,summary:`שיעור על הדרך, ${STAGE_NOTE}: המצגת "לקראת הפרויקט" — ממושב הנוסע למושב הנהג, 4 מיומנויות העל, תוכנית ב׳ ו-3 כללי זהב — עם פעילות קצרה לכל מיומנות. בסוף כל נער.ה ממלא.ת "ארגז הכלים שלי", ומביא.ה אותו לשלב 1. שיעור אחד.`,body:[{title:"למה השיעור הזה, ומה יוצא ממנו",blocks:[{p:'בפרויקט הנערים.ות "עוברים ממושב הנוסע למושב הנהג": הם.ן מנהלים.ות את הזמן, פונים.ות לאנשים, עובדים.ות בזוג ומחליטים.ות איך ייראה התוצר. לפני שנכנסים לדרישות הפרויקט, השיעור הזה עוסק בדרך: איך מנהלים זמן, זוג ומטרה.'},{p:'השיעור בנוי על המצגת "לקראת הפרויקט". הפעילויות הקצרות בכל מיומנות והקשר לשלבים באתר — הצעה.'},{h:"בסוף השיעור הנערים.ות:"},{li:"מכירים.ות את 4 מיומנויות העל: יוזמה, ניהול זמן, עבודת צוות ואחריות אישית."},{li:"יודעים.ות מה עושים כשנתקעים: 24 שעות — מעדכנים את בן.ת הזוג; 48 שעות — פונים למנטור.ית."},{li:'מילאו "ארגז הכלים שלי": מה חוזקה שלהם.ן ומה אתגר.'},{h:"איך זה ממשיך בפרויקט"},{li:'שלב 1, מיפוי החוזקות והחולשות: הדף "ארגז הכלים שלי".'},{li:'שלב 1, תיאום ציפיות: בשדה "הנוהל כשמשימה לא הושלמה בזמן" אפשר לכתוב את כלל 24/48.'},{li:'שלב 1, חלוקת תפקידים: "אחראי.ת ניהול לוחות זמנים" ו"אחראי.ת פנייה למומחים.ות".'},{li:'שלב 3 בפרויקט החקר: "תלויים באחרים? קודם!" — פניות למומחים.ות כבר בשבוע הראשון; ותוכנית ב׳ — כותבים 3–4 מומחים.ות אפשריים.ות, כדי שיהיה למי לעבור.'},{li:'ב"העסק שלנו" (ט2): ההסכם והתפקידים בשלב 1, ולפחות שני ספקים בשלב 4 — גם זו תוכנית ב׳.'},{li:'לוח הפרויקט באתר ("המסלול שלנו") כבר מתוכנן לאחור: לכל יום — מה לסיים בבלוק ומה בבית.'},{h:"מתי"},{p:'בשעת חינוך אחת (45 דקות), בתחילת הפרויקט — לא בבלוקים. הצעה: אחרי "מה זה קישוריות?" — המצגת נגמרת ב"עכשיו נצלול לדרישות הפרויקט עצמו ונצא לדרך".'}]},{title:"מה להכין",blocks:[{li:'המצגת "לקראת הפרויקט", להקרנה (PDF, 7MB).',file:"decks/lead-project.pdf"},{li:'הדף "ארגז הכלים שלי" — עותק לכל נער.ה.',to:"lead-toolbox"},{li:'הפוסטר "מוכנים.ות להוביל?" — לתלייה בסוף השיעור, ולהשאיר עד סוף הפרויקט.',to:"lead-poster"},{tip:'לנערים.ות יש באתר עמוד עם אותו תוכן: "איך מובילים פרויקט בעצמכם?" (בדף "המסלול שלנו", כ-10 דקות קריאה). אפשר לבקש לקרוא אותו אחרי השיעור.',label:"באתר"}]},{title:"מהלך השיעור (45 דקות)",blocks:[{table:{head:["זמן","מה עושים","בדף"],rows:[["5 דקות","הבדל בגישה: מושב הנוסע ומושב הנהג. מה ההבדל בין שיעור רגיל לפרויקט שאתם.ן מובילים.ות?","שם וכיתה"],["5 דקות","ארגז הכלים: 4 מיומנויות העל. כל נער.ה מסמנ.ת בטבלה: חוזקה או אתגר?","הטבלה: עמודה 2"],["20 דקות","מיומנות אחר מיומנות (5 דקות לכל אחת), עם פעילות קצרה","הטבלה: דוגמה מהחיים"],["7 דקות","ניהול סיכונים: תוכנית ב׳","נתקעתי? / תוכנית ב׳"],["8 דקות","3 כללי זהב, תליית הפוסטר וסיום הדף","הכלל שהכי קשה לי"]]}}]},{title:"מיומנות 1: גישה מנטלית — אתם.ן על ההגה (5 דקות)",blocks:[{h:"בשקופית"},{li:'מ"מה המורה רוצה" ל"מה מעניין אותנו": הבחירה והסקרנות הן המנוע של הפרויקט.'},{li:"דחייה או טעות הן חלק מהדרך: לא קיבלתם.ן תשובה? זו לא תקלה — עוברים לאופציה הבאה."},{li:"המנטור.ית הוא.היא מצפן ששואל.ת שאלות טובות — לא נהג.ת שעושה במקומכם.ן."},{li:"טיפ זהב: החשש לפני פנייה ראשונה טבעי. ההכנה מראש מורידה את הלחץ."},{tip:"בזוגות, דקה לכל אחד.ת: פעם שפניתי למישהו.י שלא הכרתי (בחנות, בטלפון, במשרד). מה עזר לי להתגבר על החשש?",label:"פעילות (הצעה)"},{tip:'בשלב 3 פונים למומחה.ית. באתר יש משימה לניסוח ההודעה — זו "ההכנה מראש" מהטיפ.',label:"בפרויקט"}]},{title:"מיומנות 2: ניהול זמן — עובדים לאחור (5 דקות)",blocks:[{h:"בשקופית"},{ol:["מתחילים מהסוף: מסמנים את יום ההגשה, ושומרים לפניו זמן חיץ לתיקונים.","מפרקים לאבני דרך: משימה גדולה של חודש — ליעדים קטנים וברורים לכל שבוע.","תלויים באחרים? קודם! פניות ותיאומים שדורשים תשובה מאנשים אחרים יוצאים לדרך ראשונים.","בדיקה של 5 דקות: פעם בשבוע בודקים מה הושלם, מה נתקע ומה משנים לשבוע הבא."]},{tip:'בזוגות, 3 דקות: "מסיבת סוף מחצית לכיתה, בעוד שבועיים." מה היום האחרון? מה תלוי באחרים (אישור, הזמנות, כסף)? מה יוצא ראשון?',label:"פעילות (הצעה)"},{tip:"בלוח הפרויקט באתר כל משימה כבר משובצת ליום, לפני היעד של השלב. מה שתלוי באחרים — פניות למומחים.ות, בקשת הראיון והיציאה מבית הספר, שצריכות אישורים — שולחים מוקדם.",label:"בפרויקט"}]},{title:"מיומנות 3: עבודת צוות (5 דקות)",blocks:[{h:"בשקופית"},{li:"תיאום ציפיות בהתחלה: מדברים מראש על חוזקות, שעות נוחות ומה חשוב לכל אחד.ת."},{li:"חלוקה הוגנת, לא זהה: כל אחד.ת לוקח.ת אחריות שמתאימה לו.ה, אבל שניכם.ן שותפים.ות להחלטות."},{li:"תקשורת ישירה ובזמן: לא נעלמים בקבוצה. מודיעים מראש אם צץ מבחן או עיכוב."},{li:"פותרים קושי מול בן.ת הזוג: מדברים בכבוד על עומס לא מאוזן, לפני שנוצר כעס."},{h:"פעילות (הצעה): מה הייתם.ן עושים.ות?"},{p:"מקריאים תרחיש, והזוגות אומרים איזה כלל מהשקופית עוזר כאן:"},{li:'אחד.ת עושה את רוב העבודה, והשני.ה "עוזר.ת בעיצוב".'},{li:"צץ מבחן במתמטיקה בשבוע של הראיון."},{li:"בן.ת הזוג לא עונה כבר יומיים בקבוצה, ומחר צריך להגיש. (← מיומנות 4)"}]},{title:"מיומנות 4: אחריות אישית — עמידה במילה (5 דקות)",blocks:[{p:"אחריות היא לא להיות מושלמים.ות — אלא להתמודד בכנות כשקשה."},{h:"מה זה אומר בפועל (בשקופית)"},{li:"עומדים בזמנים שהתחייבתם.ן אליהם מול בן.ת הזוג."},{li:"בודקים את עצמכם.ן בכנות: מה עשיתי ומה דחיתי?"},{li:"מגיעים לפגישות מוכנים.ות, עם שאלות ממוקדות."},{li:"לא מאשימים את העומס כשאפשר לעצור ולתקן."},{h:"מה עושים כשנתקעים (בשקופית)"},{ol:["תוך 24 שעות: מעדכנים את בן.ת הזוג בכנות איפה נתקעתם.ן.","מציעים פתרון: קובעים יחד מועד חדש או חלוקה מחודשת.","תוך 48 שעות: אם עדיין תקועים.ות — פונים למנטור.ית להתייעצות."]},{tip:'חוזרים לתרחיש האחרון ממיומנות 3 ועוברים עליו לפי שלושת הצעדים. בשלב 1, בתיאום הציפיות, יש שדה ל"נוהל כשמשימה לא הושלמה בזמן" — אפשר לכתוב בו את הכלל הזה.',label:"פעילות (הצעה)"}]},{title:"ניהול סיכונים: תמיד תכינו תוכנית ב׳ (7 דקות)",blocks:[{h:"בשקופית"},{li:"אל תבנו על אופציה אחת: שמרו מראש 2–3 כיוונים או אנשי קשר לגיבוי."},{li:"קבעו זמן המתנה מקסימלי: החליטו מראש אחרי כמה ימים עוברים לאופציה הבאה."},{li:"שמרו מרווח נשימה: דברים תמיד לוקחים יותר זמן מהמתוכנן — וזה בסדר."},{tip:'"פניתם.ן למומחה.ית, ועברו 3 ימים בלי תשובה. מה עכשיו?" כל נער.ה כותב.ת בדף: אחרי כמה ימים אני עובר.ת לאפשרות הבאה, ומי יכול.ה להיות הגיבוי — גם "מישהו.י שמכיר.ה מישהו.י", מהשיעור על קישוריות.',label:"פעילות (הצעה)"}]},{title:"סיכום: מוכנים.ות להוביל? 3 כללי זהב (8 דקות)",blocks:[{ol:["תכננו לאחור, והשאירו זמן חיץ לתקלות ולהמתנות.","דברו בכנות בזוג, ותאמו ציפיות כבר בהתחלה.","תפסו פיקוד: יוזמה, תוכנית ב׳ ופנייה למנטור.ית בזמן — הן הסוד."]},{p:"תלו את הפוסטר. כל נער.ה מסיימ.ת את הדף ושומר.ת אותו לשלב 1."},{p:'השלב הבא (כמו בשקופית האחרונה): "עכשיו, כשיש לכם.ן את ארגז הכלים, נצלול לדרישות הפרויקט עצמו ונצא לדרך" — שלב 1 באתר.'}]}]},LEAD_TOOLBOX={id:"lead-toolbox",position:5,title:"דף: ארגז הכלים שלי",kind:"handout",stage_slug:null,exam_position:null,minutes:null,summary:`הדף של השיעור "איך מובילים פרויקט בעצמכם?", ${STAGE_NOTE}: חוזקה או אתגר בכל אחת מ-4 מיומנויות העל, מה עושים כשנתקעים, ותוכנית ב׳. הנערים.ות שומרים.ות אותו למיפוי החוזקות בשלב 1. עמוד אחד, עותק לכל נער.ה.`,body:[{blocks:[{fill:["שם","כיתה"]},{p:"בפרויקט הזה אתם.ן עוברים.ות ממושב הנוסע למושב הנהג. מה כבר יש בארגז הכלים שלכם.ן, ומה עוד צריך לחזק?"}]},{title:"4 מיומנויות העל",blocks:[{p:'בעמודה השנייה כתבו "חוזקה" או "אתגר". בשלישית — דוגמה אחת מהחיים שלכם.ן (בבית הספר, בבית, בחוג).'},{table:{fill:!0,widths:[36,18,46],head:["מיומנות","חוזקה או אתגר?","דוגמה מהחיים שלי"],rows:[["יוזמה: אומץ לפנות, לנסות ולהמשיך גם כשמשהו לא עובד בפעם הראשונה","",""],["ניהול זמן: תכנון לאחור, פירוק לצעדים קטנים, זמן חיץ","",""],["עבודת צוות: תיאום ציפיות, חלוקה הוגנת, תקשורת פתוחה ומכבדת","",""],["אחריות אישית: עמידה במילה, מעקב כן, ובקשת עזרה בזמן","",""]]}}]},{title:"נתקעתי — מה אני עושה?",blocks:[{p:"מה אני עושה היום כשאני נתקע.ת? ומה אעשה בפרויקט (24 שעות / 48 שעות)?"},{lines:2}]},{title:"תוכנית ב׳",blocks:[{p:"פניתי למישהו.י (מומחה.ית, ספק) ואין תשובה. אחרי כמה ימים אני עובר.ת לאפשרות הבאה? ומי יכול.ה להיות הגיבוי?"},{lines:2}]},{title:"הכלל שהכי קשה לי",blocks:[{p:"מתוך 3 כללי הזהב — באיזה הכי קשה לי לעמוד, ומה יעזור לי?"},{lines:2},{p:"שמרו את הדף: בשלב 1 (מיפוי החוזקות והחולשות, ותיאום ציפיות עם בן.ת הזוג) תשתמשו בו."}]}]},LEAD_POSTER={id:"lead-poster",position:6,title:"פוסטר: מוכנים.ות להוביל?",kind:"poster",stage_slug:null,exam_position:null,minutes:null,summary:'לתלייה בכיתה מהשיעור "איך מובילים פרויקט בעצמכם?" ועד סוף הפרויקט: 3 כללי הזהב מהמצגת, ומה עושים כשנתקעים (24 / 48 שעות). להדפסה ב-A4 או ב-A3.',body:[{title:"מוכנים.ות להוביל?",poster:{kicker:"פרויקט סיכום מחצית · שכבה ט׳",title:"מוכנים.ות להוביל?",lead:"בפרויקט הזה אתם.ן עוברים.ות ממושב הנוסע למושב הנהג.",items:[{icon:"📅",title:"תכננו לאחור",sub:"והשאירו זמן חיץ לתקלות ולהמתנות",text:"מתחילים מיום ההגשה ומפרקים ליעדים קטנים לכל שבוע. מה שתלוי באחרים (פניות, תיאומים) — יוצא ראשון."},{icon:"💬",title:"דברו בכנות בזוג",sub:"ותאמו ציפיות כבר בהתחלה",text:"חלוקה הוגנת, לא זהה. לא נעלמים: מודיעים מראש על מבחן או עיכוב."},{icon:"🧭",title:"תפסו פיקוד",sub:"יוזמה, תוכנית ב׳ ופנייה למנטור.ית בזמן",text:"לא קיבלתם.ן תשובה? זו לא תקלה — עוברים לאפשרות הבאה. שמרו מראש 2–3 אנשי קשר לגיבוי."}],strip:{title:"נתקעתם.ן?",steps:[["24 שעות","מעדכנים את בן.ת הזוג בכנות, ומציעים פתרון: מועד חדש או חלוקה מחודשת."],["48 שעות","עדיין תקועים.ות? פונים למנטור.ית."]]},foot:"המנטור.ית הוא.היא מצפן ששואל.ת שאלות טובות — לא נהג.ת שעושה במקומכם.ן."}}]},PREP_MATERIALS=[CONNECT_LESSON,CONNECT_INSIGHTS,CONNECT_POSTER,LEAD_LESSON,LEAD_TOOLBOX,LEAD_POSTER],WORKBOOK_IKAR={id:"ikar-workbook",position:11,title:"חוברת עבודה: אבחנה בין עיקר לתומך במאמרים",kind:"workbook",stage_slug:"texts",exam_position:1,minutes:45,summary:"ההכנה למבחן עיקר וטפל (שלב 4). הנערים.ות מקבלים.ות אותה מודפסת מהמזכירות, עם השם שלהם.ן. הפתרונות לתרגילים 1–2 בסוף, ולא מודפסים בעותק לנערים.ות.",body:[{title:"מהי אבחנה בין עיקר לתומך? (5 דקות)",blocks:[{p:"עיקר = הרעיונות המרכזיים והחשובים של המאמר"},{p:"תומך = פרטים משניים, דוגמאות, והסברים נוספים"},{h:"למה זה חשוב?"},{li:"עוזר להבין טקסטים במהירות"},{li:"מאפשר לסכם בצורה יעילה"},{li:"משפר את יכולת הכתיבה"},{li:"חיוני לבחינות ולמטלות"}]},{title:"חלק א׳: איך מזהים את העיקר? (15 דקות)",blocks:[{h:"3 סימנים לזיהוי העיקר:"},{h:"1. מיקום במאמר"},{li:"פתיחה וסיכום של מאמר בדרך כלל מכילים רעיונות עיקריים"},{li:"משפט פתיחה של פסקה לרוב מציג את הרעיון המרכזי שלה"},{h:"2. מילות מפתח המסמנות רעיון חשוב"},{li:'"חשוב לציין", "הנקודה המרכזית", "העיקר הוא"'},{li:'"לסיכום", "לכן", "המסקנה היא"'},{li:'"ראשית", "שנית", "לבסוף"'},{h:"3. מבנה פסקה"},{p:"בפסקה טיפוסית:"},{li:"משפט פותח = רעיון מרכזי (עיקר)"},{li:"משפטי המשך = הסברים ודוגמאות (טפל)"},{li:"משפט מסכם = חיזוק הרעיון המרכזי (עיקר)"},{h:"תרגיל 1: זיהוי הרעיון המרכזי בפסקה"},{p:"הוראות: קראו את הפסקה הבאה וסמנו את המשפט המכיל את הרעיון המרכזי."},{doc:{paras:['השימוש הגובר במסכים משפיע על איכות השינה של בני נוער. מחקרים מראים כי האור הכחול הנפלט ממסכים מעכב את ייצור הורמון המלטונין, האחראי על הרגשת הישנוניות. לדוגמה, מחקר שנערך בארה"ב הראה כי בני נוער שמשתמשים בטלפון חכם לפני השינה ישנים בממוצע שעה פחות בלילה. בנוסף, שימוש במסכים לפני השינה קשור לקשיי הירדמות ולתחושת עייפות גדולה יותר במהלך היום. לכן, מומלץ להפסיק את השימוש במסכים לפחות שעה לפני השינה.']}}]},{title:"חלק ב׳: איך מבחינים בין עיקר לטפל? (15 דקות)",blocks:[{h:'סוגי מידע שהם לרוב "עיקר":'},{li:"הטענה המרכזית של המאמר"},{li:"הרעיונות המרכזיים של כל פסקה"},{li:"מסקנות והשלכות חשובות"},{h:'סוגי מידע שהם לרוב "טפל":'},{li:"דוגמאות ספציפיות"},{li:"נתונים מספריים מפורטים"},{li:"הסברים מורחבים"},{li:"אנקדוטות (סיפורים קצרים)"},{h:"תרגיל 2: סיווג מידע כעיקר או טפל"},{p:"הוראות: קראו את הקטע הבא וסמנו כל משפט כעיקר (ע) או טפל (ט)."},{doc:{paras:["(1) זיהום אוויר הוא אחת הבעיות הסביבתיות החמורות ביותר בערים גדולות. (2) בערים כמו תל אביב, ירושלים וחיפה, זיהום האוויר נובע בעיקר מפליטות של כלי רכב ומתעשייה. (3) מחקר שנערך בשנת 2022 בחיפה הראה כי ברחובות עמוסי תנועה רמת חלקיקי ה-PM2.5 גבוהה פי 3 מהתקן המומלץ על ידי ארגון הבריאות העולמי. (4) חשיפה ממושכת לזיהום אוויר מגבירה את הסיכון למחלות נשימה, מחלות לב וסוגים מסוימים של סרטן. (5) לדוגמה, מחקר שעקב אחר 10,000 תושבים במשך 15 שנה מצא קשר ישיר בין רמות גבוהות של זיהום אוויר לבין עלייה של 17% בשיעור מחלות לב. (6) הפחתת זיהום האוויר בערים דורשת פעולה משולבת הכוללת הגבלת תנועת כלי רכב, שיפור התחבורה הציבורית ופיקוח הדוק יותר על פליטות תעשייתיות."]}}]},{title:"חלק ג׳: סיכום מאמר — תרגול (10 דקות)",blocks:[{h:"תהליך הסיכום בשלבים:"},{li:"קוראים את הטקסט ומזהים את הנושא המרכזי"},{li:"מסמנים את הרעיונות העיקריים"},{li:"משמיטים דוגמאות ופרטים משניים"},{li:"מחברים את הרעיונות העיקריים למשפטים קצרים וברורים"},{h:"מחוון להערכת סיכום"},{table:{head:["קריטריון","טוב מאוד","בינוני","טעון שיפור"],rows:[["תוכן עיקרי","כל הרעיונות המרכזיים והטענה העיקרית נמצאים בסיכום.","רוב הרעיונות המרכזיים נמצאים, אך חסר רעיון חשוב אחד.","חסרים רעיונות מרכזיים רבים או הטענה העיקרית."],["קיצור והשמטת טפל","השמטתי דוגמאות, פרטים משניים והסברים מיותרים. הסיכום קצר משמעותית מהמקור.","השמטתי חלק מהפרטים המשניים, אך כללתי מידע לא חיוני.","כללתי פרטים רבים שאינם חיוניים. הסיכום ארוך מדי."],["ניסוח עצמאי","כתבתי במילים שלי ולא העתקתי משפטים מהטקסט המקורי.","חלק מהסיכום במילים שלי וחלק מועתק מהמקור.","רוב הסיכום מועתק ישירות מהטקסט המקורי."],["מבנה וקישור","הסיכום כולל משפט פתיחה ברור, גוף מאורגן היטב עם מעברים הגיוניים בין רעיונות, ומשפט סיכום מתאים.","הסיכום מאורגן באופן כללי אך חסר משפט פתיחה או סיכום ראויים, או שחסרות מילות קישור מתאימות.","הסיכום לא מאורגן, אין משפטי פתיחה וסיכום, וקשה לעקוב אחר הרעיונות."],["דיוק","כל המידע בסיכום מדויק ותואם את הטקסט המקורי.","רוב המידע מדויק, אך יש 1–2 אי-דיוקים.","הסיכום מכיל מספר טעויות או פרשנויות שגויות."]]}},{h:"תרגיל 3: סיכום קטע קצר"},{p:"הוראות: קראו את הקטע הבא וסכמו אותו ב-2–3 משפטים. השתמשו במחוון כדי להעריך את הסיכום שלכם.ן."},{doc:{title:"הרגלי קריאה בעידן הדיגיטלי",paras:['העידן הדיגיטלי שינה באופן משמעותי את הרגלי הקריאה שלנו. לפני המצאת האינטרנט והמכשירים הדיגיטליים, אנשים נטו לקרוא ספרים וטקסטים ארוכים באופן רציף ועמוק. כיום, לעומת זאת, הקריאה הפכה למקוטעת יותר — אנחנו "סורקים" טקסטים במהירות, קופצים בין קישורים ומסתפקים לעתים בקריאת כותרות וסיכומים.',"מחקר של אוניברסיטת סטנפורד משנת 2021 מצא כי זמן הריכוז הממוצע בקריאת טקסט דיגיטלי ירד מ-12 דקות בשנת 2000 ל-3 דקות בלבד כיום. החוקרים בדקו 5,000 משתתפים בגילאי 18–35 וניתחו את דפוסי הקריאה שלהם באמצעות מעקב אחר תנועות עיניים וזמני מסך.","ההשפעה של שינוי זה מורכבת. מצד אחד, אנחנו צורכים יותר מידע מבעבר ומסוגלים לסנן במהירות תוכן לא רלוונטי. מצד שני, היכולת שלנו להתעמק בטקסטים ארוכים ומורכבים נפגעת, וזה עלול להשפיע על הבנת הנקרא וזכירת המידע לטווח ארוך.","מומחים ממליצים לשלב בין סוגי הקריאה — לשמור על זמן מוגדר לקריאה עמוקה של ספרים וטקסטים ארוכים, ללא הסחות דעת, לצד הקריאה המהירה והיעילה של מידע דיגיטלי."]}},{p:"מקום לתשובה:"},{lines:5}]},{title:"סיכום וטיפים (5 דקות יישום)",blocks:[{h:"שלושה טיפים לזיהוי מהיר של עיקר וטפל:"},{li:"חפשו תבניות: פתיחה וסיכום של מאמר, פתיחה וסיום של פסקה"},{li:"שימו לב למילות מפתח: מילים המדגישות חשיבות או מסקנה"},{li:"שאלו שאלות:",sub:["מהו הנושא המרכזי של הקטע?","אילו רעיונות מרכזיים מציג הכותב?","אילו חלקים מספקים רק דוגמאות והסברים?"]},{p:"זכרו: הבחנה בין עיקר לטפל היא מיומנות שמשתפרת עם תרגול!"}]},{title:"פתרונות",key:!0,blocks:[{p:"הפתרונות לתרגילים 1–2 נמצאים רק באתר האמיתי, ונפתחים רק לצוות."}]}]},EXAM_PLACEHOLDER={id:"ikar-exam",position:12,title:"מבחן קצר: זיהוי עיקר וטפל והערכת סיכומים",kind:"exam",stage_slug:"texts",exam_position:1,minutes:20,summary:"מבחן 1 (20 דקות), עם תשובון לצוות.",body:[{title:"המבחן לא נמצא בהדגמה",blocks:[{p:"המבחן והתשובון נמצאים רק באתר האמיתי, ונפתחים רק לצוות (מחנכים.ות, מנטורים.ות והמנהלת)."},{p:"ההדגמה פתוחה לכל מי שיש לו.ה את הקישור, ולכן המבחן לא נכנס אליה בכלל — גם לא לקוד של האתר."}]}]},OPEN_MATERIALS=[...PREP_MATERIALS,WORKBOOK_IKAR],MATERIAL_COLUMNS=["id","position","title","kind","stage_slug","exam_position","minutes","summary","body"],materialRow=e=>MATERIAL_COLUMNS.map(t=>t==="body"?JSON.stringify(e.body):e[t]??null),KIND={user:1,class:2,group:3,mentor:4,cap:5,slot:6,stage:7,sem:8,crit:9,ver:10,misc:11,pool:12},sid=(e,t)=>`${KIND[e].toString(16).padStart(8,"0")}-0000-4000-8000-${t.toString(16).padStart(12,"0")}`,q=e=>e==null?"null":typeof e=="number"||typeof e=="boolean"?String(e):`'${String(e).replace(/'/g,"''")}'`,insert=(e,t,I)=>I.length?`insert into ${e} (${t.join(", ")}) values
  ${I.map(B=>`(${B.map(q).join(", ")})`).join(`,
  `)};
`:"",DAY=864e5,isoDate=e=>new Date(e).toISOString().slice(0,10),isoTime=e=>new Date(e).toISOString(),STAGES=[["pair","הקמת זוג: חוזה ותפקידים","המחנך.ת מאשר.ת את הזוג"],["question","שאלת חקר ותתי-שאלות","דורשת אישור של המחנך.ת"],["sources_plan","מקור חזותי ומומחה",""],["texts","שני מקורות טקסטואליים (קריאה פעילה)",""],["visual","ניתוח המקור החזותי / חוברת מיומנויות",""],["interview","ראיון מומחה",""],["writing","כתיבה ממזגת ועמדה אישית",""],["creative","תוצר יצירתי","מסר ורגש; טיוטות א/ב/ג; מבחן עיוור AI; משוב עמיתים. מצגת או פוסטר אינם תוצר תקף."],["explain","פסקת הסבר",""],["reflection","רפלקציה, ביבליוגרפיה והצגה",""]],EXAMS=["בחינה 1 (20 דקות)","בחינה 2 (20 דקות)","בחינה 3 (20 דקות)"],BIZ_STAGES=[["biz_team","הצוות שלנו","המחנך.ת מאשר.ת את הצוות"],["biz_product","מה נייבא?","בחירת מוצר והשאלה הגדולה; המחנך.ת מאשר.ת"],["biz_customers","מי יקנה? מחקר שוק","קהל יעד, פרסונה וסקר של 10 אנשים לפחות"],["biz_supplier",'כמה זה עולה בחו"ל? ספקים',"שני ספקים לפחות, שער חליפין ומיסים ביבוא"],["biz_market","כמה זה עולה בארץ? מתחרים","מחיר שוק ויתרון תחרותי"],["biz_interview","שואלים בעל.ת עסק","ראיון, עם אישור הורים"],["biz_profit","כמה נרוויח? התוכנית הכספית","עלות ליחידה, מחיר, הון התחלתי, נקודת איזון וסיכונים"],["biz_brand","המותג והשיווק","שם, סלוגן, הצעת ערך, 4P ומודעה"],["biz_plan","התוכנית העסקית","SWOT, תקציר מנהלים והתשובה לשאלה הגדולה"],["biz_pitch","המצגת העסקית","פיץ' של עד 5 דקות, ורפלקציה"]],PROGRAM_OF={ט2:"business"},PERIODS=[{n:1,start:"09:00",end:"09:50"},{n:2,start:"09:50",end:"10:35"},{n:3,start:"10:50",end:"11:30"},{n:4,start:"11:30",end:"12:15"},{n:5,start:"12:30",end:"13:15"},{n:6,start:"13:15",end:"14:00"},{n:7,start:"14:30",end:"15:10"},{n:8,start:"15:10",end:"15:55"}],P=e=>PERIODS.find(t=>t.n===e),SAMPLE_PERIODS=[P(4),P(5),P(6),P(7)],SAMPLE_BLOCK_DAYS={ט1:[0,1,2,4],ט3:[1,2,3,4]},blocksOfClass=e=>REAL_BLOCKS[e]||(SAMPLE_BLOCK_DAYS[e]||[]).map(t=>[t,P(4).start,P(7).end]),periodsInBlocks=e=>blocksOfClass(e).flatMap(([t,I,B])=>PERIODS.filter(tr=>tr.start>=I&&tr.end<=B).map(tr=>`${t}|${tr.n}`)),SCHEDULE={starts_on:"2026-12-13",ends_on:"2027-01-10",signup_deadline:"2026-12-14T21:59:00Z",stages:{pair:"2026-12-13",question:"2026-12-14",sources_plan:"2026-12-16",texts:"2026-12-17",visual:"2026-12-21",interview:"2026-12-24",writing:"2026-12-28",creative:"2027-01-05",explain:"2027-01-07",reflection:"2027-01-10"},exams:["2026-12-17","2026-12-28",null],project_blocks:14,days_off:[["2026-12-20","צום עד 13:30",null,!0],["2026-12-24","למידה מרחוק: עובדים באתר מהבית",null,!0],["2026-12-29","סיור בתל אביב",["ט3","ט2"],!1],["2026-12-31","יום שיא בעברית",null,!1]]},REAL_BLOCKS={ט1:[[0,"11:30","14:00"],[1,"11:30","14:00"],[3,"09:50","12:15"],[4,"12:30","15:10"]],ט3:[[0,"11:30","14:00"],[1,"12:30","15:10"],[2,"11:30","14:00"],[4,"10:50","13:15"]],ט2:[[0,"09:00","09:50"],[1,"13:15","14:00"],[2,"13:15","14:00"],[4,"09:00","09:50"]]},OPENING_MENTORS=[["זהר",[["ט1",4]]],["רחל",[["ט1",3]]],["אמיתי",[["ט3",4]]],["ריעות",[["ט3",2],[null,2]]],["איתמר",[["ט3",3]]],["נילי",[["ט3",1]]],["הלנה",[[null,2]]],["מיה",[[null,2]]],["נעמה",[[null,3]]],["רפאל",[[null,3]]],["שירה",[[null,2]]],["רות",[["ט2",2]]]],OPENING_POOL=[["ט1",8],["ט3",4],[null,2]],TEST_MENTORS=[["מנטור.ית א",[[null,6]]],["מנטור.ית ב",[["ט1",4]]],["מנטור.ית ג",[["ט3",4]]],["מנטור.ית ד",[[null,2]]],["מנטור.ית ה",[["ט3",2]]],["מנטור.ית ו",[["ט1",1]]],["מנטור.ית ז",[["ט2",1]]],["מנטור.ית ח",[[null,1]]]],TEST_POOL=[["ט1",4],["ט3",3],[null,2]],GIRLS=["נועה","תמר","יעל","אביגיל","הדס","רוני","אלה","נגה","טליה","מיכל","הילה","שקד","ליה","עדי","אגם","אורין","בתאל","גאיה","דנה","הודיה","ורד","זיו","חן","טל","יובל","כרמל","לירון"],BOYS=["אביב","אלון","ברק","גיל","דור","הלל","ידידיה","יונתן","נדב","עומר","עידו","צור","רועי","שחר","תומר","אריאל","בצלאל","דביר","הראל","יאיר","מתן","נועם","עמית","שגיא"],MIXED=["אליה","יוסף","אור","רננה","שילה"],INITIALS=["כ.","ל.","מ.","ש.","ב.","ג.","ד.","ר.","פ."],CLASSES=[["ט1","",GIRLS,[...Array(12).fill(2),3]],["ט2","כיתה מקדמת · מסלול ייעודי",MIXED,[2,3]],["ט3","",BOYS,Array(12).fill(2)]],DEMO_CODES={ט1:"TETAAA",ט2:"TETBBB",ט3:"TETCCC",ט4:"TETDDD"},QUESTIONS=["איך רשתות חברתיות משנות את הדרך שבה בני נוער יוצרים חברויות?","מה הופך קהילה מקוונת לקהילה תומכת?","האם היכרות עם אנשים מחוץ לבית הספר משפיעה על הבחירות שלנו?","איך נוצרים קשרים בין דורות בשכונה?","מה הקשר בין תחושת שייכות לבין הצלחה בלימודים?","איך אנשים מוצאים מנטורים, ומה הם מקבלים מהם?","האם אפשר לבנות חברות אמיתית רק דרך המסך?","איך קשרים בין עסקים קטנים מחזקים עיר?","מה גורם לאנשים לבקש עזרה מאנשים שהם לא מכירים?","איך ארגוני מתנדבים יוצרים רשת של אנשים?"],SUBS=["מה אומרים המחקרים על זה?","מה חושבים על זה אנשים בגילנו?","מה אפשר ללמוד ממקרה אמיתי?"],AI_SUMMARIES=["ה-AI הציע לחזק את הקשר בין שני המקורות ולהוסיף דוגמה מהשטח.","לפי ה-AI הסיכום ברור, אבל חסר הסבר למה המקור אמין.","ה-AI שאל מה העמדה האישית שלנו; עוד לא ענינו.","ה-AI הציע לקצר את הפתיחה ולהתחיל מהשאלה."],PROGRESS=[4,3,5,2,3,1,4,2,3,0,5,3,1];function buildSeed({variant:e="demo",now:t=Date.now()}={}){var Ds,Os;const I=typeof t=="number"?t:Date.parse(t),B=[],tr=[],rr={},ir=e==="opening",lr=sid("sem",1);rr.semester=lr;const _r=I-10*DAY,dr=I+18*DAY,fr=e==="test";B.push(insert("public.semesters",["id","name","topic","starts_on","ends_on","is_active","signup_deadline","stuck_days","meeting_gap_days","slot_default_pairs","periods","project_blocks"],[[lr,'סמסטר א׳ תשפ"ז',"קישוריות / נטוורקינג",fr?isoDate(_r):SCHEDULE.starts_on,fr?isoDate(dr):SCHEDULE.ends_on,!0,fr?isoTime(I+2*DAY):SCHEDULE.signup_deadline,4,8,2,JSON.stringify(PERIODS),fr?null:SCHEDULE.project_blocks]]));const wr=ir||e==="demo"?CLASSES:[...CLASSES,["ט4","כיתה ריקה (לבדיקה)",[],[]]],xr={};wr.forEach(([mr],br)=>{xr[mr]=sid("class",br+1)}),rr.classes=xr,B.push(insert("public.classes",["id","name","track","uses_grade_pool","program"],wr.map(([mr,br])=>[xr[mr],mr,br,!(mr==="ט2"&&e!=="test"),PROGRAM_OF[mr]||"research"]))),B.push(insert("public.block_days_off",["semester_id","class_id","on_date","label","has_block"],fr?[[lr,null,isoDate(I-3*DAY),"יום שיא (בדיקה)",!1]]:SCHEDULE.days_off.flatMap(([mr,br,kr,Fr])=>kr?kr.filter(Pr=>xr[Pr]).map(Pr=>[lr,xr[Pr],mr,br,Fr]):[[lr,null,mr,br,Fr]]))),ir?B.push(wr.map(([mr])=>`insert into public.class_codes (class_id, code) values (${q(xr[mr])}, private.new_code());
`).join("")):B.push(insert("public.class_codes",["class_id","code"],wr.map(([mr])=>[xr[mr],DEMO_CODES[mr]])));const vr={},Mr=STAGES.map(([mr,br,kr],Fr)=>{vr[mr]=sid("stage",Fr+1);const Pr=fr?isoDate(_r+Math.round((Fr+1)*2.7)*DAY):SCHEDULE.stages[mr];return[vr[mr],lr,"stage",Fr+1,mr,br,kr,mr==="question"||mr==="pair",Pr,"research"]}),Ar=EXAMS.map((mr,br)=>{const kr=sid("stage",100+br);return Mr.push([kr,lr,"exam",br+1,null,mr,"",!1,fr?isoDate(_r+(4+br*7)*DAY):SCHEDULE.exams[br],"research"]),kr});BIZ_STAGES.forEach(([mr,br,kr],Fr)=>{vr[mr]=sid("stage",200+Fr),Mr.push([vr[mr],lr,"stage",Fr+1,mr,br,kr,mr==="biz_team"||mr==="biz_product",fr?isoDate(_r+Math.round((Fr+1)*2.7)*DAY):SCHEDULE.stages[STAGES[Fr][0]],"business"])}),rr.stages=vr,rr.exams=Ar,B.push(insert("public.stages",["id","semester_id","kind","position","slug","title","details","needs_approval","due_on","program"],Mr));const Ir=e==="test"?TEST_MENTORS:OPENING_MENTORS,Cr=e==="test"?TEST_POOL:OPENING_POOL,gr=Ir.map(([mr,br],kr)=>({id:sid("mentor",kr+1),name:mr,email:ir?null:e==="demo"&&mr==="נעמה"?"naama@demo.local":`mentor${kr+1}@demo.local`,caps:br.map(([Fr,Pr],Sr)=>({id:sid("cap",(kr+1)*10+Sr),cls:Fr,classId:Fr?xr[Fr]:null,pairs:Pr,used:0})),slots:[]}));rr.mentors=gr.map(mr=>({id:mr.id,name:mr.name,email:mr.email,caps:mr.caps.map(br=>({id:br.id,classId:br.classId,pairs:br.pairs}))}));const hr=Cr.map(([mr,br],kr)=>({id:sid("pool",kr+1),classId:mr?xr[mr]:null,seats:br}));rr.pool=hr;const yr=[];ir||(yr.push({email:"naama@demo.local",name:"נעמה (מנהלת)",admin:!0,uid:sid("user",1001)}),(e==="demo"?[["ט1","זהר"],["ט2","רות"],["ט3","איתמר"]]:[["ט1","מיכל (מחנכת ט1)"],["ט2","יוסי (מחנך ט2)"],["ט3","דוד (מחנך ט3)"],...xr.ט4?[["ט4","רינה (מחנכת ט4)"]]:[]]).forEach(([br,kr],Fr)=>{const Pr=e==="demo"&&gr.find(Sr=>Sr.name===kr);yr.push(Pr?{email:Pr.email,name:kr,admin:!1,uid:sid("user",1100+gr.indexOf(Pr)),homeroomOf:br}:{email:`homeroom${Fr+1}@demo.local`,name:kr,admin:!1,uid:sid("user",1002+Fr),homeroomOf:br})}),gr.forEach((br,kr)=>{yr.some(Fr=>Fr.email===br.email)||yr.push({email:br.email,name:br.name,admin:!1,uid:sid("user",1100+kr)})}),B.push(insert("public.staff",["email","full_name","is_admin"],yr.map(br=>[br.email,br.name,br.admin]))),B.push(insert("public.class_homerooms",["class_id","staff_email"],yr.filter(br=>br.homeroomOf).map(br=>[xr[br.homeroomOf],br.email]))),B.push(insert("auth.users",["id","email","raw_user_meta_data"],yr.map(br=>[br.uid,br.email,JSON.stringify({full_name:br.name})]))),rr.staff=Object.fromEntries(yr.map(br=>[br.email,br.uid])),rr.admin=yr[0].uid,rr.homeroom=Object.fromEntries(yr.filter(br=>br.homeroomOf).map(br=>[br.homeroomOf,br.uid])),rr.mentorUser=Object.fromEntries(gr.map(br=>[br.id,yr.find(kr=>kr.email===br.email).uid])),tr.push({id:rr.admin,role:"admin",label:"נעמה · מנהלת"}),yr.filter(br=>br.homeroomOf).forEach(br=>{const kr=gr.some(Fr=>Fr.email===br.email);tr.push({id:br.uid,role:"homeroom",label:e==="demo"?`${br.name} · מחנך.ת ${br.homeroomOf}${kr?" ומנטור.ית":""}`:br.name})}),gr.filter(br=>!yr.some(kr=>kr.homeroomOf&&kr.email===br.email)).forEach(br=>tr.push({id:rr.mentorUser[br.id],role:"mentor",label:`${br.name} · מנטור.ית`}))),B.push(insert("public.mentors",["id","full_name","staff_email"],gr.map(mr=>[mr.id,mr.name,mr.email]))),B.push(insert("public.mentor_capacity",["id","semester_id","mentor_id","class_id","pairs"],gr.flatMap(mr=>mr.caps.map(br=>[br.id,lr,mr.id,br.classId,br.pairs])))),B.push(insert("public.grade_pool",["id","semester_id","class_id","seats"],hr.map(mr=>[mr.id,lr,mr.classId,mr.seats])));const $r=Object.entries(REAL_BLOCKS).flatMap(([mr,br])=>br.map(([kr,Fr,Pr])=>[lr,xr[mr],kr,Fr,Pr,"בלוק פרויקט"]));if(B.push(insert("public.class_blocks",["semester_id","class_id","weekday","starts_at","ends_at","label"],$r)),e!=="test"){const mr=(br,kr)=>br.map(([Fr,Pr,Sr,Ur,Lr],Jr)=>[lr,kr,Jr+1,Fr,Pr,Sr,Sr,Ur,JSON.stringify(Lr)]);B.push(insert("public.rubric_criteria",["semester_id","program","position","title","applies_to","max_score","weight","description","levels"],[...mr(RUBRIC_A,"research"),...mr(RUBRIC_BIZ,"business")]))}if(ir)return{sql:B.join(`
`),users:tr,ids:rr};B.push(insert("public.materials",MATERIAL_COLUMNS,[...OPEN_MATERIALS,EXAM_PLACEHOLDER].map(materialRow)));let zr=0;const Dr=[],es=wr.map(([mr])=>mr).filter(mr=>!(mr==="ט2"&&e!=="test")&&blocksOfClass(mr).length);gr.forEach((mr,br)=>{const kr=mr.caps.reduce((Sr,Ur)=>Sr+Ur.pairs,0),Fr=[...new Set(mr.caps.flatMap(Sr=>Sr.cls?[Sr.cls]:es))].map(Sr=>new Set(periodsInBlocks(Sr))).filter(Sr=>Sr.size);let Pr=Fr.length?[...Fr[0]].filter(Sr=>Fr.every(Ur=>Ur.has(Sr))):[];Pr.length||(Pr=[...new Set(Fr.flatMap(Sr=>[...Sr]))]),Pr.sort((Sr,Ur)=>Sr.split("|")[0]-Ur.split("|")[0]||Sr.split("|")[1]-Ur.split("|")[1]);for(let Sr=0;Sr<Math.ceil(kr/2);Sr++){const Ur=SAMPLE_PERIODS[(br+Sr*3)%SAMPLE_PERIODS.length],Lr=Pr.length?Pr[(br+Sr*3)%Pr.length].split("|").map(Number):null,[Jr,ls,ms]=Lr?[Lr[0],P(Lr[1]).start,P(Lr[1]).end]:[(br+Sr)%5,Ur.start,Ur.end],Ls={id:sid("slot",++zr),used:0,max:2};mr.slots.push(Ls),Dr.push([Ls.id,lr,mr.id,Jr,ls,ms,!0,2])}}),B.push(insert("public.mentor_slots",["id","semester_id","mentor_id","weekday","starts_at","ends_at","in_block","max_pairs"],Dr));let rs=0,ns=0;const Or=[],Gr=[];rr.groups={},rr.students={};for(const[mr,,br,kr]of wr){let Fr=0;rr.groups[mr]=[],rr.students[mr]=[],kr.forEach((Pr,Sr)=>{const Ur={id:sid("group",++ns),cls:mr,classId:xr[mr],index:Sr,members:[],progress:PROGRESS[Sr%PROGRESS.length]};for(let Lr=0;Lr<Pr;Lr++){const Jr=sid("user",++rs),ls=`${br[Fr]} ${INITIALS[Fr%INITIALS.length]}`;Fr++,Ur.members.push({uid:Jr,name:ls}),Gr.push([Jr,`student${rs}@demo.local`,JSON.stringify({full_name:ls})]),rr.students[mr].push(Jr)}Or.push(Ur),rr.groups[mr].push(Ur.id)})}const Qr=mr=>PROGRAM_OF[mr.cls]==="business",ss=mr=>Qr(mr)?BIZ_STAGES:STAGES,ts=e==="demo"?Or.find(mr=>mr.cls==="ט2"):null;ts&&(ts.progress=8),B.push(insert("auth.users",["id","email","raw_user_meta_data"],Gr));for(const[mr]of wr){const br=Or.filter(kr=>kr.cls===mr).flatMap(kr=>kr.members.map(Fr=>Fr.uid));br.length&&B.push(`update public.profiles set class_id = ${q(xr[mr])} where user_id in (${br.map(q).join(", ")});
`)}const as=mr=>`G${String(mr).padStart(5,"0")}`.replace(/0/g,"Q");B.push(insert("public.groups",["id","semester_id","class_id","invite_code","last_activity_at","created_at"],Or.map((mr,br)=>[mr.id,lr,mr.classId,as(br+1),isoTime(I-(mr.index%4===3?6:mr.index%5===4?3:1)*DAY-br%7*36e5),isoTime(_r)]))),B.push(insert("public.group_members",["group_id","user_id","semester_id"],Or.flatMap(mr=>mr.members.map(br=>[mr.id,br.uid,lr])))),tr.push(...["ט1","ט2","ט3"].flatMap(mr=>{const br=Or.filter(Sr=>Sr.cls===mr),Fr=[br[0],br.find(Sr=>Sr.members.length===3)].filter(Boolean).map(Sr=>({id:Sr.members[0].uid,role:"student",label:`${Sr.members[0].name} · ${mr}${Sr.members.length===3?" (שלישייה)":""}`})),Pr=e==="test"&&br.find(Sr=>Sr.members.length===3);return Pr&&Fr.push({id:Pr.members[1].uid,role:"student",label:`${Pr.members[1].name} · ${mr} (שלישייה, 2)`}),Fr}));const os=mr=>rr.homeroom[mr.cls],Es=[],_s=[];let Ns=0;Or.forEach((mr,br)=>{if(Qr(mr))return;const kr=QUESTIONS[br%QUESTIONS.length],Fr=JSON.stringify(SUBS.slice(0,2+br%2)),Pr=(Sr,Ur,Lr)=>{const Jr=sid("ver",++Ns);return Es.push([Jr,mr.id,Sr,Ur,Fr,mr.members[0].uid,isoTime(Lr)]),Jr};if(mr.progress>=2)if(br%3===0){const Sr=Pr(1,kr.replace("?"," בעולם?"),_r+1*DAY);_s.push([Sr,mr.id,"returned",JSON.stringify({open:!0,topic:!0,researchable:!1,not_closed:!0,relevant:!0}),"השאלה רחבה מדי. נסו לצמצם למקום או לקבוצה מסוימת.",os(mr),isoTime(_r+2*DAY)]);const Ur=Pr(2,kr,_r+3*DAY);_s.push([Ur,mr.id,"approved",JSON.stringify({open:!0,topic:!0,researchable:!0,not_closed:!0,relevant:!0}),"",os(mr),isoTime(_r+4*DAY)])}else{const Sr=Pr(1,kr,_r+1*DAY);_s.push([Sr,mr.id,"approved",JSON.stringify({open:!0,topic:!0,researchable:!0,not_closed:!0,relevant:!0}),"",os(mr),isoTime(_r+2*DAY)])}else if(mr.progress===1){const Sr=Pr(1,kr,I-(1+br%3)*DAY);mr.cls==="ט3"&&mr.index===5&&_s.push([Sr,mr.id,"escalated","{}","לא בטוח שזה מתאים לנושא. נעמה, מה דעתך?",os(mr),isoTime(I-DAY/2)])}}),B.push(insert("public.question_versions",["id","group_id","version","main_question","sub_questions","submitted_by","submitted_at"],Es)),B.push(insert("public.question_reviews",["version_id","group_id","action","checklist","note","reviewed_by","reviewed_at"],_s));const ys=[];Or.forEach((mr,br)=>{ss(mr).forEach(([kr],Fr)=>{const Pr=Fr+1;let Sr=null;if(Pr<=mr.progress?Sr="approved":Pr===mr.progress+1&&(Sr=kr==="question"?mr.progress===1?"submitted":null:["in_progress","submitted","in_progress","returned"][br%4]),mr.progress===1&&kr==="question"&&(Sr="submitted"),!Sr)return;const Ur=Sr==="approved"||Sr==="returned",Lr=!Qr(mr)&&(Sr==="submitted"||Ur&&Pr>=3)?AI_SUMMARIES[(br+Pr)%AI_SUMMARIES.length]:"";ys.push([mr.id,vr[kr],Sr,Sr==="returned"?"חסרים מקורות. הוסיפו מקור שני והגישו שוב.":"",Sr==="submitted"||Ur?isoTime(_r+Pr*2*DAY):null,Ur?isoTime(_r+(Pr*2+1)*DAY):null,Ur?os(mr):null,kr==="question"?"":Lr])})}),B.push(insert("public.submissions",["group_id","stage_id","status","note","submitted_at","decided_at","decided_by","ai_summary"],ys));const ps={},Ss=mr=>{var br;return((br=hr.find(kr=>kr.classId===mr))==null?void 0:br.seats)||0},Bs=((Ds=hr.find(mr=>mr.classId===null))==null?void 0:Ds.seats)||0,Gs=()=>Object.entries(ps).reduce((mr,[br,kr])=>mr+Math.max(0,kr-Ss(br)),0),Hs=mr=>(ps[mr]||0)<Ss(mr)||Gs()<Bs,ks=[];rr.assignments={};const As=[],Ws=["ט1","ט3","ט2"].map(mr=>Or.filter(br=>br.cls===mr));for(let mr=0;mr<13;mr++)Ws.forEach(br=>br[mr]&&As.push(br[mr]));As.forEach(mr=>{if(mr.index%5===4)return;let br=null;for(const kr of gr){const Fr=kr.caps.find(Sr=>Sr.classId===mr.classId&&Sr.used<Sr.pairs),Pr=kr.slots.find(Sr=>Sr.used<Sr.max);if(Fr&&Pr){br={m:kr,cap:Fr,slot:Pr};break}}if(!br&&Hs(mr.classId)){for(const kr of gr){const Fr=kr.caps.find(Sr=>Sr.classId===null&&Sr.used<Sr.pairs),Pr=kr.slots.find(Sr=>Sr.used<Sr.max);if(Fr&&Pr){br={m:kr,cap:Fr,slot:Pr};break}}br&&(ps[mr.classId]=(ps[mr.classId]||0)+1)}br&&(br.cap.used++,br.slot.used++,mr.mentor=br.m,rr.assignments[mr.id]=br.m.id,ks.push([lr,mr.id,br.m.id,br.cap.id,br.slot.id,"signup",mr.members[0].uid,isoTime(_r+(1+mr.index%3)*DAY)]))}),B.push(insert("public.assignments",["semester_id","group_id","mentor_id","capacity_id","slot_id","source","created_by","created_at"],ks));const gs=Or.find(mr=>mr.cls==="ט1"&&!mr.mentor);if(gs&&tr.push({id:gs.members[0].uid,role:"student",label:`${gs.members[0].name} · ט1 (עוד בלי מנטור.ית)`}),e==="demo"){const mr=sid("user",900);B.push(insert("auth.users",["id","email","raw_user_meta_data"],[[mr,"new@demo.local",JSON.stringify({full_name:"נער.ה חדש.ה"})]])),tr.push({id:mr,role:"student",label:"נער.ה חדש.ה · עוד בלי כיתה (קוד: TETAAA)"})}const hs=[];Or.filter(mr=>mr.mentor).forEach((mr,br)=>{const kr=mr.mentor===gr[2],Fr=I-(kr?12:2+br%4)*DAY,Pr=mr.progress<=1?"needs_attention":mr.index%4===3?"stuck":"on_track",[Sr,Ur,Lr,Jr]=Qr(mr)?["היכרות ובחירת תחום למוצר","למצוא שלושה רעיונות למוצר","עברנו על תוצאות הסקר","להשוות לפחות שני ספקים"]:["היכרות ובחירת כיוון לשאלה","לנסח שלוש שאלות אפשריות","עברנו על המקורות שמצאו","לסכם את המקור השני לפי המחוון"];hs.push([mr.id,mr.mentor.id,isoDate(Fr-7*DAY),Sr,Ur,"on_track",isoDate(Fr),rr.mentorUser[mr.mentor.id]]),br%3!==2&&hs.push([mr.id,mr.mentor.id,isoDate(Fr),Lr,Jr,Pr,isoDate(Fr+7*DAY),rr.mentorUser[mr.mentor.id]])}),B.push(insert("public.meetings",["group_id","mentor_id","met_on","discussed","next_steps","status","next_meeting_on","created_by"],hs));const bs=[];Or.forEach((mr,br)=>{if(br%4!==1)return;const kr=mr.members[1];bs.push([mr.id,kr.uid,isoDate(I),"block",br%8===1?"מחלה":"",rr.homeroom[mr.cls]]),br%8===1&&bs.push([mr.id,kr.uid,isoDate(I-2*DAY),"block","מחלה",rr.homeroom[mr.cls]])}),B.push(insert("public.absences",["group_id","user_id","absent_on","source","note","recorded_by"],bs));const ws=Or.find(mr=>mr.mentor&&mr.cls==="ט1"&&mr.progress<=2);ws&&B.push(insert("public.flags",["group_id","kind","message","raised_by","created_at"],[[ws.id,"help","הזוג לא הגיע לשתי הפגישות האחרונות. אפשר לבדוק מה קורה?",rr.mentorUser[ws.mentor.id],isoTime(I-DAY)]]));const Cs=Or.find(mr=>mr.cls==="ט3"&&mr.progress===0);Cs&&B.push(insert("public.reminders",["group_id","message","created_by","created_at"],[[Cs.id,"תזכורת: חוזה הזוג היה צריך להיות מוגש השבוע.",rr.homeroom.ט3,isoTime(I-2*DAY)]]));const Fs=(mr,br,[kr,Fr,Pr],Sr,Ur,{parents:Lr=!1,mentor:Jr=!1,homeroom:ls=!1}={})=>{const ms=Jr&&!mr.mentor;return[mr.id,br,kr,Fr,br==="interview"?"דרך המנטור.ית":"",isoTime(Sr),Pr,Lr,Ur,Jr?isoTime(I-DAY):null,Jr?ms?os(mr):rr.mentorUser[mr.mentor.id]:null,ms,ls?isoTime(I-DAY):null,ls?os(mr):null,mr.members[0].uid]},Is={parents:!0,mentor:!0,homeroom:!0};B.push(insert("public.interview_requests",["group_id","kind","expert_name","expert_role","contact","planned_at","place","parent_approval","status","mentor_approved_at","mentor_approved_by","mentor_stand_in","homeroom_approved_at","homeroom_approved_by","created_by"],[...Or.filter(mr=>mr.progress>=3).map((mr,br)=>Fs(mr,"interview",Qr(mr)?["מיכל אברהם","בעלת חנות לאביזרי טלפון","החנות"]:[['ד"ר רות לוי',"אבי כהן","שרון מזרחי","יוסי ברק"][br%4],["חוקרת רשתות חברתיות","מנהל מרכז קהילתי","עובדת סוציאלית","יזם"][br%4],["מרכז קהילתי","ספרייה עירונית","אוניברסיטה","משרד"][br%4]],I+(2+br%5)*DAY,mr.progress>=5?"approved":"requested",mr.progress>=5?Is:{parents:br%2===1,mentor:br%2===1&&!!mr.mentor})),...Or.filter(mr=>!Qr(mr)&&(mr.progress>=5||mr.progress===4&&mr.index%4===2)).map((mr,br)=>Fs(mr,"visit",[["מוזיאון המדע","מוזיאון לאמנות","ארכיון העירייה","גלריה עירונית"][br%4],["תערוכה על רשתות וקשרים בין אנשים","ציורים ותצלומים על חברות","מפות וכרזות ישנות של העיר","תערוכת צילום"][br%4],["מרכז העיר","מרכז העיר","בניין העירייה","מרכז העיר"][br%4]],mr.progress>=5?I-(3+br%3)*DAY:I+3*DAY,mr.progress>=5?"done":"requested",mr.progress>=5?Is:{parents:!0,mentor:!!mr.mentor}))]));const Ps=mr=>mr.progress>=5||mr.progress===4&&mr.index%4===2;B.push(insert("public.work_fields",["group_id","field_key","value","updated_by"],Or.filter(mr=>!Qr(mr)&&(Ps(mr)||mr.progress===4&&mr.index%4===1)).map(mr=>[mr.id,"visual.where",Ps(mr)?"מחוץ לבית הספר":"בבית הספר",mr.members[0].uid])));const $s=[];Or.forEach(mr=>{ss(mr).forEach(([br],kr)=>{var Sr;const Fr=((Sr=STAGE_SPEC[br])==null?void 0:Sr.tasks)||[],Pr=kr+1<=mr.progress?Fr.length:kr+1===mr.progress+1?Math.floor(Fr.length/2):0;Fr.slice(0,Pr).filter(Ur=>{var Lr;return!((Lr=Ur.fields)!=null&&Lr.length)&&!Ur.byStaff&&!Ur.questionEditor&&!Ur.visitForm}).forEach(Ur=>$s.push([mr.id,`${br}.${Ur.key}`,mr.members[0].uid]))})}),B.push(insert("public.task_checks",["group_id","task_key","done_by"],$s));const ds=e==="demo"&&Or.find(mr=>mr.cls==="ט1");if(ds){const mr=ds.members[0].uid,br=Sr=>JSON.stringify(Sr),[kr,Fr]=ds.members,Pr=(Sr,Ur,Lr)=>[[`${Sr}.${kr.uid}`,Ur,kr.uid],[`${Sr}.${Fr.uid}`,Lr,Fr.uid]];B.push(insert("public.work_fields",["group_id","field_key","value","updated_by"],[...Pr("pair.strengths","חוזקות: אני מסודרת ויודעת לתכנן זמנים. חולשות: קשה לי לכתוב טקסטים ארוכים.","חוזקות: אני כותבת טוב ואוהבת לדבר עם אנשים. חולשות: אני מתעכבת לפעמים בהגשות."),["pair.partner","בחרנו לעבוד יחד כי אחת מתכננת ואחת כותבת — אנחנו משלימות זו את זו בדרך העבודה.",kr.uid],["pair.absent","מי שלא מגיעה מעדכנת בבוקר, ומשלימה בבית את מה שסיכמנו.",kr.uid],["pair.bring","תכנון וסדר מצד אחת, כתיבה ושיחה עם אנשים מצד השנייה.",Fr.uid],["pair.challenges","לעמוד בזמנים כשיש מבחנים, ולהחליט מהר כשאנחנו לא מסכימות.",kr.uid],["pair.late","אם משימה לא הושלמה בזמן — מדברות באותו יום ומחלקות מחדש. אם אחת מתקשה — פונות למנטורית.",Fr.uid],...Pr("pair.role","אחראית על לוח הזמנים והמקורות","אחראית על הכתיבה ועל הקשר עם המומחה.ית"),["question.interests","רשתות חברתיות, חברות בגיל ההתבגרות",kr.uid],["question.workshop_q",`איך מכירים חברים חדשים ברשת?
למה קל יותר לכתוב מאשר לדבר?
מה קורה לחברות כשעוברים בית ספר?`,Fr.uid],["question.topic_q",`איך רשתות חברתיות משפיעות על חברויות?
מה ההבדל בין חבר ברשת לחבר בכיתה?
למה בני נוער מרגישים לבד גם כשיש להם הרבה עוקבים?
איך שומרים על קשר עם חברים רחוקים?`,kr.uid],["question.candidates",`איך רשתות חברתיות משנות את הדרך שבה בני נוער יוצרים חברויות?
מה ההבדל בין חברות ברשת לחברות פנים מול פנים?
באיזו מידה רשתות חברתיות עוזרות לשמור על קשר?
למה בני נוער מרגישים לבד גם ברשת?`,kr.uid],["question.bot","הבוט הציע למקד את השאלה הראשונה ולבחור בה, כי היא פתוחה ואפשר למצוא עליה מחקרים.",Fr.uid],["plan.expert","חוקרת רשתות חברתיות באוניברסיטה (הבוט הציע לחפש באתר המחלקה)",kr.uid],["plan.visual","תערוכה במוזיאון המדע על רשתות וקשרים בין אנשים",Fr.uid],["plan.closed","החוקרת ענתה ונקבע ראיון בזום; לתערוכה ניסע עם ההורים בחנוכה",kr.uid]].map(([Sr,Ur,Lr])=>[ds.id,Sr,Ur,Lr]))),B.push(insert("public.work_fields",["group_id","field_key","value","updated_by"],[["plan.message","שלום, אנחנו מכיתה ט בתיכון שחרית. אנחנו עושות פרויקט חקר על רשתות חברתיות וחברויות של בני נוער, ונשמח לראיין אותך על הנושא."],["texts.s1",br({title:"רשת חברתית",publisher:"ויקיפדיה",year:"2024",link:"https://he.wikipedia.org/wiki/רשת_חברתית"})],["texts.s2",br({title:"חברות של בני נוער בעידן הדיגיטלי (דוגמה)",author:'ד"ר נועה שגיא',publisher:"מרכז מחקר באוניברסיטה",year:"2023",link:"https://www.example.ac.il/teens-friendship"})],["texts.s1.reliable","המקור נראה לנו טוב ומעניין ויש בו הרבה מידע על הנושא שלנו"],["texts.s2.reliable","המאמר נכתב על ידי חוקרת מהאוניברסיטה ופורסם באתר של מרכז מחקר, והוא מבוסס על סקר שנעשה בקרב בני נוער."],["texts.s1.summary","רשת חברתית היא מבנה של קשרים בין אנשים שיכולים להיות חברים או בני משפחה או אנשים מהעבודה ובאינטרנט יש הרבה רשתות כאלה שבהן אנשים מתכתבים ומשתפים תמונות וסרטונים ומכירים אנשים חדשים מכל העולם בלי להיפגש. לדעתנו זה מעניין מאוד."],["texts.s2.summary","החוקרת מתארת סקר בקרב בני נוער בישראל. רוב המשתתפים אמרו שהם מכירים חברים חדשים דרך משחקים וקבוצות ברשת. עם זאת, החברויות הקרובות ביותר נוצרות בעיקר בבית הספר ובשכונה. לפי המאמר, הרשתות החברתיות עוזרות לשמור על קשר עם חברים קיימים, יותר משהן יוצרות חברויות חדשות."],["interview.questions",`האם את משתמשת ברשתות חברתיות?
איך רשתות חברתיות משנות את הדרך שבה בני נוער מכירים חברים
מה ההבדל בין חבר ברשת לחבר בבית הספר?
האם חברות ברשת היא חברות אמיתית?`]].map(([Sr,Ur])=>[ds.id,Sr,Ur,mr])))}const qs=fr?isoDate(_r+4*DAY):SCHEDULE.exams[0];if(qs&&qs<=isoDate(I)&&B.push(insert("public.exam_results",["stage_id","user_id","group_id","taken","score","recorded_by"],Or.filter(mr=>mr.progress>=3&&!Qr(mr)).flatMap((mr,br)=>mr.members.map((kr,Fr)=>[Ar[0],kr.uid,mr.id,!0,70+(br*7+Fr*11)%30,os(mr)])))),ts){const mr=ts.members[0].uid;B.push(insert("public.work_fields",["group_id","field_key","value","updated_by"],bizSampleFields(ts).map(([br,kr])=>[ts.id,br,kr,mr])))}if(B.push(insert("public.class_blocks",["semester_id","class_id","weekday","starts_at","ends_at","label"],Object.keys(SAMPLE_BLOCK_DAYS).filter(mr=>!REAL_BLOCKS[mr]).flatMap(mr=>blocksOfClass(mr).map(([br,kr,Fr])=>[lr,xr[mr],br,kr,Fr,"בלוק פרויקט"])))),e==="test"){const mr=[[sid("crit",1),1,"שאלת חקר ותתי-שאלות","group",4,1],[sid("crit",2),2,"כתיבה ממזגת","group",4,2],[sid("crit",3),3,"תרומה אישית ועבודה בזוג","student",4,1]];rr.criteria=mr.map(br=>br[0]),B.push(insert("public.rubric_criteria",["id","semester_id","position","title","applies_to","max_score","weight"],mr.map(([br,kr,Fr,Pr,Sr,Ur])=>[br,lr,kr,Fr,Pr,Sr,Ur]))),rr.bizCriterion=sid("crit",4),B.push(insert("public.rubric_criteria",["id","semester_id","program","position","title","applies_to","max_score","weight"],[[rr.bizCriterion,lr,"business",1,"התוכנית העסקית","group",4,1]]))}const us=mr=>`(דוגמה) ${mr}`,Ts=["סיימנו לסכם את המקור השני ובדקנו שהוא אמין.","בהתחלה היה קשה להתרכז, ואחרי שחילקנו משימות זה הלך.","הצעד הבא: לשלוח הודעה למומחה.ית ולקבוע ראיון.","עבדנו טוב ביחד, וכל אחד.ת לקח.ה חלק אחר.","למדתי שכדאי להתחיל מהחלק הקשה כשיש עוד כוח."],js=mr=>({semester:{starts_on:fr?isoDate(_r):SCHEDULE.starts_on,ends_on:fr?isoDate(dr):SCHEDULE.ends_on,project_blocks:fr?null:SCHEDULE.project_blocks},blocks:blocksOfClass(mr).map(([br])=>({weekday:br})),days_off:fr?[{on_date:isoDate(I-3*DAY)}]:SCHEDULE.days_off.map(([br])=>({on_date:br}))}),Rs=(mr,br,kr)=>{const Fr={};return modelFields(modelById(mr)).filter(Pr=>!Pr.optional).forEach((Pr,Sr)=>{if(kr&&Sr>1)return;if(Pr.kind!=="choice"){Fr[Pr.key]=us(Ts[(br+Sr)%Ts.length]);return}const Ur=fieldOptions(Pr,{today:[us("המשימה מהלוח")],next:[us("המשימה הבאה בלוח")]}).filter(Jr=>Jr.value!=="other"),Lr=Ur[(br+Sr)%Ur.length].value;Fr[Pr.key]=Pr.multi?[Lr]:Lr}),JSON.stringify(Fr)},Ms=[];let cs=0;for(const mr of Or){const br=blockDays(js(mr.cls)).filter(kr=>kr.date<isoDate(I));for(const kr of mr.members)cs++,br.forEach((Fr,Pr)=>{const Sr=Pr+1;if((cs+Sr)%4===0)return;const Ur=REFLECTION_CYCLE[(Sr-1)%REFLECTION_CYCLE.length];Ms.push([kr.uid,lr,Fr.date,Ur,Rs(Ur,cs+Sr,cs*Sr%5===3),isoTime(Date.parse(`${Fr.date}T13:30:00Z`))])})}const xs=(Os=Or.find(mr=>mr.cls==="ט1"))==null?void 0:Os.members[0];if(xs){const mr=js("ט1"),br=new Set(blockDays(mr).map(kr=>kr.date));for(let kr=I-DAY;isoDate(kr)>=mr.semester.starts_on;kr-=DAY)if(!(br.has(isoDate(kr))||new Date(kr).getUTCDay()===6)){Ms.push([xs.uid,lr,isoDate(kr),"what",Rs("what",2,!1),isoTime(kr)]),rr.homeReflection={user:xs.uid,on_date:isoDate(kr)};break}}B.push(insert("public.reflections",["user_id","semester_id","on_date","model","answers","updated_at"],Ms).replace(/;\n$/,`
  on conflict do nothing;
`));const Us={q4:["נוח, הכול במקום אחד.","בהתחלה מבלבל, אחר כך התרגלתי."],q6:["לא תמיד מצאתי איפה ההערות של המנטור.ית."],q7:["עזר לסדר את הסיכום, אבל לפעמים ענה ארוך מדי.","שאלתי אותו בעיקר על ניסוח."],q8:["בשאלת החקר הוא עזר לחשוב; בכתיבה הממזגת השתדלתי לא לתת לו לכתוב במקומי.","עזר לי להבין מקורות קשים, אבל קיצר את הדרך בסיכומים."],q10:["היה קשה למצוא מקורות אמינים.","לא היה לנו מספיק זמן לתאם עם המומחה.ית."],q12:["לחלק משימות כבר בתחילת השבוע.","לדבר יותר כשמשהו לא מסתדר."],q19:["הפגישות הקבועות עם המנטור.ית.","שאפשר לשאול בכל שלב."],q20:["עוד זמן לשאלות בכיתה.","משוב מהיר יותר על ההגשות."],q21:["תודה על הסבלנות ועל העזרה בניסוח השאלה.","תודה שתמיד היית זמין.ה לשאלות."],q22:["למדתי שאני עובד.ת טוב יותר עם תכנון מראש.","שאני יכול.ה לכתוב יותר ממה שחשבתי."],q23:["לעמוד בזמנים.","לכתוב במילים שלי."],q24:["היה פרויקט מעניין."]},zs=[];rr.semesterReflections={submitted:[],drafts:[]};let is=0;for(const mr of Or){if(mr.index%3===0)continue;const br=mr.index%3===2;for(const kr of br?mr.members.slice(0,1):mr.members){is++;const Fr={};srQuestions().forEach((Sr,Ur)=>{var Jr;if(br&&Ur>4||!Sr.required&&is%2)return;const Lr=((Jr=Sr.byProgram)==null?void 0:Jr[PROGRAM_OF[mr.cls]])||Sr.options;Sr.kind==="choice"?Fr[Sr.key]=Lr[(is*3+Ur)%Lr.length].value:Sr.kind==="checkbox"?Fr[Sr.key]=[...new Set([Sr.options[(is+Ur)%Sr.options.length].value,Sr.options[(is+Ur+2)%Sr.options.length].value])]:Fr[Sr.key]=us(Us[Sr.key][is%Us[Sr.key].length])}),!br&&is%5===2&&(Fr.q9="other",Fr.q9_other=us("לבחור נושא שמעניין את שנינו"));const Pr=isoTime(I-is%3*DAY);zs.push([kr.uid,lr,JSON.stringify(Fr),br?null:Pr,Pr]),rr.semesterReflections[br?"drafts":"submitted"].push(kr.uid)}}return B.push(insert("public.semester_reflections",["user_id","semester_id","answers","submitted_at","updated_at"],zs)),rr.groupInfo=Or.map(mr=>{var br;return{id:mr.id,cls:mr.cls,index:mr.index,size:mr.members.length,members:mr.members.map(kr=>kr.uid),mentorId:((br=mr.mentor)==null?void 0:br.id)||null,progress:mr.progress}}),{sql:B.join(`
`),users:tr,ids:rr}}function bizSampleFields(e){const[t,I]=e.members.map(rr=>rr.uid),B=rr=>JSON.stringify(rr),tr=[[`biz.team.skills.${t}`,`חשבון ומספרים
סדר וארגון
חיפוש מידע באינטרנט`],[`biz.team.skills.${I}`,`לדבר עם אנשים ולשכנע
עיצוב וציור
הצגה מול קהל`],[`biz.team.role.${t}`,`מנהל.ת כספים
מנהל.ת רכש`],[`biz.team.role.${I}`,`מנהל.ת מחקר
מנהל.ת שיווק`],["biz.team.decide","כל אחד.ת מסביר.ה את דעתו.ה, ואז מחליטים יחד"],["biz.team.absent","שולחים הודעה בבוקר, ומי שבבית הספר ממשיך.ה לפי הרשימה באתר."],["biz.team.split","שווה בשווה"],["biz.product.category","אביזרים לטלפון ולמחשב"],["biz.product.ideas",B([{name:"מעמד מתקפל לטלפון",why:"נוח לראות סרטונים וללמוד בלי להחזיק את הטלפון",link:"https://example.com/phone-stand",image:""},{name:"מחזיק מפתחות עם שם",why:"מתנה אישית וזולה",link:"https://example.com/name-keychain",image:""},{name:"כרית צוואר לנסיעות",why:"נוחה בטיול השנתי",link:"https://example.com/neck-pillow",image:""}])],["biz.product.test",B({"מעמד מתקפל לטלפון":[!0,!0,!0,!0,!0],"מחזיק מפתחות עם שם":[!0,!0,!0,!1,!0],"כרית צוואר לנסיעות":[!1,!0,!0,!1,!0]})],["biz.product.chosen","מעמד מתקפל לטלפון"],["biz.product.why","הוא קיבל 5 מתוך 5 במבחן המוצר, וכולם בבית הספר משתמשים בטלפון."],["biz.customers.segments",`נערים.ות בגילנו
הורים`],["biz.customers.persona","יואב, בן 14. רואה סרטונים בטלפון כל ערב ולומד ממנו למבחנים. קונה דברים קטנים באינטרנט, או בחנות הסלולר בקניון."],["biz.customers.survey",B([["ט1","כן","15","אינטרנט"],["ט3","כן","20","קניון"],["ז2","כן","10",""],["ט1","אולי","25","אינטרנט"],["אמא של חבר","כן","15","חנות סלולר"],["ח1","לא","",""],["ט3","אולי","20","אינטרנט"],["מורה","כן","12",""],["ח2","לא","5",""],["ט1","כן","18","קניון"],["ז1","אולי","10",""],["ט3","לא","",""]].map(([rr,ir,lr,_r])=>({who:rr,buy:ir,price:lr,where:_r})))],["biz.customers.conclusion","9 מתוך 12 מעוניינים, ובממוצע מוכנים לשלם בערך 16 ₪."],["biz.supplier.rate","3.70"],["biz.supplier.list",B([{name:"חנות StandPro (דוגמה)",link:"https://example.com/standpro",price:"1.2",currency:"$",moq:"1",shipping:"0",days:"14",rating:"4.7"},{name:"חנות FoldIt (דוגמה)",link:"https://example.com/foldit",price:"5.9",currency:"₪",moq:"1",shipping:"25",days:"10",rating:"4.4"},{name:"מפעל בסין (דוגמה)",link:"https://example.com/factory",price:"0.6",currency:"$",moq:"100",shipping:"80",days:"25",rating:"4.9"}])],["biz.supplier.tax","18"],["biz.supplier.qty","40"],["biz.supplier.chosen","חנות StandPro (דוגמה)"],["biz.supplier.why","כמעט הכי זול, דירוג גבוה, ואפשר להזמין 40 בלי מינימום. המפעל זול יותר, אבל רק מ-100 יחידות."],["biz.market.competitors",B([{name:"חנות סלולר בקניון",price:"35",edge:"אפשר לקנות היום",link:""},{name:"אתר ישראלי לאביזרים (דוגמה)",price:"29",edge:"משלוח תוך יומיים",link:"https://example.com/il-shop"},{name:'חנות "הכול בעשר"',price:"15",edge:"זול, אבל מפלסטיק דק",link:""}])],["biz.market.advantage",`מחיר נמוך יותר
קרובים ללקוחות: אנחנו בבית הספר כל יום`],["biz.market.advantage_text","אצלנו הוא זול מהחנויות, חזק יותר מהזול ביותר, ואפשר לקנות בהפסקה."],["biz.interview.questions",`איך את.ה קובע.ת מחיר?
מה עושים עם סחורה שלא נמכרה?
איך מצאת את הלקוחות הראשונים?
מה הטעות הכי גדולה שעשית, ומה למדת ממנה?`],["biz.interview.a2","בודקת כמה זה עולה לה, מוסיפה בערך פי שניים, ואז משווה למחירים בסביבה."],["biz.interview.a4","עושה מבצע, או מוכרת בחבילה עם מוצר אחר."],["biz.interview.a5","חברים ומשפחה, ואחר כך הם המליצו לאחרים."],["biz.interview.a8","הזמינה יותר מדי ממוצר אחד, ונשאר לה מלאי חצי שנה."],["biz.interview.lesson","נזמין רק 40 ולא 100, כדי לא להיתקע עם מלאי."],["biz.profit.units","40"],["biz.profit.packaging","0.5"],["biz.profit.fixed",B([{name:"הדפסת 20 פלאיירים",cost:"20"}])],["biz.profit.price","15"],["biz.profit.explain","כל מעמד עולה לנו בערך 5.74 ₪ ונמכר ב-15 ₪, כלומר 9.26 ₪ רווח ליחידה. צריך למכור 17 מעמדים כדי להחזיר את 250 ה-₪ שנשקיע, וגם אם נמכור רק חצי נרוויח קצת."],["biz.profit.risks",B([{risk:"המשלוח מתעכב (14 ימים ויותר)",plan:"מזמינים בשבוע הראשון, ומספרים ללקוחות מתי זה יגיע"},{risk:"חלק מהמעמדים מגיעים שבורים",plan:"בודקים כל מעמד לפני שמוכרים, ומבקשים החזר מהספק"},{risk:"לא מוכרים הכול",plan:"מבצע: 2 ב-25 ₪ בשבוע האחרון"}])],["biz.brand.name","סטנדאפ"],["biz.brand.slogan","הטלפון עומד, הידיים חופשיות"],["biz.brand.need","לראות סרטונים וללמוד בלי להחזיק את הטלפון"],["biz.brand.gives","מעמד מתקפל שנכנס לכיס"],["biz.brand.place",`דוכן בבית הספר בהפסקה
הזמנה בהודעה, מסירה בבית הספר`],["biz.brand.promo",`הודעה בקבוצות וואטסאפ
הדגמה של המוצר בהפסקה
מבצע השקה (למשל מחיר מיוחד ביום הראשון)`],["biz.brand.headline","נמאס להחזיק את הטלפון?"],["biz.brand.how","בהפסקה הגדולה, ליד הספרייה, או בהודעה לנו"],["biz.plan.s",`אנחנו בבית הספר כל יום ומכירים את הלקוחות
המחיר שלנו נמוך מרוב החנויות`],["biz.plan.w",`אין לנו ניסיון במכירה
המשלוח לוקח שבועיים`],["biz.plan.o",`לפני מבחנים לומדים הרבה מהטלפון
אפשר למכור גם להורים`],["biz.plan.t",`אותו מוצר נמכר באינטרנט
חנות "הכול בעשר" מוכרת דומה ב-15 ₪`],["biz.plan.decision","כן, כדאי"],["biz.plan.because","לפי הסקר 9 מתוך 12 מעוניינים, ובממוצע מוכנים לשלם 16 ₪, יותר מהמחיר שלנו. כל מעמד עולה לנו 5.74 ₪, אז גם אם נמכור רק חצי מהמלאי עדיין נרוויח, ונקודת האיזון היא 17 מעמדים מתוך 40."]];for(const[rr]of BIZ_STAGES.slice(0,8)){const ir=STAGE_SPEC[rr];(ir.quiz||[]).forEach((lr,_r)=>tr.push([`quiz.${rr}.${_r}`,String(lr.answer)])),(ir.selfCheck||[]).forEach((lr,_r)=>{lr.auto||tr.push([`check.${rr}.${_r}`,"true"])})}return tr}async function callRpc(e,t,I={}){var _r;if(!/^[a-z_]+$/.test(t))throw new Error(`bad rpc name: ${t}`);const B=Object.keys(I).filter(dr=>I[dr]!==void 0);for(const dr of B)if(!/^p_[a-z_]+$/.test(dr))throw new Error(`bad rpc arg: ${dr}`);const tr=`select public.${t}(${B.map((dr,fr)=>`${dr} => $${fr+1}`).join(", ")}) as result`,rr=B.map(dr=>I[dr]!==null&&typeof I[dr]=="object"?JSON.stringify(I[dr]):I[dr]),lr=(_r=(await e.query(tr,rr)).rows[0])==null?void 0:_r.result;return lr===""||lr===void 0?null:lr}const MIGRATIONS=Object.entries(Object.assign({"/supabase/migrations/20261101000000_init.sql":__vite_glob_0_0,"/supabase/migrations/20261101000100_actions.sql":__vite_glob_0_1,"/supabase/migrations/20261102000000_signup.sql":__vite_glob_0_2,"/supabase/migrations/20261103000000_mentor.sql":__vite_glob_0_3,"/supabase/migrations/20261104000000_homeroom.sql":__vite_glob_0_4,"/supabase/migrations/20261105000000_grades.sql":__vite_glob_0_5,"/supabase/migrations/20261107000000_workspace.sql":__vite_glob_0_6,"/supabase/migrations/20261108000000_materials.sql":__vite_glob_0_7,"/supabase/migrations/20261111000000_programs.sql":__vite_glob_0_8,"/supabase/migrations/20261209000000_calendar_reflections.sql":__vite_glob_0_9,"/supabase/migrations/20261209000100_exit_approvals.sql":__vite_glob_0_10,"/supabase/migrations/20261209000200_semester_reflection.sql":__vite_glob_0_11,"/supabase/migrations/20261209000300_rubric_program.sql":__vite_glob_0_12,"/supabase/migrations/20261209100000_materials_lesson.sql":__vite_glob_0_13,"/supabase/migrations/20261209200000_review_exits.sql":__vite_glob_0_14,"/supabase/migrations/20261210000000_hub.sql":__vite_glob_0_15,"/supabase/migrations/20261210000100_weekly_reflection.sql":__vite_glob_0_16,"/supabase/migrations/20261210000200_semester_coordinator_only.sql":__vite_glob_0_17,"/supabase/migrations/20261210000300_article_checks.sql":__vite_glob_0_18,"/supabase/migrations/20261210000400_exit_mentor_homeroom.sql":__vite_glob_0_19,"/supabase/migrations/20261210000500_view_as.sql":__vite_glob_0_20})).sort(([e],[t])=>e.localeCompare(t)).map(([,e])=>e),hash=e=>{let t=5381;for(let I=0;I<e.length;I++)t=(t<<5)+t+e.charCodeAt(I)|0;return(t>>>0).toString(36)},VERSION=hash(MIGRATIONS.join(`
`)+buildSeed.toString()+JSON.stringify([...OPEN_MATERIALS,EXAM_PLACEHOLDER])),store={get:e=>{try{return localStorage.getItem(e)}catch{return null}},set:(e,t)=>{try{localStorage.setItem(e,t)}catch{}},del:e=>{try{localStorage.removeItem(e)}catch{}}},VARIANT_KEY="grade9-demo-variant",VARIANT=(()=>{const e=new URLSearchParams(window.location.search).get("seed");return(e==="test"||e==="demo")&&store.set(VARIANT_KEY,e),store.get(VARIANT_KEY)==="test"?"test":"demo"})(),DB_NAME=`grade9-${VARIANT}-${VERSION}`,USER_KEY=`grade9-${VARIANT}-user`,USERS_KEY=`grade9-${VARIANT}-users`;async function openDb(){let e;try{e=new Ue(`idb://${DB_NAME}`),await e.waitReady}catch{e=new Ue,await e.waitReady}if(!(await e.query("select to_regclass('public.groups') is not null as ok")).rows[0].ok){await e.exec(BOOTSTRAP_SQL);for(const B of MIGRATIONS)await e.exec(B);const I=buildSeed({variant:VARIANT});await e.exec(I.sql),store.set(USERS_KEY,JSON.stringify(I.users))}return cleanupOldDbs(),e}function cleanupOldDbs(){indexedDB!=null&&indexedDB.databases&&indexedDB.databases().then(e=>e.forEach(({name:t})=>{t!=null&&t.startsWith(`/pglite/grade9-${VARIANT}-`)&&t!==`/pglite/${DB_NAME}`&&indexedDB.deleteDatabase(t)})).catch(()=>{})}async function createDemoApi(){const e=await openDb();store.get(USERS_KEY)||store.set(USERS_KEY,JSON.stringify(buildSeed({variant:VARIANT}).users));let t=Promise.resolve();const I=B=>{const tr=t.then(B,B);return t=tr.catch(()=>{}),tr};return{mode:"demo",variant:VARIANT,demoUsers:()=>JSON.parse(store.get(USERS_KEY)||"[]"),getUserId:async()=>store.get(USER_KEY),signIn:async B=>{store.set(USER_KEY,B)},signOut:async()=>{store.del(USER_KEY)},async rpc(B,tr={}){const rr=store.get(USER_KEY);return I(async()=>{await e.exec(actAsSql(rr));try{return await callRpc(e,B,tr)}finally{await e.exec(RESET_ROLE_SQL)}})},async reset(){store.del(USER_KEY),store.del(USERS_KEY),await e.close().catch(()=>{}),await new Promise(B=>{const tr=indexedDB.deleteDatabase(`/pglite/${DB_NAME}`);tr.onsuccess=tr.onerror=tr.onblocked=B})}}}const demoApi=Object.freeze(Object.defineProperty({__proto__:null,VARIANT,createDemoApi},Symbol.toStringTag,{value:"Module"}));export{C,R$2 as R,T,U$1 as U,u$1 as a,cr as c,demoApi as d,h$1 as h,pr as p,ur as u,x$2 as x};
