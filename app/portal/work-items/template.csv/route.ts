import { workItemSheetCsv } from "@/lib/work-items/sheet-csv";

// The same for everyone, so it is prerendered at build time.
export const GET = () =>
  new Response(workItemSheetCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="work-items-template.csv"',
    },
  });
