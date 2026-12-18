import {
  getDocumentCategory,
  getDocumentShortCoverTitle,
  getSubjectColorIndex,
} from "@/lib/ui-helpers";

type BookCoverVariant = "shelf" | "library" | "reader" | "upload" | "mini" | "mini-large";

type DynamicBookCoverProps = {
  title: string;
  subjectCode: string;
  subjectName?: string;
  variant?: BookCoverVariant;
};

export function DynamicBookCover({
  title,
  subjectCode,
  subjectName,
  variant = "library",
}: DynamicBookCoverProps) {
  const colorIndex = getSubjectColorIndex(subjectCode || subjectName || title);
  const category = getDocumentCategory(title || "Tài liệu");
  const shortTitle = getDocumentShortCoverTitle(title || "Tên tài liệu của bạn");
  const code = (subjectCode || "PDF").trim().toUpperCase();

  if (variant === "shelf") {
    return (
      <span className={`coverzone paper${colorIndex}`} aria-hidden="true">
        <span className="book">
          <small>{category.toUpperCase()}</small>
          <b>{shortTitle || subjectName || "TÀI LIỆU"}</b>
          <i />
        </span>
      </span>
    );
  }

  if (variant === "mini") {
    return (
      <span className={`my-cover j${colorIndex}`} aria-hidden="true">
        <span className="my-binding">
          <i />
          <small>PDF</small>
          <b />
          <b />
          <em>{code}</em>
        </span>
      </span>
    );
  }

  if (variant === "mini-large") {
    return (
      <span className={`my-cover large j${colorIndex}`} aria-hidden="true">
        <span className="my-binding">
          <i />
          <small>{category}</small>
          <b>{shortTitle || title}</b>
          <em>{code}</em>
        </span>
      </span>
    );
  }

  if (variant === "upload") {
    return (
      <div className={`up-cover j${colorIndex}`} aria-hidden="true">
        <span className="binding">
          <small>{category}</small>
          <b>{shortTitle || "Tên tài liệu của bạn"}</b>
          <i />
          <em>{code || "MÃ MÔN"}</em>
        </span>
      </div>
    );
  }

  if (variant === "reader") {
    return (
      <div className="miniBook" aria-hidden="true">
        <div className={`jacket j${colorIndex}`}>
          <span className="binding">
            <small>{category}</small>
            <b>{shortTitle || title}</b>
            <i />
            <em>{code}</em>
          </span>
        </div>
      </div>
    );
  }

  return (
    <span className={`jacket j${colorIndex}`} aria-hidden="true">
      <span className="binding">
        <small>{category}</small>
        <b>{shortTitle || title}</b>
        <i />
        <em>{code}</em>
      </span>
    </span>
  );
}
