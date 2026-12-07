-- Pin the search path on the remaining helper functions (Security Advisor: "Function Search Path Mutable").
alter function public.next_6am_eat(timestamptz) set search_path = '';
alter function public.bar_day_start(timestamptz) set search_path = '';
alter function private.touch_open_updated_at() set search_path = '';
