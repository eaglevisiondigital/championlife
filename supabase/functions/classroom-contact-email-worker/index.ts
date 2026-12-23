import { createClassroomContactEmailWorker, classroomContactEmailConfig } from './worker.mjs';

Deno.serve(createClassroomContactEmailWorker(classroomContactEmailConfig(
  (name: string) => Deno.env.get(name),
)));
