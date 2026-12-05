
import { readFileSync, writeFileSync } from "node:fs";

const count = Number(process.argv[2] || 2);
const key = process.env.CLERK_SECRET_KEY;

if (!key?.startsWith("sk_test_")) {
  throw new Error("Chỉ dùng Clerk development key");
}

const users = JSON.parse(
  readFileSync("./test-users.json", "utf8")
).slice(0, count);

if (users.length !== count) {
  throw new Error(`Chưa có đủ ${count} tài khoản`);
}

const tokens = [];

for (let i = 0; i < users.length; i += 10) {
  const batch = users.slice(i, i + 10);

  const generated = await Promise.all(
    batch.map(async (user) => {
      const response = await fetch(
        `https://api.clerk.com/v1/sessions/${user.sessionId}/tokens`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: "{}",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.jwt) {
        const accountNumber = i + batch.indexOf(user) + 1;

        const errorCode =
          data.errors?.[0]?.code || "unknown";

        const errorMessage =
          data.errors?.[0]?.message || "Unknown error";

        throw new Error(
          `Tài khoản số ${accountNumber}: ` +
          `HTTP ${response.status}, ` +
          `code=${errorCode}, ` +
          `message=${errorMessage}`
        );
      }

      return data.jwt;
    })
  );

  tokens.push(...generated);
}

const statuses = await Promise.all(
  tokens.map(async (token) => {
    const response = await fetch(
      "http://localhost:3000/api/dev/auth-check",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.status;
  })
);

const success = statuses.filter(s => s === 200).length;

console.log(`Xác thực thành công: ${success}/${count}`);

if (success !== count) {
  console.log("HTTP statuses:", statuses);
  throw new Error("Có tài khoản chưa xác thực thành công");
}

writeFileSync(
  "./users.json",
  JSON.stringify({ tokens }, null, 2)
);

console.log("SUCCESS: Đã làm mới toàn bộ token");
