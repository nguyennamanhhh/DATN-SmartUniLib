"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { useToast } from "@/components/v2/toast-provider";

type Props = {
  documentId: string;
};

export function DocumentReviewActions({ documentId }: Props) {
  const router = useRouter();
  const { showToast } = useToast();

  const [rejectionReason, setRejectionReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<"APPROVE" | "REJECT" | null>(
    null,
  );

  async function review(action: "APPROVE" | "REJECT") {
    setError("");
    if (action === "REJECT" && !rejectionReason.trim()) {
      setError("Vui lòng nhập lý do từ chối trước khi từ chối tài liệu.");
      return;
    }

    try {
      setLoading(true);
      setActiveAction(action);

      const response = await fetch(
        `/api/admin/documents/${encodeURIComponent(documentId)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            rejectionReason:
              action === "REJECT" ? rejectionReason.trim() : null,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể xử lý tài liệu");
      }

      showToast(
        action === "APPROVE"
          ? "Đã phê duyệt tài liệu thành công."
          : "Đã từ chối tài liệu.",
      );
      router.push("/admin/documents");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  return (
    <section className="panel p-6">
      <h2 className="text-lg font-bold">Kiểm duyệt tài liệu</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Phê duyệt để xuất bản tài liệu ra thư viện số, hoặc nhập lý do nếu cần
        từ chối.
      </p>

      <div className="mt-5">
        <label
          htmlFor="doc-detail-reject"
          className="mb-2 block text-sm font-semibold"
        >
          Lý do từ chối (chỉ bắt buộc khi từ chối)
        </label>
        <textarea
          id="doc-detail-reject"
          value={rejectionReason}
          onChange={(e) => {
            setRejectionReason(e.target.value);
            setError("");
          }}
          placeholder="Nhập lý do từ chối tài liệu..."
          disabled={loading}
          rows={4}
          maxLength={2000}
          className="ad-textarea"
        />
      </div>

      {error && (
        <p className="mt-3 text-sm font-semibold text-[var(--ad-red)]" role="alert">
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={() => review("APPROVE")}
          className="ad-btn primary flex-1 sm:flex-none"
        >
          {loading && activeAction === "APPROVE" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {loading && activeAction === "APPROVE"
            ? "Đang duyệt..."
            : "Phê duyệt tài liệu"}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => review("REJECT")}
          className="ad-btn danger flex-1 sm:flex-none"
        >
          {loading && activeAction === "REJECT" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          {loading && activeAction === "REJECT"
            ? "Đang từ chối..."
            : "Từ chối tài liệu"}
        </button>
      </div>
    </section>
  );
}
