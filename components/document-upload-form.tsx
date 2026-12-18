"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Eye,
  FileText,
  Info,
  List,
  Loader2,
  Plus,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

import { supabase } from "@/lib/supabase-client";
import { DynamicBookCover } from "@/components/v2/book-cover";
import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import { StatusBadge } from "@/components/status-badge";
import { formatCopyrightType, formatFileSize } from "@/lib/ui-helpers";

type UploadedFile = {
  storagePath: string;
  name: string;
  size: number;
  previewUrl: string;
};

export type RecentUploadSummary = {
  id: string;
  title: string;
  subjectName: string;
  status: string;
};

export type UploadPrefill = {
  title: string;
  subjectCode: string;
  subjectName: string;
  description: string;
  copyrightType: string;
  sourceUrl: string;
  permissionProofUrl: string;
};

type DocumentUploadFormProps = {
  counts?: {
    approved: number;
    pending: number;
    rejected: number;
  };
  recentUploads?: RecentUploadSummary[];
  prefill?: UploadPrefill | null;
};

const MAX_FILE_SIZE = 8 * 1024 * 1024;

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function DocumentUploadForm({
  counts = { approved: 0, pending: 0, rejected: 0 },
  recentUploads = [],
  prefill = null,
}: DocumentUploadFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [title, setTitle] = useState(prefill?.title || "");
  const [subjectCode, setSubjectCode] = useState(prefill?.subjectCode || "");
  const [subjectName, setSubjectName] = useState(prefill?.subjectName || "");
  const [description, setDescription] = useState(prefill?.description || "");
  const [copyrightType, setCopyrightType] = useState(
    prefill?.copyrightType || "SELF_CREATED",
  );
  const [sourceUrl, setSourceUrl] = useState(prefill?.sourceUrl || "");
  const [permissionProofUrl, setPermissionProofUrl] = useState(
    prefill?.permissionProofUrl || "",
  );
  const [copyrightDeclared, setCopyrightDeclared] = useState(false);
  const [submittedTitle, setSubmittedTitle] = useState("");

  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  async function validateAndUploadFile(file: File) {
    if (uploading || submitting) return;
    setError("");

    if (
      !file.name.toLowerCase().endsWith(".pdf") ||
      (file.type && file.type !== "application/pdf")
    ) {
      setError("Vui lòng chọn đúng định dạng tệp PDF (.pdf).");
      return;
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      setError("Tệp PDF phải có dung lượng từ 1 byte đến tối đa 8 MB.");
      return;
    }

    try {
      const headerBytes = new Uint8Array(
        await file.slice(0, 5).arrayBuffer(),
      );
      const isPdfHeader =
        headerBytes.length === 5 &&
        headerBytes[0] === 0x25 &&
        headerBytes[1] === 0x50 &&
        headerBytes[2] === 0x44 &&
        headerBytes[3] === 0x46 &&
        headerBytes[4] === 0x2d;

      if (!isPdfHeader) {
        setError("Nội dung tệp không có chữ ký PDF hợp lệ (%PDF-).");
        return;
      }
    } catch {
      setError("Không thể đọc nội dung tệp PDF. Vui lòng thử lại.");
      return;
    }

    try {
      setUploading(true);

      const response = await fetch("/api/storage/documents/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          fileSize: file.size,
          fileType: "application/pdf",
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể tạo đường dẫn tải lên");
      }

      const { path, token } = data as { path?: string; token?: string };
      if (!path || !token) {
        throw new Error("Thông tin phiên tải lên không hợp lệ");
      }

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .uploadToSignedUrl(path, token, file, {
          contentType: "application/pdf",
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      const nextPreviewUrl = URL.createObjectURL(file);
      previewUrlRef.current = nextPreviewUrl;

      setUploadedFile({
        storagePath: path,
        name: file.name,
        size: file.size,
        previewUrl: nextPreviewUrl,
      });
      setCopyrightDeclared(false);
      showToast("Đã tải tệp PDF lên vùng lưu trữ an toàn.");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Tải tệp thất bại";
      setError(message);
    } finally {
      setUploading(false);
    }
  }

  function validateStep2(): string | null {
    const trimmedTitle = title.trim();
    const trimmedCode = subjectCode.trim();
    const trimmedSubject = subjectName.trim();
    const trimmedDesc = description.trim();

    if (!trimmedTitle || trimmedTitle.length > 200) {
      return "Vui lòng nhập tên tài liệu (tối đa 200 ký tự).";
    }
    if (!trimmedCode || trimmedCode.length > 50) {
      return "Vui lòng nhập mã môn học (tối đa 50 ký tự).";
    }
    if (!trimmedSubject || trimmedSubject.length > 200) {
      return "Vui lòng nhập tên môn học (tối đa 200 ký tự).";
    }
    if (trimmedDesc.length > 5000) {
      return "Mô tả tài liệu không được vượt quá 5000 ký tự.";
    }
    if (copyrightType === "OPEN_SOURCE") {
      const s = sourceUrl.trim();
      if (!s || !isValidHttpUrl(s)) {
        return "Vui lòng cung cấp đường dẫn nguồn hợp lệ (http:// hoặc https://).";
      }
    }
    if (copyrightType === "AUTHOR_PERMISSION") {
      const p = permissionProofUrl.trim();
      if (!p || !isValidHttpUrl(p)) {
        return "Vui lòng cung cấp liên kết minh chứng cho phép hợp lệ (http:// hoặc https://).";
      }
    }
    return null;
  }

  function handleNextStep() {
    setError("");
    if (step === 1) {
      if (!uploadedFile) {
        setError("Vui lòng chọn và tải lên một tệp PDF trước khi tiếp tục.");
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      const validationError = validateStep2();
      if (validationError) {
        setError(validationError);
        return;
      }
      setStep(3);
    }
  }

  async function handleFinalSubmit() {
    if (uploading || submitting || !uploadedFile) return;

    const validationError = validateStep2();
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!copyrightDeclared) {
      setError("Bạn cần đánh dấu xác nhận cam kết quyền sử dụng tài liệu.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          subjectCode: subjectCode.trim(),
          subjectName: subjectName.trim(),
          storagePath: uploadedFile.storagePath,
          fileName: uploadedFile.name,
          fileSize: uploadedFile.size,
          copyrightType,
          sourceUrl: sourceUrl.trim() || null,
          permissionProofUrl: permissionProofUrl.trim() || null,
          copyrightDeclared: true,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể gửi tài liệu để duyệt");
      }

      setSubmittedTitle(title.trim());
      setDone(true);
      showToast("Đã gửi tài liệu chờ kiểm duyệt thành công!");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetWizard() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setStep(1);
    setDone(false);
    setError("");
    setUploadedFile(null);
    setTitle("");
    setSubjectCode("");
    setSubjectName("");
    setDescription("");
    setCopyrightType("SELF_CREATED");
    setSourceUrl("");
    setPermissionProofUrl("");
    setCopyrightDeclared(false);
  }

  const wizardSteps = [
    { num: 1 as const, label: "Chọn tệp PDF", sub: "Định dạng & dung lượng" },
    {
      num: 2 as const,
      label: "Thông tin & Bản quyền",
      sub: "Phân loại, mô tả & quyền",
    },
    { num: 3 as const, label: "Kiểm tra và gửi", sub: "Xác nhận đóng góp" },
  ];

  return (
    <div>
      {/* Hero Banner with CSS 3D Artwork */}
      <section className="up-hero">
        <div>
          <Link href="/documents" className="up-back">
            <ChevronLeft className="h-4 w-4" />
            Thư viện số
          </Link>
          <h1>Đăng tải tài liệu</h1>
          <p>
            Đóng góp giáo trình, bài giảng và đề cương để cùng làm phong phú kho
            học liệu của trường.
          </p>
        </div>

        <div className="up-hero-art" aria-hidden="true">
          <span className="up-orbit o2" />
          <span className="up-orbit" />
          <span className="up-art-paper p2" />
          <span className="up-art-paper p1">
            <b>PDF</b>
            <i />
            <i />
            <i />
          </span>
          <span className="up-art-cloud">
            <Upload className="h-8 w-8" />
          </span>
        </div>
      </section>

      {/* Main 2-Column Layout */}
      <section className="up-layout">
        <div className="up-left">
          <article className="panel up-wizard">
            {done ? (
              <div className="up-success">
                <div className="up-success-icon">
                  <CheckCircle2 className="h-10 w-10" />
                </div>
                <h2>Đã gửi tài liệu thành công!</h2>
                <p>
                  Tài liệu <strong>{submittedTitle}</strong> đã được ghi nhận và
                  chuyển đến hàng đợi kiểm duyệt của cán bộ thư viện.
                </p>
                <StatusBadge status="PENDING" />
                <div className="up-success-actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={handleResetWizard}
                  >
                    <Plus className="h-4 w-4" />
                    Đăng tải tài liệu khác
                  </button>
                  <Link href="/my-documents" className="btn secondary">
                    Tài liệu của tôi
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Wizard Stepper */}
                <div className="up-steps" aria-label="Tiến trình đăng tải">
                  {wizardSteps.map((s, idx) => {
                    const isCurrent = step === s.num;
                    const isFinished = step > s.num;
                    return (
                      <div
                        key={s.num}
                        className="flex min-w-0 flex-1 items-center gap-2.5"
                      >
                        <button
                          type="button"
                          disabled={s.num > step || uploading || submitting}
                          className={`up-step ${
                            isCurrent
                              ? "current"
                              : isFinished
                                ? "finished"
                                : ""
                          }`}
                          aria-current={isCurrent ? "step" : undefined}
                          onClick={() => {
                            if (s.num < step) {
                              setStep(s.num);
                              setError("");
                            }
                          }}
                        >
                          <span className="up-step-num">
                            {isFinished ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              s.num
                            )}
                          </span>
                          <span>
                            <strong>{s.label}</strong>
                            <small>{s.sub}</small>
                          </span>
                        </button>
                        {idx < wizardSteps.length - 1 && (
                          <span className="up-step-line" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Wizard Stage Content */}
                <div className="up-stage">
                  {step === 1 && (
                    <div>
                      <div className="up-content-head">
                        <h2>Chọn tài liệu PDF để tải lên</h2>
                        <p>
                          Kéo thả hoặc chọn tệp PDF từ thiết bị. Tệp sẽ được tải
                          lên vùng lưu trữ riêng tư Supabase Storage.
                        </p>
                      </div>

                      <label
                        className={`up-drop ${
                          dragging ? "dragging" : ""
                        } ${uploadedFile ? "has-file" : ""}`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragging(false);
                          const f = e.dataTransfer.files?.[0];
                          if (f) void validateAndUploadFile(f);
                        }}
                      >
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="sr-only"
                          disabled={uploading || submitting}
                          onChange={(e) => {
                            const f = e.currentTarget.files?.[0];
                            if (f) void validateAndUploadFile(f);
                            e.currentTarget.value = "";
                          }}
                        />
                        <div className="up-upload-icon">
                          {uploading ? (
                            <Loader2 className="h-7 w-7 animate-spin" />
                          ) : (
                            <Upload className="h-7 w-7" />
                          )}
                        </div>
                        <strong>
                          {uploading
                            ? "Đang kiểm tra và tải tệp PDF lên máy chủ..."
                            : uploadedFile
                              ? "Chọn tệp PDF khác để thay thế"
                              : "Kéo thả tệp PDF vào đây"}
                        </strong>
                        <span>
                          hoặc <b>chọn tệp từ thiết bị</b>
                        </span>
                        <small>Định dạng .pdf · Dung lượng tối đa 8 MB</small>
                      </label>

                      {uploadedFile && (
                        <div className="up-file-row">
                          <div className="up-file-icon">PDF</div>
                          <div className="up-file-info">
                            <strong>{uploadedFile.name}</strong>
                            <small>
                              {formatFileSize(uploadedFile.size)} · Đã tải lên
                              storage hợp lệ
                            </small>
                          </div>
                          <button
                            type="button"
                            className="up-icon"
                            title="Xem trước PDF"
                            aria-label="Xem trước PDF"
                            onClick={() => setPreviewModalOpen(true)}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            className="up-icon"
                            title="Gỡ tệp đã chọn"
                            aria-label="Gỡ tệp đã chọn"
                            disabled={uploading || submitting}
                            onClick={() => {
                              setUploadedFile(null);
                              setCopyrightDeclared(false);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}

                      <p className="up-note">
                        <Info />
                        <span>
                          Tệp PDF được kiểm tra định dạng thực tế và chỉ mở cho
                          sinh viên khác sau khi thủ thư phê duyệt.
                        </span>
                      </p>
                    </div>
                  )}

                  {step === 2 && (
                    <div>
                      <div className="up-content-head">
                        <h2>Thông tin tài liệu &amp; Bản quyền</h2>
                        <p>
                          Điền thông tin chính xác giúp sinh viên khác tra cứu dễ
                          dàng và hỗ trợ thủ thư xác minh quyền sử dụng.
                        </p>
                      </div>

                      <div className="up-meta">
                        <div className="up-field">
                          <label htmlFor="up-title">
                            Tên tài liệu <span>*</span>
                          </label>
                          <input
                            id="up-title"
                            className="field"
                            value={title}
                            maxLength={200}
                            placeholder="VD: Đề cương ôn tập Cơ sở dữ liệu"
                            onChange={(e) => {
                              setTitle(e.target.value);
                              setError("");
                            }}
                          />
                          <div className="up-field-meta">
                            <span>Rõ ràng, ngắn gọn</span>
                            <small>{title.length}/200</small>
                          </div>
                        </div>

                        <div className="up-field-pair">
                          <div className="up-field">
                            <label htmlFor="up-code">
                              Mã môn học <span>*</span>
                            </label>
                            <input
                              id="up-code"
                              className="field"
                              value={subjectCode}
                              maxLength={50}
                              placeholder="VD: CSE484"
                              onChange={(e) => {
                                setSubjectCode(e.target.value);
                                setError("");
                              }}
                            />
                          </div>

                          <div className="up-field">
                            <label htmlFor="up-subject">
                              Tên môn học <span>*</span>
                            </label>
                            <input
                              id="up-subject"
                              className="field"
                              value={subjectName}
                              maxLength={200}
                              placeholder="VD: Công nghệ Web"
                              onChange={(e) => {
                                setSubjectName(e.target.value);
                                setError("");
                              }}
                            />
                          </div>
                        </div>

                        <div className="up-field">
                          <label htmlFor="up-desc">Mô tả tài liệu</label>
                          <textarea
                            id="up-desc"
                            className="field"
                            rows={4}
                            maxLength={5000}
                            value={description}
                            placeholder="Tóm tắt nội dung chính, chương học và đối tượng sinh viên phù hợp..."
                            onChange={(e) => {
                              setDescription(e.target.value);
                              setError("");
                            }}
                          />
                          <div className="up-field-meta">
                            <span>Không bắt buộc</span>
                            <small>{description.length}/5000</small>
                          </div>
                        </div>

                        <div className="up-field">
                          <label htmlFor="up-copyright">
                            Loại quyền sử dụng / Bản quyền <span>*</span>
                          </label>
                          <select
                            id="up-copyright"
                            className="field"
                            value={copyrightType}
                            onChange={(e) => {
                              setCopyrightType(e.target.value);
                              setError("");
                            }}
                          >
                            <option value="SELF_CREATED">
                              Tài liệu tự biên soạn
                            </option>
                            <option value="AUTHOR_PERMISSION">
                              Có sự cho phép của tác giả
                            </option>
                            <option value="OPEN_SOURCE">Nguồn mở</option>
                          </select>
                        </div>

                        {copyrightType === "OPEN_SOURCE" && (
                          <div className="up-field">
                            <label htmlFor="up-source-url">
                              Đường dẫn nguồn tài liệu <span>*</span>
                            </label>
                            <input
                              id="up-source-url"
                              type="url"
                              className="field"
                              value={sourceUrl}
                              placeholder="https://..."
                              onChange={(e) => {
                                setSourceUrl(e.target.value);
                                setError("");
                              }}
                            />
                          </div>
                        )}

                        {copyrightType === "AUTHOR_PERMISSION" && (
                          <div className="up-field">
                            <label htmlFor="up-proof-url">
                              Liên kết minh chứng cho phép của tác giả{" "}
                              <span>*</span>
                            </label>
                            <input
                              id="up-proof-url"
                              type="url"
                              className="field"
                              value={permissionProofUrl}
                              placeholder="https://..."
                              onChange={(e) => {
                                setPermissionProofUrl(e.target.value);
                                setError("");
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div>
                      <div className="up-content-head">
                        <h2>Kiểm tra trước khi gửi duyệt</h2>
                        <p>
                          Xem lại toàn bộ thông tin tài liệu, bản quyền và xác
                          nhận cam kết trước khi gửi.
                        </p>
                      </div>

                      {uploadedFile && (
                        <div className="up-review-file">
                          <span className="up-file-icon">PDF</span>
                          <div className="up-file-info">
                            <strong>{uploadedFile.name}</strong>
                            <small>{formatFileSize(uploadedFile.size)}</small>
                          </div>
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => setPreviewModalOpen(true)}
                          >
                            <Eye className="h-4 w-4" />
                            Xem PDF
                          </button>
                        </div>
                      )}

                      <dl className="up-review-list">
                        <div>
                          <dt>Tên tài liệu</dt>
                          <dd>{title.trim()}</dd>
                        </div>
                        <div>
                          <dt>Mã môn học</dt>
                          <dd>{subjectCode.trim()}</dd>
                        </div>
                        <div>
                          <dt>Tên môn học</dt>
                          <dd>{subjectName.trim()}</dd>
                        </div>
                        <div>
                          <dt>Loại bản quyền</dt>
                          <dd>{formatCopyrightType(copyrightType)}</dd>
                        </div>
                        {copyrightType === "OPEN_SOURCE" && sourceUrl.trim() && (
                          <div>
                            <dt>Đường dẫn nguồn</dt>
                            <dd>{sourceUrl.trim()}</dd>
                          </div>
                        )}
                        {copyrightType === "AUTHOR_PERMISSION" &&
                          permissionProofUrl.trim() && (
                            <div>
                              <dt>Minh chứng cho phép</dt>
                              <dd>{permissionProofUrl.trim()}</dd>
                            </div>
                          )}
                        <div>
                          <dt>Mô tả</dt>
                          <dd>{description.trim() || "Không có mô tả"}</dd>
                        </div>
                      </dl>

                      <div className="up-review-note">
                        <Clock3 className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                        <div>
                          <strong>Tài liệu sẽ ở trạng thái chờ duyệt</strong>
                          <p>
                            Thủ thư hoặc quản trị viên sẽ xác minh nội dung và
                            bản quyền trước khi công khai trên thư viện số.
                          </p>
                        </div>
                      </div>

                      <label className="up-consent">
                        <input
                          type="checkbox"
                          checked={copyrightDeclared}
                          disabled={submitting}
                          onChange={(e) => {
                            setCopyrightDeclared(e.target.checked);
                            setError("");
                          }}
                        />
                        <span>
                          Tôi xác nhận mình có quyền sử dụng và chia sẻ tài liệu
                          này, đồng thời chịu trách nhiệm về thông tin bản quyền
                          đã khai báo.
                        </span>
                      </label>
                    </div>
                  )}

                  {error && (
                    <p className="up-error" role="alert">
                      {error}
                    </p>
                  )}
                </div>

                {/* Wizard Footer */}
                <footer className="up-footer">
                  <div>
                    {step > 1 ? (
                      <button
                        type="button"
                        className="btn secondary"
                        disabled={submitting}
                        onClick={() => {
                          setStep((step - 1) as 1 | 2);
                          setError("");
                        }}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Quay lại
                      </button>
                    ) : (
                      <span className="up-privacy">
                        <ShieldCheck className="h-[17px] w-[17px] text-[#2e9c78]" />
                        Tệp lưu trữ riêng tư trên Supabase
                      </span>
                    )}
                  </div>

                  {step < 3 ? (
                    <button
                      type="button"
                      className="btn"
                      disabled={uploading || (step === 1 && !uploadedFile)}
                      onClick={handleNextStep}
                    >
                      Tiếp tục
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      disabled={submitting || !copyrightDeclared}
                      onClick={handleFinalSubmit}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Đang gửi...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4" />
                          Gửi chờ duyệt
                        </>
                      )}
                    </button>
                  )}
                </footer>
              </>
            )}
          </article>

          {/* Recent Uploads Panel */}
          <article className="panel up-history">
            <div className="up-heading">
              <h2>Tài liệu của tôi</h2>
              <Link href="/my-documents" className="btn secondary">
                <List className="h-4 w-4" />
                Xem tất cả
              </Link>
            </div>

            <div className="up-stats">
              <div>
                <strong>{counts.approved}</strong>
                <span>Đã duyệt</span>
              </div>
              <div>
                <strong>{counts.pending}</strong>
                <span>Chờ duyệt</span>
              </div>
              <div>
                <strong>{counts.rejected}</strong>
                <span>Từ chối</span>
              </div>
            </div>

            <div>
              {recentUploads.length === 0 ? (
                <p className="py-4 text-center text-sm text-[var(--muted)]">
                  Bạn chưa đăng tải tài liệu nào.
                </p>
              ) : (
                recentUploads.map((u) => (
                  <Link
                    key={u.id}
                    href="/my-documents"
                    className="up-history-row"
                  >
                    <span className="up-doc-icon">
                      <FileText className="h-[19px] w-[19px]" />
                    </span>
                    <span className="up-hist-name">
                      <strong>{u.title}</strong>
                      <small>{u.subjectName}</small>
                    </span>
                    <StatusBadge status={u.status} />
                  </Link>
                ))
              )}
            </div>
          </article>
        </div>

        {/* Right Sticky Live Cover Preview & Guidelines */}
        <aside className="up-aside">
          <article className="panel up-preview">
            <div className="up-heading">
              <h2>Xem trước thẻ tài liệu</h2>
              <span className="up-auto">Tự động</span>
            </div>

            <DynamicBookCover
              title={title.trim() || "Tên tài liệu của bạn"}
              subjectCode={subjectCode.trim() || "MÃ MÔN"}
              subjectName={subjectName.trim() || "Tên môn học"}
              variant="upload"
            />

            <div className="up-preview-caption">
              <small>{subjectName.trim() || "Tên môn học"}</small>
              <strong>{title.trim() || "Tên tài liệu của bạn"}</strong>
              <span className="up-pdf-pill">PDF</span>
              <span className="text-[var(--muted)]">
                {" "}
                ·{" "}
                {uploadedFile
                  ? formatFileSize(uploadedFile.size)
                  : "Dung lượng tệp"}
              </span>
            </div>

            <p className="up-hint">
              <Info />
              <span>
                Bìa tài liệu được tạo tự động bằng CSS từ tên và mã môn học,
                không cần tự thiết kế ảnh bìa.
              </span>
            </p>
          </article>

          <article className="panel up-guidelines">
            <h2>
              <CheckCircle2 className="h-5 w-5 text-[var(--accent)]" />
              Hướng dẫn đóng góp
            </h2>
            <ul>
              <li>Chỉ chấp nhận tệp PDF hợp lệ có dung lượng tối đa 8 MB.</li>
              <li>Điền chính xác tên tài liệu, mã môn học và tên môn học.</li>
              <li>
                Khai báo đúng loại quyền sử dụng và cung cấp đường dẫn nguồn /
                minh chứng khi được yêu cầu.
              </li>
              <li>
                Tài liệu sẽ được thủ thư hoặc quản trị viên kiểm duyệt trước khi
                xuất hiện trong thư viện số.
              </li>
            </ul>
          </article>
        </aside>
      </section>

      {/* Local PDF Preview Modal */}
      <ModalDialog
        open={previewModalOpen && Boolean(uploadedFile?.previewUrl)}
        onClose={() => setPreviewModalOpen(false)}
        title="Xem trước tệp PDF"
        subtitle={uploadedFile?.name}
        wide
        footer={
          <>
            {uploadedFile?.previewUrl && (
              <a
                href={uploadedFile.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn secondary"
              >
                Mở trong tab mới
              </a>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => setPreviewModalOpen(false)}
            >
              Đóng
            </button>
          </>
        }
      >
        {uploadedFile?.previewUrl && (
          <iframe
            title="Xem trước PDF"
            src={uploadedFile.previewUrl}
            className="h-[58vh] w-full rounded-xl border border-[var(--line)]"
          />
        )}
      </ModalDialog>
    </div>
  );
}
