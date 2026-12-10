alter table private.classroom_resource_files drop constraint classroom_resource_files_category_check;
alter table private.classroom_resource_files add constraint classroom_resource_files_category_check
  check (category in ('lesson','craft','object_lesson','puppet_skit'));
