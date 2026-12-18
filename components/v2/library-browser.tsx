"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  Download,
  LayoutGrid,
  List,
  Search,
  Upload,
} from "lucide-react";

import { DynamicBookCover } from "@/components/v2/book-cover";
import {
  formatFileSize,
  formatVietnamShortDate,
  getDocumentCategory,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type LibraryDocumentItem = {
  id: string;
  title: string;
  description: string | null;
  subjectCode: string;
  subjectName: string;
  fileSize: number | null;
  createdAt: string;
  uploaderName: string;
};

type LibraryBrowserProps = {
  documents: LibraryDocumentItem[];
  initialQuery?: string;
  initialSubject?: string;
};

const PAGE_SIZE = 8;
const CATEGORIES = ["Giáo trình", "Đề cương", "Bài tập", "Chuyên đề", "Tài liệu"];

export function LibraryBrowser({
  documents,
  initialQuery = "",
  initialSubject = "all",
}: LibraryBrowserProps) {
  const [query, setQuery] = useState(initialQuery);
  const [subject, setSubject] = useState(initialSubject || "all");
  const [category, setCategory] = useState("");
  const [order, setOrder] = useState<"new" | "old" | "az">("new");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of documents) {
      if (!map.has(d.subjectCode)) {
        map.set(d.subjectCode, d.subjectName);
      }
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], "vi"),
    );
  }, [documents]);

  const filtered = useMemo(() => {
    const terms = normalizeVietnamese(query).split(/\s+/).filter(Boolean);
    const list = documents.filter((d) => {
      if (subject !== "all" && d.subjectCode !== subject) return false;
      if (category && getDocumentCategory(d.title) !== category) return false;
      if (terms.length > 0) {
        const hay = normalizeVietnamese(
          `${d.title} ${d.subjectCode} ${d.subjectName} ${d.description || ""}`,
        );
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (order === "az") return a.title.localeCompare(b.title, "vi");
      if (order === "old") return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [documents, query, subject, category, order]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleDocs = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const hasFilters =
    query.trim().length > 0 || subject !== "all" || category !== "";

  function resetFilters() {
    setQuery("");
    setSubject("all");
    setCategory("");
    setOrder("new");
    setPage(1);
  }

  return (
    <div>
      {/* Library Hero with 3D Stacked Books CSS Art */}
      <section className="libhero">
        <div className="libart" aria-hidden="true">
          <i />
          <i />
          <i />
          <b>✦</b>
          <em>✦</em>
        </div>

        <h1>Khám phá kho tài liệu</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            document
              .getElementById("library-results")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          <Search className="h-[18px] w-[18px] shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Tên tài liệu, môn học hoặc mã môn…"
            aria-label="Tìm tài liệu"
            maxLength={100}
          />
          <button type="submit" className="btn">
            Tìm kiếm
          </button>
        </form>

        <Link href="/documents/upload" className="contribute">
          <Upload className="h-[17px] w-[17px]" />
          <span>Đóng góp tài liệu</span>
        </Link>
      </section>

      {/* Toolbar & Filters */}
      <section id="library-results" className="scroll-mt-24">
        <div className="libtools">
          <div className="libtabs">
            <button type="button" aria-pressed="true">
              Tất cả <span>{documents.length}</span>
            </button>
          </div>

          <div className="libfilters">
            <label className="libsel">
              <select
                aria-label="Lọc theo môn học"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Tất cả môn học</option>
                {subjects.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>

            <label className="libsel">
              <select
                aria-label="Loại tài liệu"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Loại tài liệu</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>

            <label className="libsel">
              <select
                aria-label="Sắp xếp"
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as "new" | "old" | "az");
                  setPage(1);
                }}
              >
                <option value="new">Mới nhất</option>
                <option value="old">Cũ nhất</option>
                <option value="az">Tên A–Z</option>
              </select>
              <ChevronDown />
            </label>

            <div className="switcher" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                aria-label="Dạng lưới"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                aria-label="Dạng danh sách"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
              >
                <List className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </div>

        {hasFilters && (
          <div className="summary" role="status">
            Tìm thấy <strong>{filtered.length}</strong> tài liệu
            {query.trim() ? ` cho “${query.trim()}”` : ""}{" "}
            <button type="button" className="text-btn ml-3" onClick={resetFilters}>
              Xóa bộ lọc
            </button>
          </div>
        )}

        {visibleDocs.length === 0 ? (
          <div className="panel empty-state">
            <div className="icon-tile">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2>Không tìm thấy tài liệu phù hợp</h2>
            <p className="text-sm">
              Hãy thử từ khóa khác hoặc đặt lại bộ lọc môn học.
            </p>
            <button type="button" className="btn" onClick={resetFilters}>
              Xem toàn bộ tài liệu
            </button>
          </div>
        ) : (
          <div className={`libitems ${viewMode}`}>
            {visibleDocs.map((doc) => (
              <article key={doc.id} className="entry">
                <Link
                  href={`/documents/${doc.id}`}
                  aria-label={`Xem ${doc.title}`}
                  className="jacket-link"
                >
                  <DynamicBookCover
                    title={doc.title}
                    subjectCode={doc.subjectCode}
                    subjectName={doc.subjectName}
                    variant="library"
                  />
                </Link>

                <div className="descr">
                  <small>
                    {doc.subjectName} · {doc.subjectCode}
                  </small>
                  <Link href={`/documents/${doc.id}`}>{doc.title}</Link>
                </div>

                <div className="attr">
                  <span>PDF</span> · {formatFileSize(doc.fileSize)}
                  <time>{formatVietnamShortDate(doc.createdAt)}</time>
                </div>

                <a
                  href={`/api/documents/${encodeURIComponent(doc.id)}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="getfile"
                  aria-label={`Tải tài liệu ${doc.title}`}
                  title="Tải xuống PDF"
                >
                  <Download className="h-[18px] w-[18px]" />
                </a>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="pages" aria-label="Phân trang">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                aria-label={`Trang ${p}`}
                aria-pressed={p === safePage}
                onClick={() => {
                  setPage(p);
                  document
                    .getElementById("library-results")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {p}
              </button>
            ))}
          </nav>
        )}
      </section>
    </div>
  );
}
