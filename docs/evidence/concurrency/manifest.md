# Concurrent Room Booking - Evidence Manifest

## Test Environment

- Verification date: 19/12/2026 (UTC+7)
- Environment: Local development
- Database: MariaDB/MySQL
- Authentication: Clerk Development
- Testing tool: Grafana k6 v2.4.0
- API: POST /api/rooms/[id]/book
- Source commit: e348b5b9cecc4dc61736f1d65b1df365d4d5b826
- Room: A101

## Run 01 - 20 Concurrent Requests

- Run ID: run-20261219-004021-20
- Booking date: 20/12/2026
- Booking period: 10:00-11:00 (UTC+7)
- HTTP requests: 20
- Unique request IDs: 20
- HTTP 201: 1
- Expected HTTP 409: 19
- Unexpected errors: 0
- DB before: 0
- DB after: 1
- k6 exit code: 0
- Result: PASS

### Evidence Files

- run-20261219-004021-20/requests.log
- run-20261219-004021-20/summary.json
- run-20261219-004021-20/db-before.png
- run-20261219-004021-20/db-after.png
- run-20261219-004021-20/k6-result1.png
- run-20261219-004021-20/k6-result2.png
- run-20261219-004021-20/source-commit.txt
- run-20261219-004021-20/run-date.txt
- run-20261219-004021-20/k6-exit-code.txt

## Run 02 - 50 Concurrent Requests

- Run ID: run-20261219-004842-50
- Booking date: 20/12/2026
- Booking period: 13:00-14:00 (UTC+7)
- HTTP requests: 50
- Unique request IDs: 50
- HTTP 201: 1
- Expected HTTP 409: 49
- Unexpected errors: 0
- DB before: 0
- DB after: 1
- k6 exit code: 0
- Result: PASS

### Evidence Files

- run-20261219-004842-50/requests.log
- run-20261219-004842-50/summary.json
- run-20261219-004842-50/db-before.png
- run-20261219-004842-50/db-after.png
- run-20261219-004842-50/k6-result1.png
- run-20261219-004842-50/k6-result2.png
- run-20261219-004842-50/source-commit.txt
- run-20261219-004842-50/run-date.txt
- run-20261219-004842-50/k6-exit-code.txt

## Test History

- test-history.csv

## Evidence Storage

All evidence files listed for the two new runs are intended
to be versioned under docs/evidence/concurrency.

Earlier run-01 and run-02 results remain in the local archive.
Their DB before/after evidence is unavailable.

## Security

Authentication tokens, session files and environment secrets
must not be committed.

## Limitations

The test results demonstrate booking conflict prevention
under the tested development scenarios.

Expected HTTP 409 responses are business conflicts,
not unexpected application errors.

These results do not establish production load capacity.

The recorded tests were executed locally and were not
executed by the CI workflow.