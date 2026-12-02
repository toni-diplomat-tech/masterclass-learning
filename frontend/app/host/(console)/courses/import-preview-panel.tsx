import { Notice } from "@/components/notice";
import type { ImportPreview } from "@/lib/import-preview";
import styles from "./import-course.module.scss";

/**
 * What the chosen file will do, from `importPreview()`: adds or updates which Course, its figures now and in
 * the file (changed ones bold), and the warnings, which never block. Or a note that there is no preview.
 */
export function ImportPreviewPanel({ preview }: { preview: ImportPreview }) {
  if (preview.kind === "none") {
    return (
      <Notice tone="info" role="status">
        No preview: the browser can&rsquo;t read this file. Import it, and the server checks it.
      </Notice>
    );
  }
  const update = preview.kind === "update";
  return (
    <section aria-label="What this file does" className={styles.preview}>
      <div className={styles.target}>
        <p className={styles.what}>{update ? "Updates the Course" : "Adds a new Course"}</p>
        <p className={styles.title}>{preview.title}</p>
        <code className={styles.slug}>{preview.slug}</code>
      </div>
      <table className={styles.figures}>
        <thead>
          <tr>
            <th scope="col">
              <span className={styles.srOnly}>Figure</span>
            </th>
            {update && <th scope="col">Now</th>}
            <th scope="col">In the file</th>
          </tr>
        </thead>
        <tbody>
          {preview.figures.map((figure) => (
            <tr key={figure.label}>
              <th scope="row">{figure.label}</th>
              {update && <td>{figure.now}</td>}
              <td data-changed={figure.changed || undefined}>{figure.inFile}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {update && <p className={styles.note}>Anything missing from the file is retired, not deleted: past Answers keep their Questions.</p>}
      {preview.openIn !== null && (
        <Notice tone="warning">
          <strong>{preview.openIn}</strong> is Open with this Course. Its Workshops and the Questions of its next Sessions change
          too.
        </Notice>
      )}
      {preview.notFor !== null && (
        <Notice tone="warning">
          This file is not for <strong>{preview.notFor}</strong>, which stays as it is.
        </Notice>
      )}
      {preview.twin !== null && (
        <Notice tone="warning">
          There is already a <strong>{preview.twin.title}</strong>, with the slug <code>{preview.twin.slug}</code>. This file adds a
          second one, and a Course can&rsquo;t be deleted.
        </Notice>
      )}
    </section>
  );
}
