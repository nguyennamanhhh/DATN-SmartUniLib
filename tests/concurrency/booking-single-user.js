
import http from "k6/http";
import { Counter } from "k6/metrics";

const REQUESTS = Number(__ENV.USERS || 20);
const tokens = JSON.parse(open("./users.json")).tokens;

// Phòng mới
const ROOM_ID = "a874810a-cb9e-11f1-b218-40c2ba3e91dc";

const START = __ENV.START_TIME;
const END = __ENV.END_TIME;

if (!tokens[0] || !START || !END) {
  throw new Error("Thiếu token hoặc thời gian kiểm thử");
}

export const options = {
  scenarios: {
    single_user_booking: {
      executor: "per-vu-iterations",
      vus: REQUESTS,
      iterations: 1,
      maxDuration: "45s",
    },
  },
};

const created = new Counter("booking_created");
const conflicts = new Counter("booking_conflicts");
const errors = new Counter("booking_other_errors");

export default function () {
  // Tất cả request sử dụng cùng một tài khoản
  const token = tokens[1];

  const response = http.post(
    `http://localhost:3000/api/rooms/${ROOM_ID}/book`,
    JSON.stringify({
      startTime: START,
      endTime: END,
    }),
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      redirects: 0,
      timeout: "30s",
    }
  );

  let message = "";

  try {
    message = JSON.parse(response.body || "{}").message || "";
  } catch {
    message = String(response.body || "").slice(0, 150);
  }

  let result = "ERROR";

  if (response.status === 201) {
    result = "SUCCESS";
    created.add(1);
  } else if (
    response.status === 409 &&
    message.includes(
      "Khoảng thời gian này đã có người sử dụng hoặc đặt phòng"
    )
  ) {
    result = "CONFLICT";
    conflicts.add(1);
  } else {
    errors.add(1);
  }

  console.log(JSON.stringify({
    request: __VU,
    status: response.status,
    result,
    durationMs: Math.round(response.timings.duration),
    message,
  }));
}
