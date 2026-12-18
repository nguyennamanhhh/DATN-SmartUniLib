import { execFileSync } from "node:child_process";

const key = process.env.CLERK_SECRET_KEY;
const ref = "a8eb7ed";

if (!key?.startsWith("sk_test_")) {
    throw new Error("Chỉ sử dụng Clerk Development Key");
}

// Đọc đúng dữ liệu từng bị công khai trong commit cũ
function readHistoricalFile(file) {
    return JSON.parse(
        execFileSync("git", ["show", `${ref}:${file}`], {
            encoding: "utf8",
        })
    );
}

const users = readHistoricalFile("test-users.json");
const { tokens } = readHistoricalFile("users.json");

const sessions = new Map();

for (const user of users) {
    sessions.set(user.sessionId, user.userId);
}

let unresolvedTokens = 0;

// Xác định session của các JWT từng bị lộ
for (const token of tokens) {
    try {
        const payload = JSON.parse(
            Buffer.from(token.split(".")[1], "base64url")
                .toString("utf8")
        );

        if (!payload.sid?.startsWith("sess_") ||
            !payload.sub?.startsWith("user_")) {
            unresolvedTokens++;
            continue;
        }

        if (sessions.has(payload.sid) &&
            sessions.get(payload.sid) !== payload.sub) {
            unresolvedTokens++;
            continue;
        }

        sessions.set(payload.sid, payload.sub);
    } catch {
        unresolvedTokens++;
    }
}

const headers = {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
};

const closedStatuses = new Set([
    "revoked", "ended", "expired",
    "abandoned", "removed", "replaced",
]);

let revoked = 0;
let alreadyClosed = 0;
let failed = 0;
let index = 0;

console.log("P0 AUTH SECURITY REMEDIATION");
console.log("Date:", new Date().toISOString());
console.log("Source commit:", ref);
console.log("Total sessions:", sessions.size);

for (const [sessionId, userId] of sessions) {
    index++;

    const url =
        `https://api.clerk.com/v1/sessions/${sessionId}`;

    try {
        const check = await fetch(url, { headers });

        if (!check.ok) {
            failed++;
            console.log(`Account ${index}: FAILED HTTP ${check.status}`);
            continue;
        }

        const session = await check.json();

        if (session.user_id !== userId) {
            failed++;
            console.log(`Account ${index}: USER MISMATCH`);
            continue;
        }

        if (closedStatuses.has(session.status)) {
            alreadyClosed++;
            console.log(
                `Account ${index}: Already ${session.status}`
            );
            continue;
        }

        const response = await fetch(`${url}/revoke`, {
            method: "POST",
            headers,
        });

        if (!response.ok) {
            failed++;
            console.log(`Account ${index}: FAILED HTTP ${response.status}`);
            continue;
        }

        const verify = await fetch(url, { headers });
        const result = verify.ok ? await verify.json() : null;

        if (result?.status === "revoked") {
            revoked++;
            console.log(`Account ${index}: REVOKED`);
        } else {
            failed++;
            console.log(`Account ${index}: VERIFICATION FAILED`);
        }
    } catch {
        failed++;
        console.log(`Account ${index}: REQUEST FAILED`);
    }
}

console.log("========== SUMMARY ==========");
console.log("Total:", sessions.size);
console.log("Revoked:", revoked);
console.log("Already closed:", alreadyClosed);
console.log("Failed:", failed);
console.log("Unresolved tokens:", unresolvedTokens);

const success = failed === 0 && unresolvedTokens === 0;

console.log("Result:", success ? "PASS" : "NEEDS REVIEW");
process.exitCode = success ? 0 : 1;