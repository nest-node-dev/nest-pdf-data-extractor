# nest-pdf-data-extractor

Upload a PDF form, pull structured data out of it with configurable coordinate templates, and download a summary report as PDF or Excel.

A template is a list of rectangles ("field boxes") on a page. Each box has a type (text, number or date) and an optional regex. When a PDF is uploaded, every text run on the page is positioned, matched against the boxes, normalised and stored together with a found/missing flag.

## Stack

- NestJS 11, TypeScript
- `pdfjs-dist` 3.11 (legacy CommonJS build, pinned) for text with x/y positions. Pure JavaScript, no native binaries and no poppler or other system tools. Version 3 is used because it loads with plain `require` in a CommonJS Nest app and under Jest; PDF script evaluation is disabled (`isEvalSupported: false`) for untrusted uploads
- TypeORM with the `sqljs` driver, persisted to `./data/app.sqlite`
- multer for uploads (PDF only, 10 MB limit), files kept in `./uploads`
- pdfkit for the PDF report, ExcelJS for the Excel report
- `@nestjs/swagger`, `@nestjs/config`, `class-validator`, `class-transformer`
- Jest

## Quick start

Requires Node 20 or newer (developed on Node 22).

```bash
npm install              # first step
cp .env.example .env     # optional, defaults work
npm run sample           # writes samples/sample-invoice.pdf
npm run start:dev
```

Swagger UI: http://localhost:3000/docs

On first start the app seeds a template called **Sample invoice** that matches the PDF from `npm run sample`, so you can try the whole flow without writing a template first.

## Flow

```
                  +--------------------+
  POST /templates | template            |   name + list of field boxes
  ----------------> {key,label,page,x,y,|   (x, y, width, height in points,
                  |  width,height,type, |    origin top-left)
                  |  regex?}            |
                  +----------+---------+
                             |
 POST /documents             v
 (pdf + templateId)   +------+--------+     +------------------+
 ------------------->| validate file  |---->| pdfjs-dist       |
                     | (mime, %PDF-,  |     | text runs per    |
                     |  10 MB)        |     | page with x/y    |
                     +----------------+     +--------+---------+
                                                     |
                                     +---------------v---------------+
                                     | for each field box:           |
                                     |  1. take runs whose centre is |
                                     |     inside the box            |
                                     |  2. join in reading order     |
                                     |  3. apply regex (optional)    |
                                     |  4. normalise text/number/date|
                                     |  5. status = found | missing  |
                                     +---------------+---------------+
                                                     |
                                       +-------------v------------+
                                       | store PDF in ./uploads   |
                                       | store record in sql.js   |
                                       +-------------+------------+
                                                     |
              +--------------------------------------+----------------+
              |                                      |                |
   GET /documents/:id               GET /documents/:id/report.pdf   GET /documents/:id/report.xlsx
   extracted data (JSON)            summary table + totals          summary sheet + fields sheet
```

## Template format

```json
{
  "name": "Sample invoice",
  "description": "optional",
  "fields": [
    { "key": "invoice_number", "label": "Invoice number", "page": 1,
      "x": 136, "y": 106, "width": 170, "height": 20, "type": "text" },
    { "key": "po_number", "label": "PO number", "page": 1,
      "x": 136, "y": 166, "width": 300, "height": 20, "type": "text",
      "regex": "PO-\\d+" },
    { "key": "line1_amount", "label": "Line 1 amount", "page": 1,
      "x": 476, "y": 256, "width": 80, "height": 20, "type": "number" },
    { "key": "total", "label": "Total due", "page": 1,
      "x": 476, "y": 406, "width": 80, "height": 20, "type": "number",
      "includeInTotals": false }
  ]
}
```

| Property          | Meaning |
|-------------------|---------|
| `key`             | Identifier, unique in the template (`[A-Za-z_][A-Za-z0-9_]*`) |
| `label`           | Display name used in reports |
| `page`            | Page number, starting at 1 |
| `x`, `y`          | Top-left corner of the box in PDF points (1 pt = 1/72 inch). The origin is the **top-left** of the page. A4 is about 595 x 842 pt |
| `width`, `height` | Box size in points |
| `type`            | `text`, `number` or `date` |
| `regex`           | Optional. Applied to the text found in the box. The first capture group is used if there is one, otherwise the whole match |
| `includeInTotals` | Optional, default `true`. Set to `false` for number fields that must not be added into the report total (for example a printed subtotal) |

How matching works:

- A text run belongs to a box when the **centre** of the run's bounding box is inside the box. Make boxes a little taller than the text.
- Several runs in one box are read top to bottom, then left to right, and joined with a space.
- Numbers: currency symbols and thousands separators are stripped. `$1,200.00`, `1.234,50`, `(45.10)` and `-12` all parse. Negative values are supported.
- Dates are returned as ISO `YYYY-MM-DD`. Supported inputs: `2024-03-15`, `15/03/2024`, `15.03.2024`, `March 15, 2024`, `15 Mar 2024`. Numeric `dd/mm/yyyy` is read day-first unless the second part cannot be a month (then it is `mm/dd/yyyy`).
- A field is `missing` when its box is empty, the page does not exist, the regex does not match or the value cannot be parsed. The record keeps a `note` with the reason and the `raw` text if any.

To find coordinates for your own form, open the PDF in any viewer that shows a cursor position in points, or run the sample extraction and inspect where the text lands.

## API

| Method | Path | Description |
|--------|------|-------------|
| POST   | `/templates` | Create a template |
| GET    | `/templates` | List templates |
| GET    | `/templates/:id` | Get a template |
| PUT    | `/templates/:id` | Update a template (send only what changes) |
| DELETE | `/templates/:id` | Delete a template (stored results are kept) |
| POST   | `/documents` | Multipart upload: `pdf` (file) + `templateId`; returns the extraction |
| GET    | `/documents` | List results |
| GET    | `/documents/:id` | Extracted data |
| GET    | `/documents/:id/report.pdf` | PDF summary report |
| GET    | `/documents/:id/report.xlsx` | Excel summary report |
| DELETE | `/documents/:id` | Delete a result and its stored PDF |

Errors: `400` for a wrong file type, invalid body or missing file, `404` unknown id, `409` duplicate template name, `413` file over the limit, `422` PDF that cannot be parsed.

## Try it with curl

```bash
# 1. find the seeded template id
curl -s http://localhost:3000/templates

# 2. upload the sample PDF (replace TEMPLATE_ID)
curl -s -X POST http://localhost:3000/documents \
  -F "pdf=@samples/sample-invoice.pdf;type=application/pdf" \
  -F "templateId=TEMPLATE_ID"

# 3. read the stored result (replace DOC_ID with the id from step 2)
curl -s http://localhost:3000/documents/DOC_ID

# 4. download the reports
curl -s -o report.pdf  http://localhost:3000/documents/DOC_ID/report.pdf
curl -s -o report.xlsx http://localhost:3000/documents/DOC_ID/report.xlsx
```

Create your own template:

```bash
curl -s -X POST http://localhost:3000/templates \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Delivery note",
    "fields": [
      { "key": "order_no", "label": "Order no", "page": 1,
        "x": 120, "y": 90, "width": 150, "height": 20, "type": "text" },
      { "key": "weight", "label": "Weight", "page": 1,
        "x": 400, "y": 90, "width": 80, "height": 20, "type": "number" }
    ]
  }'
```

On Windows PowerShell use `curl.exe` instead of `curl`.

### What the sample produces

`npm run sample` creates a one-page invoice. Extracting it with the seeded template gives:

| Field | Value |
|-------|-------|
| Invoice number | `INV-2024-0042` |
| Invoice date | `2024-03-15` (printed as `15/03/2024`) |
| Customer | `Acme Industries Ltd.` |
| PO number | `PO-77812` (regex over `PO-77812 / Project Atlas`) |
| Line 1 / 2 / 3 amount | `1200`, `240`, `160.5` |
| Subtotal / Tax / Total due | `1600.5`, `160.05`, `1760.55` |
| Approved by | missing (the box is deliberately empty) |

The report total is `1,600.50`: the sum of the three line amounts. Subtotal, tax and total are excluded with `includeInTotals: false` so nothing is counted twice.

## Configuration

Environment variables (see `.env.example`):

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP port |
| `DATABASE_PATH` | `./data/app.sqlite` | sql.js database file |
| `UPLOAD_DIR` | `./uploads` | Stored PDFs |
| `MAX_UPLOAD_MB` | `10` | Upload size limit |
| `SEED_SAMPLE_TEMPLATE` | `true` | Create the "Sample invoice" template on startup |

## Scripts

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Start with watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled app |
| `npm run sample` | Generate `samples/sample-invoice.pdf` |
| `npm test` | Run the Jest tests |

## Tests

`npm test` covers:

- number and date normalisation
- box matching on synthetic text items (centre rule, reading order, regex, totals, missing fields)
- the full path on a real PDF generated in the test with pdfkit: text positions from pdfjs, every field of the sample template, a moved box, a box over blank space, invalid input
- both report generators (PDF header check, Excel cells and total)

## Project layout

```
src/
  extraction/   pdfjs wrapper, box matching, normalisers, extraction service
  templates/    template entity, CRUD, seeder
  documents/    upload, extraction records, report endpoints
  reports/      PDF (pdfkit) and Excel (ExcelJS) generators
  samples/      sample invoice layout, shared by the script, seeder and tests
scripts/
  generate-sample.ts
```

## Limitations

- Text-based PDFs only. Scanned documents and images have no text layer, so every field comes back `missing`. There is no OCR.
- Templates are tied to a fixed layout. A form whose fields move between versions needs a separate template.
- Rotated pages are handled by pdfjs, but coordinates are always in the rotated (as displayed) page space.
- A text run that spans several boxes is assigned to the box that holds its centre. PDFs that merge a whole line into one run cannot be split by position.
- Authentication, rate limiting and virus scanning are not included.
- The database is an in-memory sql.js instance written to disk after every change. It is fine for a demo or small tool, not for concurrent heavy use.

## Future work

- OCR fallback for scanned PDFs (for example Tesseract on rendered pages) feeding the same box matcher
- A small UI to draw boxes on a page preview and save them as a template
- Template versioning and automatic template selection by document fingerprint
- Switching the TypeORM driver to PostgreSQL or SQLite on disk for larger volumes
