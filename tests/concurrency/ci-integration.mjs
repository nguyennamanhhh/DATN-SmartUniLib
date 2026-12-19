import { PrismaClient } from "@prisma/client";
import { randomUUID, randomBytes } from "node:crypto";
import {
    existsSync, mkdirSync, writeFileSync, rmSync
} from "node:fs";
import { spawnSync } from "node:child_process";

const prisma = new PrismaClient();
const key = process.env.CLERK_SECRET_KEY;
const users = [];
const tokenFile = "tests/concurrency/users.json";

if (
    process.env.GITHUB_ACTIONS !== "true" ||
    !key?.startsWith("sk_test_") ||
    existsSync(tokenFile)
) {
    throw new Error("CI environment is not valid");
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function clerk(path, method, body) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const response = await fetch(
            `https://api.clerk.com/v1${path}`,
            {
                method,
                headers: {
                    Authorization: `Bearer ${key}`,
                    "Content-Type": "application/json",
                },
                body: body === undefined
                    ? undefined : JSON.stringify(body),
                signal: AbortSignal.timeout(30000),
            }
        );

        if (response.status === 429) {
            continue;
        }

        if (!response.ok) {
            throw new Error(`Clerk HTTP ${response.status}`);
        }

        return response.json();
    }

    throw new Error("Clerk rate limit exceeded");
}

async function runTest(count) {
    const runId = `ci-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}-${count}`;
    const dir = `tests/concurrency/results/${runId}`;

    mkdirSync(dir, { recursive: true });

    const save = (name, value) =>
        writeFileSync(`${dir}/${name}`, JSON.stringify(value, null, 2));

    const room = await prisma.room.create({
        data: {
            name: runId,
            capacity: 8,
            isAvailable: true,
        },
    });

    const startTime = new Date(
        Math.ceil((Date.now() + 3600000) / 900000) * 900000
    );

    const endTime = new Date(startTime.getTime() + 3600000);

    const where = {
        roomId: room.id,
        status: "CONFIRMED",
        endTime: { gt: startTime },
        OR: [
            { startTime: { lt: endTime } },
            { checkedInAt: { lt: endTime } },
        ],
    };

    const before = await prisma.roomBooking.count({ where });

    save("db-before.json", {
        roomId: room.id,
        startTime,
        endTime,
        confirmedBookings: before,
        capturedAt: new Date(),
    });

    save("run-info.json", {
        runId,
        users: count,
        commit: process.env.GITHUB_SHA,
        date: new Date(),
    });

    if (before !== 0) {
        throw new Error("DB before must equal 0");
    }

    await sleep(12000);

    const tokens = [];

    for (let i = 0; i < count; i += 10) {
        const batch = await Promise.all(
            users.slice(i, Math.min(i + 10, count)).map(
                async user => {
                    const data = await clerk(
                        `/sessions/${user.sessionId}/tokens`,
                        "POST",
                        {}
                    );
                    if (!data.jwt) throw new Error("Missing JWT");
                    return data.jwt;
                }
            )
        );

        tokens.push(...batch);
    }

    writeFileSync(
        tokenFile,
        JSON.stringify({ tokens }),
        { mode: 0o600 }
    );

    await sleep(12000);

    const childEnv = { ...process.env };
    delete childEnv.CLERK_SECRET_KEY;

    const result = spawnSync("k6", [
        "run",
        "-e", `USERS=${count}`,
        "-e", `RUN_ID=${runId}`,
        "-e", "BASE_URL=http://localhost:3000",
        "-e", `ROOM_ID=${room.id}`,
        "-e", `START_TIME=${startTime.toISOString()}`,
        "-e", `END_TIME=${endTime.toISOString()}`,
        `--console-output=${dir}/requests.log`,
        `--summary-export=${dir}/summary.json`,
        "tests/concurrency/booking-test.js",
    ], {
        stdio: "inherit",
        env: childEnv,
    });

    const after = await prisma.roomBooking.count({ where });

    save("db-after.json", {
        roomId: room.id,
        startTime,
        endTime,
        confirmedBookings: after,
        capturedAt: new Date(),
    });

    const passed = result.status === 0 && after === 1;

    save("verification.json", {
        requests: count,
        before,
        after,
        exitCode: result.status,
        result: passed ? "PASS" : "FAIL",
    });

    // Không xuất bản body lỗi chưa được kiểm tra.
    if (!passed) {
        rmSync(`${dir}/requests.log`, { force: true });
    }

    rmSync(tokenFile, { force: true });

    console.log(`${count} requests: ${passed ? "PASS" : "FAIL"}`);

    return passed;
}

try {
    for (let i = 0; i < 50; i++) {
        const user = await clerk("/users", "POST", {
            email_address: [
                `sul-ci-${randomUUID()}+clerk_test@example.com`
            ],
            password: randomBytes(24).toString("base64url") + "Aa1!",
            first_name: "SUL-CI",
            last_name: `Test${i + 1}`,
        });

        const entry = { userId: user.id };
        users.push(entry);

        const session = await clerk("/sessions", "POST", {
            user_id: user.id,
        });

        entry.sessionId = session.id;
        if (i === 0) {
            console.log("Checking authenticated API readiness...");

            const token = await clerk(
                `/sessions/${entry.sessionId}/tokens`,
                "POST",
                {}
            );

            if (!token.jwt) {
                throw new Error("Missing test JWT");
            }

            let response;

            try {
                response = await fetch(
                    "http://localhost:3000/api/dev/auth-check",
                    {
                        headers: {
                            Authorization: `Bearer ${token.jwt}`,
                            Accept: "application/json",
                        },
                        redirect: "manual",
                        signal: AbortSignal.timeout(15000),
                    }
                );
            } catch (error) {
                throw new Error(
                    `Auth readiness failed: ${error.cause?.code || error.name}`
                );
            }

            console.log("Authenticated API HTTP:", response.status);

            if (response.status !== 200) {
                throw new Error("Authenticated API is not ready");
            }

            console.log("Authenticated API: PASS");
            console.log("Checking booking API readiness...");

            const bookingProbe = await fetch(
                "http://localhost:3000/api/rooms/ci-readiness/book",
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token.jwt}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({}),
                    redirect: "manual",
                    signal: AbortSignal.timeout(15000),
                }
            );

            console.log("Booking API HTTP:", bookingProbe.status);

            if (bookingProbe.status !== 400) {
                throw new Error("Booking API is not ready");
            }

            console.log("Booking API readiness: PASS");
        }
    }

    console.log("Prepared 50 test accounts");

    const pass20 = await runTest(20);
    const pass50 = pass20 && await runTest(50);

    if (!pass20 || !pass50) {
        process.exitCode = 1;
    }
} finally {
    rmSync(tokenFile, { force: true });

    for (const user of users) {
        try {
            await clerk(`/users/${user.userId}`, "DELETE");
        } catch {
            console.error("Test account cleanup failed");
            process.exitCode = 1;
        }
    }

    await prisma.$disconnect();
}