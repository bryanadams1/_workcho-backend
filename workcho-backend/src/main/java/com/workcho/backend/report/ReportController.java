
package com.workcho.backend.report;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;
    private final ExcelReportService excelReportService;
    private final PdfReportService pdfReportService;

    public ReportController(
            ReportService reportService,
            ExcelReportService excelReportService,
            PdfReportService pdfReportService
    ) {
        this.reportService = reportService;
        this.excelReportService = excelReportService;
        this.pdfReportService = pdfReportService;
    }

    // ==========================================
    // GET WEEKLY REPORT AS JSON
    // ==========================================

    @GetMapping("/weekly/{menuId}")
    public ResponseEntity<ReportResponse> getWeeklyReport(
            @PathVariable Long menuId
    ) {
        return ResponseEntity.ok(
                reportService.generateWeeklyReport(menuId)
        );
    }

    // ==========================================
    // DOWNLOAD WEEKLY REPORT AS EXCEL
    // ==========================================

    @GetMapping("/weekly/{menuId}/excel")
    public ResponseEntity<byte[]> exportExcel(
            @PathVariable Long menuId
    ) {

        ReportResponse report =
                reportService.generateWeeklyReport(menuId);

        byte[] file =
                excelReportService.generateWeeklyExcel(report);

        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=workcho-weekly-report.xlsx"
                )
                .contentType(
                        MediaType.parseMediaType(
                                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        )
                )
                .body(file);
    }

    // ==========================================
    // DOWNLOAD WEEKLY REPORT AS PDF
    // ==========================================

    @GetMapping("/weekly/{menuId}/pdf")
    public ResponseEntity<byte[]> exportPdf(
            @PathVariable Long menuId
    ) {

        ReportResponse report =
                reportService.generateWeeklyReport(menuId);

        byte[] file =
                pdfReportService.generateWeeklyPdf(report);

        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=workcho-weekly-report.pdf"
                )
                .contentType(MediaType.APPLICATION_PDF)
                .body(file);
    }
}
