"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { useToast } from "@/components/v2/toast-provider";

type Props = {
  complaintId: string;
};

export function ComplaintReviewActions({ complaintId }: Props) {
  const router = useRouter();
  const { showToast } = useToast();

  const [resolutionNote, setResolutionNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<"UPHOLD" | "REJECT" | null>(
    null,
  );

  async function handleReview(action: "UPHOLD" | "REJECT") {
    setError("");
    if (!resolutionNote.trim()) {
      setError("Vui lòng nhập ghi chú kết quả xử lý khiếu nại.");
      return;
    }

    try {
      setLoading(true);
      setActiveAction(action);

      const response = await fetch(
        `/api/admin/complaints/${encodeURIComponent(complaintId)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            resolutionNote: resolutionNote.trim(),
          }),
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể xử lý khiếu nại");
      }

      showToast(
        action === "UPHOLD"
          ? "Đã chấp nhận khiếu nại và gỡ bỏ tài liệu."
          : "Đã bác bỏ khiếu nại và khôi phục tài liệu.",
      );
      router.push("/admin/complaints");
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
      <h2 className="text-lg font-bold">Xử lý khiếu nại</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Nhập ghi chú kết quả xác minh trước khi chấp nhận (gỡ tài liệu) hoặc bác
        bỏ (khôi phục tài liệu).
      </p>

      <div className="mt-5">
        <label
          htmlFor="complaint-detail-note"
          className="mb-2 block text-sm font-semibold"
        >
          Ghi chú xử lý <span className="text-[var(--ad-red)]">*</span>
        </label>
        <textarea
          id="complaint-detail-note"
          value={resolutionNote}
          onChange={(e) => {
            setResolutionNote(e.target.value);
            setError("");
          }}
          placeholder="Nhập căn cứ xác minh và kết luận xử lý..."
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
          onClick={() => handleReview("UPHOLD")}
          className="ad-btn danger flex-1 sm:flex-none"
        >
          {loading && activeAction === "UPHOLD" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {loading && activeAction === "UPHOLD"
            ? "Đang xử lý..."
            : "Chấp nhận khiếu nại & gỡ tài liệu"}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => handleReview("REJECT")}
          className="ad-btn primary flex-1 sm:flex-none"
        >
          {loading && activeAction === "REJECT" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          {loading && activeAction === "REJECT"
            ? "Đang xử lý..."
            : "Bác khiếu nại & khôi phục"}
        </button>
      </div>
    </section>
  );
}
