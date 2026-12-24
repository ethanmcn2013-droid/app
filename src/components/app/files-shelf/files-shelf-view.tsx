import type { ProjectFilesRead } from "@/lib/projects/project-files";
import type { WeddingRef } from "@/lib/projects/wedding-address";
import { FilesShelf } from "./files-shelf";
import type { ShelfSource } from "./shelf-model";

/**
 * Files, Sources + shelf: the internal redesign of Files, shown only to
 * operators (`filesSourcesShelfEnabled`). It reads the same `ProjectFilesRead`
 * as `FilesView` for the same active Project and has no upload, attach,
 * delete or Drive-connect actions; files are still added from a task.
 *
 * Server component; `FilesShelf` is the only client part.
 */
export function FilesShelfView({
  project,
  read,
  sample,
  initialSource,
}: {
  project: WeddingRef & { name: string };
  read: ProjectFilesRead;
  /** Review and demo: sample files with nothing to download. */
  sample: boolean;
  /** `?source=`, already parsed: a folder to open on arrival. */
  initialSource: ShelfSource | null;
}) {
  return (
    <FilesShelf
      project={project}
      files={read.files}
      nowSeconds={read.readAt}
      sample={sample}
      truncated={read.truncated}
      includesArchived={read.includesArchived}
      initialSource={initialSource}
    />
  );
}
