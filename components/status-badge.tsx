import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  Info,
  ShieldAlert,
  XCircle,
} from "lucide-react";

type StatusBadgeProps = {
  status: string;
  context?: "default" | "complaint";
};

type BadgeSpec = {
  label: string;
  tone: "green" | "amber" | "red" | "blue" | "gray";
  icon: React.ElementType;
};

const statusMap: Record<string, BadgeSpec> = {
  PENDING: {
    label: "Chờ duyệt",
    tone: "amber",
    icon: Clock3,
  },
  APPROVED: {
    label: "Đã duyệt",
    tone: "green",
    icon: CheckCircle2,
  },
  REJECTED: {
    label: "Từ chối",
    tone: "red",
    icon: XCircle,
  },
  UNDER_REVIEW: {
    label: "Đang xem xét",
    tone: "amber",
    icon: ShieldAlert,
  },
  REMOVED: {
    label: "Đã gỡ bỏ",
    tone: "red",
    icon: XCircle,
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    tone: "blue",
    icon: CalendarCheck,
  },
  CHECKED_IN: {
    label: "Đã nhận phòng",
    tone: "green",
    icon: CheckCircle2,
  },
  WAITING: {
    label: "Chờ cập nhật",
    tone: "amber",
    icon: Clock3,
  },
  CANCELLED_BY_USER: {
    label: "Đã hủy",
    tone: "gray",
    icon: XCircle,
  },
  NO_SHOW: {
    label: "Vắng mặt",
    tone: "red",
    icon: AlertTriangle,
  },
  UPHELD: {
    label: "Khiếu nại hợp lệ",
    tone: "green",
    icon: CheckCircle2,
  },
};

export function StatusBadge({
  status,
  context = "default",
}: StatusBadgeProps) {
  let spec = statusMap[status] ?? {
    label: status,
    tone: "gray" as const,
    icon: Info,
  };

  if (context === "complaint") {
    if (status === "PENDING") {
      spec = { label: "Chờ xử lý", tone: "amber", icon: Clock3 };
    } else if (status === "REJECTED") {
      spec = { label: "Bác bỏ", tone: "gray", icon: XCircle };
    }
  }

  const Icon = spec.icon;

  return (
    <span className={`ad-badge ad-${spec.tone}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{spec.label}</span>
    </span>
  );
}
