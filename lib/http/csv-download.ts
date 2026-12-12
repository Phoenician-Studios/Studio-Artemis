type CsvDownload = { filename: string; csv: string };

// The sheet holds one client's list, so no shared cache may keep a copy.
// Filenames come from workItemSheetFilename, which only writes [a-z0-9-.].
export const csvDownloadResponse = ({ filename, csv }: CsvDownload) =>
  new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
