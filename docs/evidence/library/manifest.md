# P1 - Digital Library Testing Evidence

## 1. Test information

- Test date: 2026-12-19 (UTC+7)
- Source commit: b6cc40873da90cf3bc5ea1ae520834901579e4d6
- Branch: feat/p1-library-new-ui
- Environment: Local development
- Database: MariaDB/MySQL
- Authentication: Clerk Development
- Storage: Supabase Storage
- Test method: Manual UI, API and database verification

## 2. Evidence manifest

| File | Description |
|---|---|
| 01-upload-form.png | PDF upload form and metadata |
| 02-upload-success.png | Successful document submission and HTTP 201 |
| 03-db-pending.png | Database state before approval |
| 04-pending-download-denied.png | Student download denied, HTTP 403 |
| 05-student-review-denied.png | Student review denied, HTTP 403 |
| 06-admin-approve-success.png | Admin approval, HTTP 200 |
| 07-db-approved.png | APPROVED database state |
| 08-search-title.png | Search by document title |
| 09-search-subject.png | Search by subject |
| 10-search-empty.png | Search without matching results |
| 11-document-detail.png | Document detail page |
| 12-download-success.png | PDF access after approval |
| 13-unauthenticated-download.png | Unauthenticated download test |
| 14-document-audit-log.png | Document lifecycle audit logs |
| source-commit.txt | Tested source commit |
| test-date.txt | Test preparation timestamp |
| test-results.csv | Test case results |

## 3. Incident during testing

The signed upload URL request initially returned HTTP 502
because Supabase reported DatabaseTimeout (544).

A subsequent request returned HTTP 200.
Document registration later returned HTTP 201.

## 4. Limitations

- Tests were performed in a development environment.
- Search covers document metadata, not full-text PDF content.
- The system supports PDF ingestion, not automated OCR.
- Copyright declaration and staff approval do not independently
  establish legal ownership of a document.
- Manual tests do not establish production performance.