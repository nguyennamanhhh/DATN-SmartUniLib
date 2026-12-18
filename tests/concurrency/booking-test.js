
import http from "k6/http";
import { Counter } from "k6/metrics";

const USERS = Number(__ENV.USERS || 2);
const RUN_ID = __ENV.RUN_ID;
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

const ROOM_ID = __ENV.ROOM_ID;
const START_TIME = __ENV.START_TIME;
const END_TIME = __ENV.END_TIME;

const tokens = JSON.parse(open("./users.json")).tokens;

if (
  !Number.isInteger(USERS) ||
  USERS < 1 ||
  USERS > 50 ||
  !RUN_ID ||
  !ROOM_ID ||
  !START_TIME ||
  !END_TIME ||
  !Array.isArray(tokens) ||
  tokens.length < USERS
) {
  throw new Error(
    "Thiếu hoặc sai USERS, RUN_ID, ROOM_ID, thời gian hoặc token"
  );
}

if (
  !Number.isFinite(Date.parse(START_TIME)) ||
  !Number.isFinite(Date.parse(END_TIME)) ||
  Date.parse(END_TIME) <= Date.parse(START_TIME)
) {
  throw new Error("Khung giờ kiểm thử không hợp lệ");
}

export const options = {
  scenarios: {
    concurrent_booking: {
      executor: "per-vu-iterations",
      vus: USERS,
      iterations: 1,
      maxDuration: "45s",
    },
  },

  thresholds: {
    http_reqs: [`count==${USERS}`],
    iterations: [`count==${USERS}`],
    booking_created: ["count==1"],
    booking_conflicts: [`count==${USERS - 1}`],
    booking_other_errors: ["count==0"],
  },
};

const bookingCreated = new Counter("booking_created");
const bookingConflicts = new Counter("booking_conflicts");
const bookingOtherErrors = new Counter("booking_other_errors");

export default function () {
  bookingCreated.add(0);
  bookingConflicts.add(0);
  bookingOtherErrors.add(0);
  const userNumber = __VU;

  const token = tokens[userNumber - 1];

  const requestId =
    `${RUN_ID}-REQ-${String(userNumber).padStart(3, "0")}`;

  const timestamp = new Date().toISOString();

  const payload = JSON.stringify({
    startTime: START_TIME,
    endTime: END_TIME,
  });

  const response = http.post(
    `${BASE_URL}/api/rooms/${encodeURIComponent(ROOM_ID)}/book`,
    payload,
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Request-ID": requestId,
      },

      redirects: 0,
      timeout: "30s",

      tags: {
        test_run: RUN_ID,
        operation: "booking",
      },
    }
  );

  let message = "";

  try {
    const data = JSON.parse(response.body || "{}");
    message =
      typeof data.message === "string"
        ? data.message
        : "";
  } catch {
    message = String(response.body || "").slice(0, 200);
  }

  let result = "ERROR";

  if (response.status === 201) {
    result = "SUCCESS";
    bookingCreated.add(1);
  } else if (
    response.status === 409 &&
    message.includes(
      "Khoảng thời gian này đã có người sử dụng hoặc đặt phòng"
    )
  ) {
    result = "CONFLICT";
    bookingConflicts.add(1);
  } else {
    bookingOtherErrors.add(1);
  }

  console.log(
    JSON.stringify({
      runId: RUN_ID,
      requestId,
      timestamp,
      user: userNumber,

      roomId: ROOM_ID,
      startTime: START_TIME,
      endTime: END_TIME,

      httpStatus: response.status,
      result,

      durationMs: Math.round(response.timings.duration),

      message,
    })
  );
}
