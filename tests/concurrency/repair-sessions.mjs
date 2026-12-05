
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";

const count = Number(process.argv[2] || 2);
const key = process.env.CLERK_SECRET_KEY;
const file = "./test-users.json";

if (!key?.startsWith("sk_test_")) {
  throw new Error("Chỉ sử dụng Clerk Development Secret Key");
}

const users = JSON.parse(readFileSync(file, "utf8"));

if (
  !Number.isInteger(count) ||
  count < 1 ||
  count > 50 ||
  users.length < count
) {
  throw new Error("Số lượng tài khoản không hợp lệ");
}

// Sao lưu trước khi thay đổi
copyFileSync(file, "./test-users.backup.json");

let repaired = 0;

for (let i = 0; i < count; i++) {
  const user = users[i];

  // Kiểm tra session cũ
  const check = await fetch(
    `https://api.clerk.com/v1/sessions/${user.sessionId}`,
    {
      headers: {
        Authorization: `Bearer ${key}`,
      },
    }
  );

  if (check.ok) {
    const session = await check.json();

    if (session.status === "active") {
      console.log(`Account ${i + 1}: session OK`);
      continue;
    }
  } else if (check.status !== 404) {
    throw new Error(
      `Không kiểm tra được session của tài khoản ${i + 1}: HTTP ${check.status}`
    );
  }

  // Chỉ tạo session mới cho tài khoản có session cũ không hợp lệ
  const response = await fetch(
    "https://api.clerk.com/v1/sessions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: user.userId,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.id) {
    const message =
      data.errors?.[0]?.message || "Unknown error";

    throw new Error(
      `Không tạo được session cho tài khoản ${i + 1}: ` +
      `HTTP ${response.status} - ${message}`
    );
  }

  user.sessionId = data.id;

  // Lưu ngay sau mỗi session được tạo thành công
  writeFileSync(file, JSON.stringify(users, null, 2));

  repaired++;

  console.log(`Account ${i + 1}: session repaired`);
}

console.log(`DONE: Đã tạo lại ${repaired} session`);
