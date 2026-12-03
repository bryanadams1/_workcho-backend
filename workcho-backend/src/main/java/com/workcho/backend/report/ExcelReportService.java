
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
public class ExcelReportService {

    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy");

    private static final String CURRENCY_FORMAT =
            "\"GHS \"#,##0.00";

    public byte[] generateWeeklyExcel(ReportResponse report) {

        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {

            Styles styles = new Styles(workbook);

            createPayrollSheet(workbook, report, styles);
            createMealBreakdownSheet(workbook, report, styles);
            createOverviewSheet(workbook, report, styles);

            workbook.write(output);

            return output.toByteArray();

        } catch (IOException exception) {
            throw new RuntimeException(
                    "Failed to generate Excel report", exception
            );
        }
    }

    // ==================================================
    // 1. PAYROLL SUMMARY
    // ==================================================

    private void createPayrollSheet(
            Workbook workbook,
            ReportResponse report,
            Styles styles
    ) {

        Sheet sheet = workbook.createSheet("Payroll Summary");

        createTitle(
                sheet,
                "WORKCHO | WEEKLY PAYROLL SUMMARY",
                report,
                styles
        );

        Row subtitle = sheet.createRow(3);
        subtitle.createCell(0).setCellValue(
                "Employee meal deductions for the selected week"
        );
        subtitle.getCell(0).setCellStyle(styles.subtitle);

        String[] headers = {
                "Employee ID",
                "Employee Name",
                "Department",
                "Email Address",
                "Days Ordered",
                "Deduction (GHS)",
                "Order Status"
        };

        createHeader(sheet, 5, headers, styles);

        List<ReportResponse.EmployeeOrderReport> employees =
                report.employeeOrders() == null
                        ? List.of()
                        : report.employeeOrders().stream()
                        .sorted(Comparator.comparing(
                                ReportResponse.EmployeeOrderReport::employeeId,
                                Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)
                        ))
                        .toList();

        int rowIndex = 6;
        int totalDays = 0;
        BigDecimal totalDebit = BigDecimal.ZERO;

        for (ReportResponse.EmployeeOrderReport employee : employees) {

            Row row = sheet.createRow(rowIndex);

            createTextCell(row, 0, employee.employeeId(),
                    styles.body(rowIndex));

            createTextCell(row, 1, employee.employeeName(),
                    styles.body(rowIndex));

            createTextCell(row, 2, employee.department(),
                    styles.body(rowIndex));

            createTextCell(row, 3, employee.email(),
                    styles.body(rowIndex));

            createNumberCell(row, 4, employee.daysOrdered(),
                    styles.body(rowIndex));

            createCurrencyCell(row, 5, employee.totalDebit(),
                    styles.currency(rowIndex));

            createTextCell(row, 6, employee.status(),
                    styles.body(rowIndex));

            if (employee.totalDebit() != null) {
                totalDebit = totalDebit.add(employee.totalDebit());
            }

            totalDays += employee.daysOrdered();
            rowIndex++;
        }

        Row totalRow = sheet.createRow(rowIndex + 1);

        createTextCell(totalRow, 0, "TOTAL", styles.total);
        createTextCell(totalRow, 1, "", styles.total);
        createTextCell(totalRow, 2, "", styles.total);
        createTextCell(totalRow, 3, "", styles.total);

        createNumberCell(totalRow, 4, totalDays, styles.total);

        createCurrencyCell(
                totalRow, 5, totalDebit, styles.totalCurrency
        );

        createTextCell(totalRow, 6, "", styles.total);

        sheet.setAutoFilter(
                new CellRangeAddress(
                        5, Math.max(5, rowIndex - 1), 0, 6
                )
        );

        sheet.createFreezePane(0, 6);

        setColumnWidths(sheet, 16, 27, 22, 34, 15, 22, 18);

        configurePrint(sheet);
    }

    // ==================================================
    // 2. DAILY MEAL BREAKDOWN
    // ==================================================

    private void createMealBreakdownSheet(
            Workbook workbook,
            ReportResponse report,
            Styles styles
    ) {

        Sheet sheet = workbook.createSheet("Daily Meal Breakdown");

        createTitle(
                sheet,
                "WORKCHO | DAILY MEAL REQUIREMENTS",
                report,
                styles
        );

        Row subtitle = sheet.createRow(3);
        subtitle.createCell(0).setCellValue(
                "Meal quantities based on submitted and locked employee orders"
        );
        subtitle.getCell(0).setCellStyle(styles.subtitle);

        String[] headers = {
                "Date",
                "Weekday",
                "Meal Description",
                "Quantity Required"
        };

        createHeader(sheet, 5, headers, styles);

        Map<LocalDate, List<ReportResponse.DailyMealReport>> mealsByDate =
                report.dailyMealCounts() == null
                        ? Map.of()
                        : report.dailyMealCounts().stream()
                        .collect(Collectors.groupingBy(
                                ReportResponse.DailyMealReport::menuDate
                        ));

        int rowIndex = 6;
        int grandTotal = 0;

        for (int day = 0; day < 5; day++) {

            LocalDate date = report.weekStart().plusDays(day);

            List<ReportResponse.DailyMealReport> dailyMeals =
                    mealsByDate.getOrDefault(date, List.of())
                            .stream()
                            .sorted(Comparator.comparing(
                                    ReportResponse.DailyMealReport::mealName,
                                    Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)
                            ))
                            .toList();

            if (dailyMeals.isEmpty()) {

                Row row = sheet.createRow(rowIndex);

                createTextCell(
                        row, 0, date.format(DATE_FORMAT),
                        styles.body(rowIndex)
                );

                createTextCell(
                        row, 1, date.getDayOfWeek().toString(),
                        styles.body(rowIndex)
                );

                createTextCell(
                        row, 2, "No orders",
                        styles.body(rowIndex)
                );

                createNumberCell(
                        row, 3, 0,
                        styles.body(rowIndex)
                );

                rowIndex++;

            } else {

                for (ReportResponse.DailyMealReport meal : dailyMeals) {

                    Row row = sheet.createRow(rowIndex);

                    createTextCell(
                            row, 0, meal.menuDate().format(DATE_FORMAT),
                            styles.body(rowIndex)
                    );

                    createTextCell(
                            row, 1, meal.day().toString(),
                            styles.body(rowIndex)
                    );

                    createTextCell(
                            row, 2, meal.mealName(),
                            styles.body(rowIndex)
                    );

                    createNumberCell(
                            row, 3, meal.quantity(),
                            styles.body(rowIndex)
                    );

                    grandTotal += meal.quantity();
                    rowIndex++;
                }
            }
        }

        Row totalRow = sheet.createRow(rowIndex + 1);

        createTextCell(totalRow, 0, "TOTAL MEALS", styles.total);
        createTextCell(totalRow, 1, "", styles.total);
        createTextCell(totalRow, 2, "", styles.total);
        createNumberCell(totalRow, 3, grandTotal, styles.total);

        sheet.setAutoFilter(
                new CellRangeAddress(
                        5, Math.max(5, rowIndex - 1), 0, 3
                )
        );

        sheet.createFreezePane(0, 6);

        setColumnWidths(sheet, 20, 20, 44, 22);

        configurePrint(sheet);
    }

    // ==================================================
    // 3. WEEKLY OVERVIEW
    // ==================================================

    private void createOverviewSheet(
            Workbook workbook,
            ReportResponse report,
            Styles styles
    ) {

        Sheet sheet = workbook.createSheet("Weekly Overview");

        createTitle(
                sheet,
                "WORKCHO | WEEKLY MANAGEMENT REPORT",
                report,
                styles
        );

        createSectionTitle(
                sheet, 4, "WEEKLY PERFORMANCE", styles
        );

        createMetric(
                sheet, 6, "TOTAL ORDERS",
                report.totalOrders(), styles
        );

        createMetric(
                sheet, 8, "TOTAL MEALS",
                report.totalMeals(), styles
        );

        Row debitLabel = sheet.createRow(10);
        debitLabel.createCell(0).setCellValue(
                "TOTAL EMPLOYEE DEBIT"
        );
        debitLabel.getCell(0).setCellStyle(styles.metricLabel);

        Row debitValue = sheet.createRow(11);
        debitValue.createCell(0).setCellValue(
                report.totalDebit() == null
                        ? 0.0
                        : report.totalDebit().doubleValue()
        );
        debitValue.getCell(0).setCellStyle(styles.metricCurrency);

        createSectionTitle(
                sheet, 14, "DAILY ORDER SUMMARY", styles
        );

        String[] headers = {
                "Date",
                "Weekday",
                "Meals Ordered"
        };

        createHeader(sheet, 16, headers, styles);

        Map<LocalDate, Integer> dailyTotals =
                report.dailyMealCounts() == null
                        ? Map.of()
                        : report.dailyMealCounts().stream()
                        .collect(Collectors.groupingBy(
                                ReportResponse.DailyMealReport::menuDate,
                                Collectors.summingInt(
                                        ReportResponse.DailyMealReport::quantity
                                )
                        ));

        int rowIndex = 17;
        int weeklyTotal = 0;

        for (int day = 0; day < 5; day++) {

            LocalDate date = report.weekStart().plusDays(day);
            int quantity = dailyTotals.getOrDefault(date, 0);

            Row row = sheet.createRow(rowIndex);

            createTextCell(
                    row, 0, date.format(DATE_FORMAT),
                    styles.body(rowIndex)
            );

            createTextCell(
                    row, 1, date.getDayOfWeek().toString(),
                    styles.body(rowIndex)
            );

            createNumberCell(
                    row, 2, quantity,
                    styles.body(rowIndex)
            );

            weeklyTotal += quantity;
            rowIndex++;
        }

        Row totalRow = sheet.createRow(rowIndex + 1);

        createTextCell(totalRow, 0, "WEEKLY TOTAL", styles.total);
        createTextCell(totalRow, 1, "", styles.total);
        createNumberCell(totalRow, 2, weeklyTotal, styles.total);

        setColumnWidths(sheet, 28, 24, 25);

        configurePrint(sheet);
    }

    // ==================================================
    // COMMON LAYOUT HELPERS
    // ==================================================

    private void createTitle(
            Sheet sheet,
            String title,
            ReportResponse report,
            Styles styles
    ) {

        Row titleRow = sheet.createRow(0);
        titleRow.setHeightInPoints(34);

        Cell titleCell = titleRow.createCell(0);
        titleCell.setCellValue(title);
        titleCell.setCellStyle(styles.title);

        sheet.addMergedRegion(
                new CellRangeAddress(0, 0, 0, 6)
        );

        Row weekRow = sheet.createRow(1);

        Cell weekCell = weekRow.createCell(0);

        weekCell.setCellValue(
                "Reporting Period: "
                        + report.weekStart().format(DATE_FORMAT)
                        + " - "
                        + report.weekEnd().format(DATE_FORMAT)
        );

        weekCell.setCellStyle(styles.subtitle);

        sheet.addMergedRegion(
                new CellRangeAddress(1, 1, 0, 6)
        );
    }

    private void createHeader(
            Sheet sheet,
            int rowIndex,
            String[] headers,
            Styles styles
    ) {

        Row row = sheet.createRow(rowIndex);
        row.setHeightInPoints(27);

        for (int i = 0; i < headers.length; i++) {

            Cell cell = row.createCell(i);
            cell.setCellValue(headers[i]);
            cell.setCellStyle(styles.header);
        }
    }

    private void createSectionTitle(
            Sheet sheet,
            int rowIndex,
            String title,
            Styles styles
    ) {

        Row row = sheet.createRow(rowIndex);

        Cell cell = row.createCell(0);
        cell.setCellValue(title);
        cell.setCellStyle(styles.section);

        sheet.addMergedRegion(
                new CellRangeAddress(rowIndex, rowIndex, 0, 2)
        );
    }

    private void createMetric(
            Sheet sheet,
            int rowIndex,
            String label,
            int value,
            Styles styles
    ) {

        Row labelRow = sheet.createRow(rowIndex);
        Cell labelCell = labelRow.createCell(0);
        labelCell.setCellValue(label);
        labelCell.setCellStyle(styles.metricLabel);

        Row valueRow = sheet.createRow(rowIndex + 1);
        Cell valueCell = valueRow.createCell(0);
        valueCell.setCellValue(value);
        valueCell.setCellStyle(styles.metricValue);
    }

    private void createTextCell(
            Row row,
            int column,
            String value,
            CellStyle style
    ) {

        Cell cell = row.createCell(column);
        cell.setCellValue(value == null ? "" : value);
        cell.setCellStyle(style);
    }

    private void createNumberCell(
            Row row,
            int column,
            int value,
            CellStyle style
    ) {

        Cell cell = row.createCell(column);
        cell.setCellValue(value);
        cell.setCellStyle(style);
    }

    private void createCurrencyCell(
            Row row,
            int column,
            BigDecimal value,
            CellStyle style
    ) {

        Cell cell = row.createCell(column);

        cell.setCellValue(
                value == null ? 0.0 : value.doubleValue()
        );

        cell.setCellStyle(style);
    }

    private void setColumnWidths(
            Sheet sheet,
            int... widths
    ) {

        for (int i = 0; i < widths.length; i++) {
            sheet.setColumnWidth(i, widths[i] * 256);
        }
    }

    private void configurePrint(Sheet sheet) {

        sheet.setDisplayGridlines(false);

        PrintSetup printSetup = sheet.getPrintSetup();

        printSetup.setLandscape(true);
        printSetup.setFitWidth((short) 1);
        printSetup.setFitHeight((short) 0);

        sheet.setFitToPage(true);

        sheet.setMargin(Sheet.LeftMargin, 0.35);
        sheet.setMargin(Sheet.RightMargin, 0.35);
        sheet.setMargin(Sheet.TopMargin, 0.5);
        sheet.setMargin(Sheet.BottomMargin, 0.5);
    }

    // ==================================================
    // PROFESSIONAL EXCEL STYLES
    // ==================================================

    private static class Styles {

        private final Workbook workbook;

        private final CellStyle title;
        private final CellStyle subtitle;
        private final CellStyle header;
        private final CellStyle section;
        private final CellStyle metricLabel;
        private final CellStyle metricValue;
        private final CellStyle metricCurrency;
        private final CellStyle total;
        private final CellStyle totalCurrency;

        private Styles(Workbook workbook) {

            this.workbook = workbook;

            // Main title: white background, navy text
            Font titleFont = workbook.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 17);
            titleFont.setColor(IndexedColors.DARK_BLUE.getIndex());

            title = workbook.createCellStyle();
            title.setFont(titleFont);
            title.setAlignment(HorizontalAlignment.LEFT);
            title.setVerticalAlignment(VerticalAlignment.CENTER);

            // Subtitle
            Font subtitleFont = workbook.createFont();
            subtitleFont.setFontHeightInPoints((short) 10);
            subtitleFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());

            subtitle = workbook.createCellStyle();
            subtitle.setFont(subtitleFont);
            subtitle.setVerticalAlignment(VerticalAlignment.CENTER);

            // Table headers: muted blue-grey
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setFontHeightInPoints((short) 10);
            headerFont.setColor(IndexedColors.WHITE.getIndex());

            header = workbook.createCellStyle();
            header.setFont(headerFont);
            header.setFillForegroundColor(IndexedColors.BLUE_GREY.getIndex());
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            header.setAlignment(HorizontalAlignment.CENTER);
            header.setVerticalAlignment(VerticalAlignment.CENTER);
            header.setWrapText(true);
            addBorders(header);

            // Section headers: very light blue
            Font sectionFont = workbook.createFont();
            sectionFont.setBold(true);
            sectionFont.setFontHeightInPoints((short) 11);
            sectionFont.setColor(IndexedColors.DARK_BLUE.getIndex());

            section = workbook.createCellStyle();
            section.setFont(sectionFont);
            section.setFillForegroundColor(
                    IndexedColors.LIGHT_CORNFLOWER_BLUE.getIndex()
            );
            section.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            section.setVerticalAlignment(VerticalAlignment.CENTER);

            // Metric labels
            Font metricLabelFont = workbook.createFont();
            metricLabelFont.setBold(true);
            metricLabelFont.setFontHeightInPoints((short) 10);
            metricLabelFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());

            metricLabel = workbook.createCellStyle();
            metricLabel.setFont(metricLabelFont);

            // Metric values
            Font metricValueFont = workbook.createFont();
            metricValueFont.setBold(true);
            metricValueFont.setFontHeightInPoints((short) 20);
            metricValueFont.setColor(IndexedColors.DARK_BLUE.getIndex());

            metricValue = workbook.createCellStyle();
            metricValue.setFont(metricValueFont);

            metricCurrency = workbook.createCellStyle();
            metricCurrency.cloneStyleFrom(metricValue);
            metricCurrency.setDataFormat(
                    workbook.createDataFormat().getFormat(CURRENCY_FORMAT)
            );

            // Totals: subtle light blue background
            Font totalFont = workbook.createFont();
            totalFont.setBold(true);
            totalFont.setColor(IndexedColors.DARK_BLUE.getIndex());

            total = workbook.createCellStyle();
            total.setFont(totalFont);
            total.setFillForegroundColor(
                    IndexedColors.LIGHT_CORNFLOWER_BLUE.getIndex()
            );
            total.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            addBorders(total);

            totalCurrency = workbook.createCellStyle();
            totalCurrency.cloneStyleFrom(total);
            totalCurrency.setDataFormat(
                    workbook.createDataFormat().getFormat(CURRENCY_FORMAT)
            );
        }

        private CellStyle body(int rowIndex) {

            CellStyle style = workbook.createCellStyle();

            style.setFillForegroundColor(
                    rowIndex % 2 == 0
                            ? IndexedColors.WHITE.getIndex()
                            : IndexedColors.GREY_25_PERCENT.getIndex()
            );

            style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            style.setVerticalAlignment(VerticalAlignment.CENTER);

            addBorders(style);

            return style;
        }

        private CellStyle currency(int rowIndex) {

            CellStyle style = body(rowIndex);

            style.setDataFormat(
                    workbook.createDataFormat().getFormat(CURRENCY_FORMAT)
            );

            style.setAlignment(HorizontalAlignment.RIGHT);

            return style;
        }

        private void addBorders(CellStyle style) {

            style.setBorderBottom(BorderStyle.THIN);
            style.setBorderTop(BorderStyle.THIN);
            style.setBorderLeft(BorderStyle.THIN);
            style.setBorderRight(BorderStyle.THIN);

            style.setBottomBorderColor(
                    IndexedColors.GREY_25_PERCENT.getIndex()
            );
        }
    }
}
