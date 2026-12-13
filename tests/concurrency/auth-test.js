
import http from "k6/http";

const tokens = JSON.parse(open("./users.json")).tokens;

export const options = {
  vus: 2,
  iterations: 2,
};

export default function () {
  const token = tokens[__VU - 1];

  const response = http.get(
    "http://localhost:3000/api/dev/auth-check",
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  console.log(JSON.stringify({
    user: __VU,
    status: response.status,
    authenticated: response.status === 200,
  }));
}
