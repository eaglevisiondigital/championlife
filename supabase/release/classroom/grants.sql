-- Managed projects can grant service_role EXECUTE automatically in public.
-- Close those defaults on the later RPCs that revoke only PUBLIC and anon.
revoke execute on function
  public.classroom_attendance_summary(uuid,uuid,uuid),
  private.classroom_attendance_summary(uuid,uuid,uuid),
  public.classroom_teacher_resources(text,jsonb),
  private.classroom_teacher_resources(text,jsonb),
  private.classroom_teacher_access(uuid,uuid,uuid),
  public.classroom_walkthrough(text,jsonb),
  private.classroom_walkthrough(text,jsonb),
  public.classroom_edit_unprinted_arrival(uuid,uuid,uuid,uuid,text,uuid[]),
  private.classroom_edit_unprinted_arrival(uuid,uuid,uuid,uuid,text,uuid[]),
  public.classroom_review_queued_labels(uuid,uuid,uuid,uuid,jsonb),
  private.classroom_review_queued_labels(uuid,uuid,uuid,uuid,jsonb),
  private.classroom_enforce_label_review(),
  public.classroom_read_queued_review(uuid,uuid,uuid,uuid),
  private.classroom_read_queued_review(uuid,uuid,uuid,uuid)
from service_role;
