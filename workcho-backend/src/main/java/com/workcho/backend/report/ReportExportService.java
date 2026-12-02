
package com.workcho.backend.report;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ReportExportService {

    private final ReportService reportService;

    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy");

    public ReportExportService(ReportService reportService) {
        this.reportService = reportService;
    }

    // ==========================================
    // MAIN EXCEL EXPORT
    // ==========================================

    public byte[] exportExcel(Long menuId) throws IOException {

        ReportResponse report =
                reportService.generateWeeklyReport(menuId);

        try (
                Workbook workbook = new XSSFWorkbook();
                ByteArrayOutputStream output =
                        new ByteArrayOutputStream()
        ) {

            Styles styles = new Styles(workbook);

            createPayrollSheet(workbook, styles, report);

            createMealBreakdownSheet(workbook, styles, report);

            createWeeklyOverviewSheet(workbook, styles, report);

            workbook.setForceFormulaRecalculation(true);

            workbook.write(output);

            return output.toByteArray();
        }
    }

    // ==========================================
    // SHEET 1: PAYROLL SUMMARY
    // ==========================================

    private void createPayrollSheet(
            Workbook workbook,
            Styles styles,
            ReportResponse report
    ) {

        Sheet sheet = workbook.createSheet("Payroll Summary");

        createSheetTitle(
                sheet,
                styles,
                "WORKCHO - EMPLOYEE PAYROLL SUMMARY",
                report,
                7
        );

        Row note = sheet.createRow(3);
        note.createCell(0).setCellValue(
                "CONFIDENTIAL - FOR INTERNAL PAYROLL PROCESSING ONLY"
        );
        note.getCell(0).setCellStyle(styles.note);

        sheet.addMergedRegion(
                new CellRangeAddress(3, 3, 0, 6)
        );

        String[] headers = {
                "EMPLOYEE ID",
                "EMPLOYEE NAME",
                "DEPARTMENT",
                "EMAIL",
                "DAYS ORDERED",
                "DEBIT (GHS)",
                "ORDER STATUS"
        };

        createTableHeader(sheet, 5, headers, styles);

        List<ReportResponse.EmployeeOrderReport> employees =
                report.employeeOrders().stream()
                        .sorted(
                                Comparator.comparing(
                                        ReportResponse.EmployeeOrderReport::employeeId,
                                        String.CASE_INSENSITIVE_ORDER
                                )
                        )
                        .toList();

        int rowIndex = 6;

        BigDecimal totalDebit = BigDecimal.ZERO;
        int totalDays = 0;

        for (var employee : employees) {

            Row row = sheet.createRow(rowIndex);

            createTextCell(
                    row,
                    0,
                    employee.employeeId(),
                    styles,
                    rowIndex
            );

            createTextCell(
                    row,
                    1,
                    employee.employeeName(),
                    styles,
                    rowIndex
            );

            createTextCell(
                    row,
                    2,
                    employee.department(),
                    styles,
                    rowIndex
            );

            createTextCell(
                    row,
                    3,
                    employee.email(),
                    styles,
                    rowIndex
            );

            createNumberCell(
                    row,
                    4,
                    employee.daysOrdered(),
                    styles,
                    rowIndex
            );

            createMoneyCell(
                    row,
                    5,
                    employee.totalDebit(),
                    styles,
                    rowIndex
            );

            createTextCell(
                    row,
                    6,
                    employee.status(),
                    styles,
                    rowIndex
            );

            totalDebit = totalDebit.add(
                    safeAmount(employee.totalDebit())
            );

            totalDays += employee.daysOrdered();

            rowIndex++;
        }

        if (employees.isEmpty()) {
            Row row = sheet.createRow(rowIndex);
            row.createCell(0).setCellValue(
                    "No submitted employee orders."
            );
            row.getCell(0).setCellStyle(styles.note);

            sheet.addMergedRegion(
                    new CellRangeAddress(
                            rowIndex,
                            rowIndex,
                            0,
                            6
                    )
            );

            rowIndex++;
        }

        Row totalRow = sheet.createRow(rowIndex + 1);

        createTextCell(
                totalRow,
                0,
                "TOTAL",
                styles,
                rowIndex
        );

        createTextCell(
                totalRow,
                1,
                employees.size() + " employee(s)",
                styles,
                rowIndex
        );

        createTextCell(
                totalRow,
                2,
                "",
                styles,
                rowIndex
        );

        createTextCell(
                totalRow,
                3,
                "",
                styles,
                rowIndex
        );

        Cell daysCell = totalRow.createCell(4);
        daysCell.setCellValue(totalDays);
        daysCell.setCellStyle(styles.totalNumber);

        Cell debitCell = totalRow.createCell(5);
        debitCell.setCellValue(totalDebit.doubleValue());
        debitCell.setCellStyle(styles.totalMoney);

        createTextCell(
                totalRow,
                6,
                "",
                styles,
                rowIndex
        );

        if (!employees.isEmpty()) {
            sheet.setAutoFilter(
                    new CellRangeAddress(
                            5,
                            rowIndex - 1,
                            0,
                            6
                    )
            );
        }

        sheet.createFreezePane(0, 6);

        finishSheet(
                sheet,
                new int[]{18, 26, 22, 32, 16, 18, 18},
                true
        );
    }

    // ==========================================
    // SHEET 2: DAILY MEAL BREAKDOWN
    // ==========================================

    private void createMealBreakdownSheet(
            Workbook workbook,
            Styles styles,
            ReportResponse report
    ) {

        Sheet sheet = workbook.createSheet("Daily Meal Breakdown");

        createSheetTitle(
                sheet,
                styles,
                "WORKCHO - DAILY MEAL BREAKDOWN",
                report,
                4
        );

        Row note = sheet.createRow(3);

        note.createCell(0).setCellValue(
                "MEAL QUANTITIES REPRESENT THE NUMBER OF EMPLOYEE SELECTIONS."
        );

        note.getCell(0).setCellStyle(styles.note);

        sheet.addMergedRegion(
                new CellRangeAddress(3, 3, 0, 4)
        );

        String[] headers = {
                "DATE",
                "DAY",
                "MEAL",
                "QUANTITY",
                "SELECTED BY"
        };

        createTableHeader(sheet, 5, headers, styles);

        int rowIndex = 6;

        LocalDate weekStart = report.weekStart();

        if (weekStart != null) {

            for (int i = 0; i < 5; i++) {

                LocalDate date = weekStart.plusDays(i);

                List<ReportResponse.DailyMealReport> meals =
                        report.dailyMealCounts().stream()
                                .filter(meal ->
                                        meal.menuDate().equals(date)
                                )
                                .sorted(
                                        Comparator.comparing(
                                                ReportResponse.DailyMealReport::mealName,
                                                String.CASE_INSENSITIVE_ORDER
                                        )
                                )
                                .toList();

                if (meals.isEmpty()) {

                    Row row = sheet.createRow(rowIndex);

                    createTextCell(
                            row, 0, formatDate(date), styles, rowIndex
                    );

                    createTextCell(
                            row, 1, date.getDayOfWeek().name(),
                            styles, rowIndex
                    );

                    createTextCell(
                            row, 2, "No orders", styles, rowIndex
                    );

                    createNumberCell(
                            row, 3, 0, styles, rowIndex
                    );

                    createTextCell(
                            row, 4, "-", styles, rowIndex
                    );

                    rowIndex++;

                } else {

                    for (var meal : meals) {

                        Row row = sheet.createRow(rowIndex);

                        createTextCell(
                                row, 0, formatDate(date),
                                styles, rowIndex
                        );

                        createTextCell(
                                row, 1, meal.day().name(),
                                styles, rowIndex
                        );

                        createTextCell(
                                row, 2, meal.mealName(),
                                styles, rowIndex
                        );

                        createNumberCell(
                                row, 3, meal.quantity(),
                                styles, rowIndex
                        );

                        String selectedBy =
                                meal.selectedBy() == null
                                        || meal.selectedBy().isEmpty()
                                        ? "-"
                                        : String.join(
                                        ", ",
                                        meal.selectedBy()
                                );

                        createTextCell(
                                row, 4, selectedBy,
                                styles, rowIndex
                        );

                        rowIndex++;
                    }
                }
            }
        }

        sheet.setAutoFilter(
                new CellRangeAddress(
                        5,
                        rowIndex - 1,
                        0,
                        4
                )
        );

        sheet.createFreezePane(0, 6);

        finishSheet(
                sheet,
                new int[]{18, 16, 38, 15, 35},
                true
        );
    }

    // ==========================================
    // SHEET 3: WEEKLY OVERVIEW
    // ==========================================

    private void createWeeklyOverviewSheet(
            Workbook workbook,
            Styles styles,
            ReportResponse report
    ) {

        Sheet sheet = workbook.createSheet("Weekly Overview");

        createSheetTitle(
                sheet,
                styles,
                "WORKCHO - WEEKLY MANAGEMENT OVERVIEW",
                report,
                3
        );

        Row section = sheet.createRow(5);

        section.createCell(0).setCellValue("WEEKLY PERFORMANCE");
        section.getCell(0).setCellStyle(styles.section);

        sheet.addMergedRegion(
                new CellRangeAddress(5, 5, 0, 3)
        );

        String[] metricHeaders = {
                "METRIC",
                "VALUE",
                "DESCRIPTION",
                "PERIOD"
        };

        createTableHeader(sheet, 6, metricHeaders, styles);

        addOverviewRow(
                sheet,
                7,
                "Total Orders",
                report.totalOrders(),
                "Number of submitted or locked employee orders",
                report,
                styles
        );

        addOverviewRow(
                sheet,
                8,
                "Total Meals",
                report.totalMeals(),
                "Total number of selected meal portions",
                report,
                styles
        );

        Row debitRow = sheet.createRow(9);

        createTextCell(
                debitRow,
                0,
                "Total Employee Debit",
                styles,
                9
        );

        Cell debitCell = debitRow.createCell(1);

        debitCell.setCellValue(
                safeAmount(report.totalDebit()).doubleValue()
        );

        debitCell.setCellStyle(styles.money);

        createTextCell(
                debitRow,
                2,
                "Combined weekly payroll deduction",
                styles,
                9
        );

        createTextCell(
                debitRow,
                3,
                formatPeriod(report),
                styles,
                9
        );

        Row dailySection = sheet.createRow(12);

        dailySection.createCell(0).setCellValue(
                "DAILY MEAL TOTALS"
        );

        dailySection.getCell(0).setCellStyle(styles.section);

        sheet.addMergedRegion(
                new CellRangeAddress(12, 12, 0, 3)
        );

        createTableHeader(
                sheet,
                13,
                new String[]{
                        "DATE",
                        "DAY",
                        "TOTAL MEALS",
                        "STATUS"
                },
                styles
        );

        LocalDate weekStart = report.weekStart();

        int rowIndex = 14;

        if (weekStart != null) {

            for (int i = 0; i < 5; i++) {

                LocalDate date = weekStart.plusDays(i);

                int dailyTotal = report.dailyMealCounts()
                        .stream()
                        .filter(meal ->
                                meal.menuDate().equals(date)
                        )
                        .mapToInt(
                                ReportResponse.DailyMealReport::quantity
                        )
                        .sum();

                Row row = sheet.createRow(rowIndex);

                createTextCell(
                        row, 0, formatDate(date), styles, rowIndex
                );

                createTextCell(
                        row, 1, date.getDayOfWeek().name(),
                        styles, rowIndex
                );

                createNumberCell(
                        row, 2, dailyTotal, styles, rowIndex
                );

                createTextCell(
                        row,
                        3,
                        dailyTotal == 0 ? "NO ORDERS" : "ORDERS RECEIVED",
                        styles,
                        rowIndex
                );

                rowIndex++;
            }
        }

        Row finalRow = sheet.createRow(rowIndex + 1);

        finalRow.createCell(0).setCellValue(
                "TOTAL WEEKLY MEALS"
        );

        finalRow.getCell(0).setCellStyle(styles.total);

        Cell finalMeals = finalRow.createCell(2);
        finalMeals.setCellValue(report.totalMeals());
        finalMeals.setCellStyle(styles.totalNumber);

        finishSheet(
                sheet,
                new int[]{25, 20, 48, 28},
                false
        );
    }

    // ==========================================
    // COMMON SHEET FORMATTING
    // ==========================================

    private void createSheetTitle(
            Sheet sheet,
            Styles styles,
            String title,
            ReportResponse report,
            int lastColumn
    ) {

        Row titleRow = sheet.createRow(0);
        titleRow.setHeightInPoints(32);

        Cell titleCell = titleRow.createCell(0);
        titleCell.setCellValue(title);
        titleCell.setCellStyle(styles.title);

        sheet.addMergedRegion(
                new CellRangeAddress(
                        0,
                        0,
                        0,
                        lastColumn
                )
        );

        Row subtitle = sheet.createRow(1);

        Cell subtitleCell = subtitle.createCell(0);

        subtitleCell.setCellValue(
                "REPORTING PERIOD: " + formatPeriod(report)
        );

        subtitleCell.setCellStyle(styles.subtitle);

        sheet.addMergedRegion(
                new CellRangeAddress(
                        1,
                        1,
                        0,
                        lastColumn
                )
        );

        Row reference = sheet.createRow(2);

        Cell referenceCell = reference.createCell(0);

        referenceCell.setCellValue(
                "REPORT REFERENCE: WC-WEEK-" + report.menuId()
        );

        referenceCell.setCellStyle(styles.subtitle);

        sheet.addMergedRegion(
                new CellRangeAddress(
                        2,
                        2,
                        0,
                        lastColumn
                )
        );
    }

    private void createTableHeader(
            Sheet sheet,
            int rowIndex,
            String[] headers,
            Styles styles
    ) {

        Row header = sheet.createRow(rowIndex);
        header.setHeightInPoints(25);

        for (int i = 0; i < headers.length; i++) {

            Cell cell = header.createCell(i);

            cell.setCellValue(headers[i]);
            cell.setCellStyle(styles.header);
        }
    }

    private void addOverviewRow(
            Sheet sheet,
            int rowIndex,
            String metric,
            int value,
            String description,
            ReportResponse report,
            Styles styles
    ) {

        Row row = sheet.createRow(rowIndex);

        createTextCell(
                row, 0, metric, styles, rowIndex
        );

        createNumberCell(
                row, 1, value, styles, rowIndex
        );

        createTextCell(
                row, 2, description, styles, rowIndex
        );

        createTextCell(
                row, 3, formatPeriod(report), styles, rowIndex
        );
    }

    private void createTextCell(
            Row row,
            int column,
            String value,
            Styles styles,
            int rowIndex
    ) {

        Cell cell = row.createCell(column);

        cell.setCellValue(
                value == null ? "" : value
        );

        cell.setCellStyle(
                rowIndex % 2 == 0
                        ? styles.textAlternate
                        : styles.text
        );
    }

    private void createNumberCell(
            Row row,
            int column,
            int value,
            Styles styles,
            int rowIndex
    ) {

        Cell cell = row.createCell(column);
        cell.setCellValue(value);

        cell.setCellStyle(
                rowIndex % 2 == 0
                        ? styles.numberAlternate
                        : styles.number
        );
    }

    private void createMoneyCell(
            Row row,
            int column,
            BigDecimal value,
            Styles styles,
            int rowIndex
    ) {

        Cell cell = row.createCell(column);

        cell.setCellValue(
                safeAmount(value).doubleValue()
        );

        cell.setCellStyle(
                rowIndex % 2 == 0
                        ? styles.moneyAlternate
                        : styles.money
        );
    }

    private void finishSheet(
            Sheet sheet,
            int[] widths,
            boolean landscape
    ) {

        for (int i = 0; i < widths.length; i++) {

            sheet.setColumnWidth(
                    i,
                    Math.min(widths[i] * 256, 255 * 256)
            );
        }

        sheet.setDisplayGridlines(false);

        sheet.setFitToPage(true);

        PrintSetup printSetup = sheet.getPrintSetup();

        printSetup.setLandscape(landscape);
        printSetup.setFitWidth((short) 1);
        printSetup.setFitHeight((short) 0);
        printSetup.setPaperSize(PrintSetup.A4_PAPERSIZE);

        sheet.setAutobreaks(true);

        sheet.setMargin(
                Sheet.LeftMargin,
                0.3
        );

        sheet.setMargin(
                Sheet.RightMargin,
                0.3
        );

        sheet.setMargin(
                Sheet.TopMargin,
                0.5
        );

        sheet.setMargin(
                Sheet.BottomMargin,
                0.5
        );

        sheet.getHeader().setCenter(
                "&BWORKCHO - CONFIDENTIAL"
        );

        sheet.getFooter().setLeft(
                "Internal Payroll Document"
        );

        sheet.getFooter().setRight(
                "Page &P of &N"
        );

        sheet.setRepeatingRows(
                new CellRangeAddress(5, 5, -1, -1)
        );
    }

    // ==========================================
    // HELPERS
    // ==========================================

    private String formatDate(LocalDate date) {

        return date == null
                ? "N/A"
                : date.format(DATE_FORMAT);
    }

    private String formatPeriod(ReportResponse report) {

        return formatDate(report.weekStart())
                + " - "
                + formatDate(report.weekEnd());
    }

    private BigDecimal safeAmount(BigDecimal amount) {

        return amount == null
                ? BigDecimal.ZERO
                : amount;
    }

    // ==========================================
    // EXCEL STYLES
    // ==========================================

    private static class Styles {

        private final CellStyle title;
        private final CellStyle subtitle;
        private final CellStyle note;
        private final CellStyle section;
        private final CellStyle header;
        private final CellStyle text;
        private final CellStyle textAlternate;
        private final CellStyle number;
        private final CellStyle numberAlternate;
        private final CellStyle money;
        private final CellStyle moneyAlternate;
        private final CellStyle total;
        private final CellStyle totalNumber;
        private final CellStyle totalMoney;

        private Styles(Workbook workbook) {

            Font titleFont = workbook.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 17);
            titleFont.setColor(IndexedColors.WHITE.getIndex());

            Font subtitleFont = workbook.createFont();
            subtitleFont.setFontHeightInPoints((short) 10);
            subtitleFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());

            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setFontHeightInPoints((short) 10);
            headerFont.setColor(IndexedColors.WHITE.getIndex());

            Font sectionFont = workbook.createFont();
            sectionFont.setBold(true);
            sectionFont.setFontHeightInPoints((short) 11);
            sectionFont.setColor(IndexedColors.WHITE.getIndex());

            Font bodyFont = workbook.createFont();
            bodyFont.setFontHeightInPoints((short) 10);
            bodyFont.setColor(IndexedColors.GREY_80_PERCENT.getIndex());

            Font noteFont = workbook.createFont();
            noteFont.setItalic(true);
            noteFont.setFontHeightInPoints((short) 9);
            noteFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());

            Font totalFont = workbook.createFont();
            totalFont.setBold(true);
            totalFont.setFontHeightInPoints((short) 10);
            totalFont.setColor(IndexedColors.WHITE.getIndex());

            title = workbook.createCellStyle();
            title.setFont(titleFont);
            title.setFillForegroundColor(
                    IndexedColors.DARK_BLUE.getIndex()
            );
            title.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            title.setVerticalAlignment(VerticalAlignment.CENTER);

            subtitle = workbook.createCellStyle();
            subtitle.setFont(subtitleFont);
            subtitle.setVerticalAlignment(VerticalAlignment.CENTER);

            note = workbook.createCellStyle();
            note.setFont(noteFont);
            note.setVerticalAlignment(VerticalAlignment.CENTER);

            section = workbook.createCellStyle();
            section.setFont(sectionFont);
            section.setFillForegroundColor(
                    IndexedColors.DARK_BLUE.getIndex()
            );
            section.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            section.setVerticalAlignment(VerticalAlignment.CENTER);

            header = workbook.createCellStyle();
            header.setFont(headerFont);
            header.setFillForegroundColor(
                    IndexedColors.BLUE_GREY.getIndex()
            );
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            header.setAlignment(HorizontalAlignment.CENTER);
            header.setVerticalAlignment(VerticalAlignment.CENTER);
            header.setWrapText(true);

            text = createBodyStyle(
                    workbook,
                    bodyFont,
                    IndexedColors.WHITE.getIndex()
            );

            textAlternate = createBodyStyle(
                    workbook,
                    bodyFont,
                    IndexedColors.GREY_25_PERCENT.getIndex()
            );

            number = createBodyStyle(
                    workbook,
                    bodyFont,
                    IndexedColors.WHITE.getIndex()
            );

            numberAlternate = createBodyStyle(
                    workbook,
                    bodyFont,
                    IndexedColors.GREY_25_PERCENT.getIndex()
            );

            number.setAlignment(HorizontalAlignment.CENTER);
            numberAlternate.setAlignment(HorizontalAlignment.CENTER);

            money = createBodyStyle(
                    workbook,
                    bodyFont,
                    IndexedColors.WHITE.getIndex()
            );

            moneyAlternate = createBodyStyle(
                    workbook,
                    bodyFont,
                    IndexedColors.GREY_25_PERCENT.getIndex()
            );

            money.setAlignment(HorizontalAlignment.RIGHT);
            moneyAlternate.setAlignment(HorizontalAlignment.RIGHT);

            DataFormat format = workbook.createDataFormat();

            money.setDataFormat(
                    format.getFormat("\"GHS \"#,##0.00")
            );

            moneyAlternate.setDataFormat(
                    format.getFormat("\"GHS \"#,##0.00")
            );

            total = workbook.createCellStyle();
            total.setFont(totalFont);
            total.setFillForegroundColor(
                    IndexedColors.DARK_BLUE.getIndex()
            );
            total.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            total.setVerticalAlignment(VerticalAlignment.CENTER);

            totalNumber = workbook.createCellStyle();
            totalNumber.cloneStyleFrom(total);
            totalNumber.setAlignment(HorizontalAlignment.CENTER);

            totalMoney = workbook.createCellStyle();
            totalMoney.cloneStyleFrom(total);
            totalMoney.setAlignment(HorizontalAlignment.RIGHT);
            totalMoney.setDataFormat(
                    format.getFormat("\"GHS \"#,##0.00")
            );
        }

        private CellStyle createBodyStyle(
                Workbook workbook,
                Font font,
                short background
        ) {

            CellStyle style = workbook.createCellStyle();

            style.setFont(font);
            style.setFillForegroundColor(background);
            style.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            style.setBorderBottom(BorderStyle.THIN);
            style.setBottomBorderColor(
                    IndexedColors.GREY_25_PERCENT.getIndex()
            );

            style.setVerticalAlignment(VerticalAlignment.CENTER);
            style.setWrapText(true);

            return style;
        }
    }
}
