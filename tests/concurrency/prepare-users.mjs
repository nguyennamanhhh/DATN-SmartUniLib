
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const count = Number(process.argv[2] || 2);
const key = process.env.CLERK_SECRET_KEY;

if (!key?.startsWith("sk_test_")) {
  throw new Error("Chỉ sử dụng Clerk development key");
}

if (!Number.isInteger(count) || count < 1 || count > 50) {
  throw new Error("Số người dùng phải từ 1 đến 50");
}

const file = "./test-users.json";
const users = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : [];

async function clerk(path, data) {
  const response = await fetch(
    `https://api.clerk.com/v1${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      `Clerk HTTP ${response.status}: ${JSON.stringify(result)}`
    );
  }

  return result;
}

for (let i = users.length; i < count; i++) {
  const id = `${Date.now()}${i}${randomBytes(3).toString("hex")}`;

  const user = await clerk("/users", {
    email_address: [`sul-${id}+clerk_test@example.com`],
    password: randomBytes(24).toString("base64url") + "Aa1!",
    first_name: "SUL",
    last_name: `Test${i + 1}`,
  });

  const session = await clerk("/sessions", {
    user_id: user.id,
  });

  users.push({
    userId: user.id,
    sessionId: session.id,
  });

  writeFileSync(file, JSON.stringify(users, null, 2));

  console.log(`Created test user ${i + 1}/${count}`);
}

console.log("DONE: Đã chuẩn bị", count, "tài khoản");
