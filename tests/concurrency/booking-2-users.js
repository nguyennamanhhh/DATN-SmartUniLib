
import http from "k6/http";
import { check } from "k6";

const tokens = JSON.parse(open("./users.json")).tokens;

export const options = {
  scenarios: {
    booking_test: {
      executor: "per-vu-iterations",
      vus: 2,
      iterations: 1,
      maxDuration: "30s",
    },
  },
};

const ROOM_ID = "a8746165-cb9e-11f1-b218-40c2ba3e91dc";

// Chọn khung giờ trống, hợp lệ trong tương lai
const START = "2026-11-27T13:00:00+07:00";
const END ="2026-11-27T14:00:00+07:00";

export default function () {
  const token = tokens[__VU - 1];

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
    }
  );

  const result = response.status === 201
    ? "SUCCESS"
    : response.status === 409
      ? "REJECTED"
      : "ERROR";

  console.log(JSON.stringify({
    user: __VU,
    status: response.status,
    result,
    message: response.body,
  }));

  check(response, {
    "Trả về trạng thái dự kiến": (r) =>
      r.status === 201 || r.status === 409,
  });
}
