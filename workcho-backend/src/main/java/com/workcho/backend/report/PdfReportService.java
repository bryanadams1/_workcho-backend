
package com.workcho.backend.report;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;

import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
public class PdfReportService {

    private static final Color NAVY =
            new Color(24, 57, 87);

    private static final Color BLUE =
            new Color(55, 103, 148);

    private static final Color LIGHT_BLUE =
            new Color(232, 240, 248);

    private static final Color LIGHT_GREY =
            new Color(246, 248, 250);

    private static final Color BORDER =
            new Color(211, 220, 229);

    private static final Color DARK =
            new Color(43, 51, 60);

    private static final Color MUTED =
            new Color(110, 120, 130);

    private static final Color WHITE =
            Color.WHITE;

    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy");

    private static final DecimalFormat MONEY =
            new DecimalFormat("#,##0.00");

    public byte[] generateWeeklyPdf(ReportResponse report) {

        if (report == null) {
            throw new IllegalArgumentException(
                    "Report data cannot be null."
            );
        }

        try {
            ByteArrayOutputStream output =
                    new ByteArrayOutputStream();

            Document document = new Document(
                    PageSize.A4.rotate(),
                    32,
                    32,
                    45,
                    45
            );

            PdfWriter writer =
                    PdfWriter.getInstance(document, output);

            writer.setPageEvent(new ReportPageEvent());

            document.open();

            addHeader(document, report);
            addSummary(document, report);
            addEmployeeTable(document, report);
            addDailyMealTable(document, report);
            addTotalBar(document, report);
            addClosingNote(document);

            document.close();

            return output.toByteArray();

        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Unable to generate the weekly PDF report.",
                    exception
            );
        }
    }

    // ==========================================
    // REPORT HEADER
    // ==========================================

    private void addHeader(
            Document document,
            ReportResponse report
    ) throws DocumentException {

        PdfPTable header = new PdfPTable(
                new float[]{1.35f, 2.7f, 1.65f}
        );

        header.setWidthPercentage(100);
        header.setSpacingAfter(12);

        PdfPCell brand = new PdfPCell();
        brand.setBorder(Rectangle.NO_BORDER);
        brand.setVerticalAlignment(Element.ALIGN_MIDDLE);

        Paragraph logo = new Paragraph(
                "WORKCHO",
                font(25, Font.BOLD, NAVY)
        );

        logo.setAlignment(Element.ALIGN_LEFT);
        brand.addElement(logo);

        Paragraph tagline = new Paragraph(
                "GOOD FOOD. GREATER PRODUCTIVITY.",
                font(6, Font.BOLD, MUTED)
        );

        tagline.setSpacingBefore(3);
        brand.addElement(tagline);

        header.addCell(brand);

        PdfPCell titleCell = new PdfPCell();
        titleCell.setBorder(Rectangle.NO_BORDER);
        titleCell.setVerticalAlignment(Element.ALIGN_MIDDLE);

        Paragraph title = new Paragraph(
                "WEEKLY MEAL & PAYROLL REPORT",
                font(16, Font.BOLD, NAVY)
        );

        title.setAlignment(Element.ALIGN_CENTER);
        titleCell.addElement(title);

        Paragraph confidentiality = new Paragraph(
                "CONFIDENTIAL  |  INTERNAL PAYROLL DOCUMENT",
                font(8, Font.BOLD, BLUE)
        );

        confidentiality.setAlignment(Element.ALIGN_CENTER);
        confidentiality.setSpacingBefore(5);

        titleCell.addElement(confidentiality);

        header.addCell(titleCell);

        PdfPCell details = new PdfPCell();
        details.setBackgroundColor(LIGHT_BLUE);
        details.setBorderColor(BORDER);
        details.setPadding(10);

        details.addElement(new Paragraph(
                "REPORTING PERIOD",
                font(7, Font.BOLD, MUTED)
        ));

        details.addElement(new Paragraph(
                formatDate(report.weekStart()) + " - "
                        + formatDate(report.weekEnd()),
                font(10, Font.BOLD, NAVY)
        ));

        Paragraph reference = new Paragraph(
                "REPORT REFERENCE",
                font(7, Font.BOLD, MUTED)
        );

        reference.setSpacingBefore(7);
        details.addElement(reference);

        details.addElement(new Paragraph(
                "WC-WEEK-" + report.menuId(),
                font(9, Font.BOLD, DARK)
        ));

        header.addCell(details);

        document.add(header);

        addHorizontalRule(document);
    }

    // ==========================================
    // SUMMARY CARDS
    // ==========================================

    private void addSummary(
            Document document,
            ReportResponse report
    ) throws DocumentException {

        PdfPTable summary = new PdfPTable(3);

        summary.setWidthPercentage(100);
        summary.setWidths(new float[]{1, 1, 1});
        summary.setSpacingBefore(12);
        summary.setSpacingAfter(17);

        addSummaryCard(
                summary,
                "TOTAL ORDERS",
                String.valueOf(report.totalOrders())
        );

        addSummaryCard(
                summary,
                "TOTAL MEALS",
                String.valueOf(report.totalMeals())
        );

        addSummaryCard(
                summary,
                "TOTAL EMPLOYEE DEBIT",
                "GHS " + money(report.totalDebit())
        );

        document.add(summary);
    }

    private void addSummaryCard(
            PdfPTable table,
            String label,
            String value
    ) {

        PdfPCell cell = new PdfPCell();
        cell.setBackgroundColor(LIGHT_BLUE);
        cell.setBorderColor(BORDER);
        cell.setPadding(12);
        cell.setMinimumHeight(65);

        Paragraph heading = new Paragraph(
                label,
                font(8, Font.BOLD, BLUE)
        );

        heading.setAlignment(Element.ALIGN_CENTER);
        cell.addElement(heading);

        Paragraph number = new Paragraph(
                value,
                font(19, Font.BOLD, NAVY)
        );

        number.setAlignment(Element.ALIGN_CENTER);
        number.setSpacingBefore(5);

        cell.addElement(number);

        table.addCell(cell);
    }

    // ==========================================
    // EMPLOYEE PAYROLL TABLE
    // ==========================================

    private void addEmployeeTable(
            Document document,
            ReportResponse report
    ) throws DocumentException {

        addSectionBar(
                document,
                "01  |  EMPLOYEE PAYROLL SUMMARY"
        );

        PdfPTable table = new PdfPTable(
                new float[]{1.15f, 2.0f, 1.8f, 0.7f, 1.2f}
        );

        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        table.setSpacingAfter(15);

        addHeaderCell(table, "EMPLOYEE ID");
        addHeaderCell(table, "EMPLOYEE NAME");
        addHeaderCell(table, "DEPARTMENT");
        addHeaderCell(table, "DAYS");
        addHeaderCell(table, "DEBIT (GHS)");

        List<ReportResponse.EmployeeOrderReport> employees =
                new ArrayList<>(report.employeeOrders());

        employees.sort(
                Comparator.comparing(
                        ReportResponse.EmployeeOrderReport::employeeId,
                        String.CASE_INSENSITIVE_ORDER
                )
        );

        if (employees.isEmpty()) {
            addEmptyRow(
                    table,
                    5,
                    "No submitted employee orders."
            );
        } else {
            for (var employee : employees) {

                addBodyCell(
                        table,
                        employee.employeeId(),
                        Element.ALIGN_LEFT
                );

                addBodyCell(
                        table,
                        employee.employeeName(),
                        Element.ALIGN_LEFT
                );

                addBodyCell(
                        table,
                        safe(employee.department()),
                        Element.ALIGN_LEFT
                );

                addBodyCell(
                        table,
                        String.valueOf(employee.daysOrdered()),
                        Element.ALIGN_CENTER
                );

                addBodyCell(
                        table,
                        money(employee.totalDebit()),
                        Element.ALIGN_RIGHT
                );
            }
        }

        document.add(table);
    }

    // ==========================================
    // DAILY MEAL BREAKDOWN
    // ==========================================

    private void addDailyMealTable(
            Document document,
            ReportResponse report
    ) throws DocumentException {

        addSectionBar(
                document,
                "02  |  DAILY MEAL BREAKDOWN"
        );

        PdfPTable table = new PdfPTable(
                new float[]{1.1f, 1.0f, 3.0f, 0.8f, 2.3f}
        );

        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        table.setSpacingAfter(15);

        addHeaderCell(table, "DATE");
        addHeaderCell(table, "DAY");
        addHeaderCell(table, "MEAL");
        addHeaderCell(table, "QUANTITY");
        addHeaderCell(table, "SELECTED BY");

        LocalDate weekStart = report.weekStart();

        if (weekStart == null) {
            addEmptyRow(
                    table,
                    5,
                    "Reporting week is unavailable."
            );

            document.add(table);
            return;
        }

        for (int i = 0; i < 5; i++) {

            LocalDate date = weekStart.plusDays(i);
            DayOfWeek day = date.getDayOfWeek();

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

                addBodyCell(
                        table,
                        formatDate(date),
                        Element.ALIGN_LEFT
                );

                addBodyCell(
                        table,
                        day.name(),
                        Element.ALIGN_LEFT
                );

                addBodyCell(
                        table,
                        "No orders",
                        Element.ALIGN_LEFT
                );

                addBodyCell(
                        table,
                        "0",
                        Element.ALIGN_CENTER
                );

                addBodyCell(
                        table,
                        "-",
                        Element.ALIGN_LEFT
                );

            } else {

                for (var meal : meals) {

                    addBodyCell(
                            table,
                            formatDate(date),
                            Element.ALIGN_LEFT
                    );

                    addBodyCell(
                            table,
                            day.name(),
                            Element.ALIGN_LEFT
                    );

                    addBodyCell(
                            table,
                            meal.mealName(),
                            Element.ALIGN_LEFT
                    );

                    addBodyCell(
                            table,
                            String.valueOf(meal.quantity()),
                            Element.ALIGN_CENTER
                    );

                    String selectedBy =
                            meal.selectedBy() == null
                                    || meal.selectedBy().isEmpty()
                                    ? "-"
                                    : String.join(
                                    ", ",
                                    meal.selectedBy()
                            );

                    addBodyCell(
                            table,
                            selectedBy,
                            Element.ALIGN_LEFT
                    );
                }
            }
        }

        document.add(table);
    }

    // ==========================================
    // TOTAL PAYROLL BAR
    // ==========================================

    private void addTotalBar(
            Document document,
            ReportResponse report
    ) throws DocumentException {

        PdfPTable total = new PdfPTable(2);

        total.setWidthPercentage(100);
        total.setWidths(new float[]{2.5f, 1});

        PdfPCell label = new PdfPCell(
                new Phrase(
                        "TOTAL PAYROLL DEDUCTION",
                        font(12, Font.BOLD, WHITE)
                )
        );

        label.setBackgroundColor(NAVY);
        label.setBorder(Rectangle.NO_BORDER);
        label.setPadding(12);
        label.setVerticalAlignment(Element.ALIGN_MIDDLE);

        PdfPCell amount = new PdfPCell(
                new Phrase(
                        "GHS " + money(report.totalDebit()),
                        font(15, Font.BOLD, WHITE)
                )
        );

        amount.setBackgroundColor(NAVY);
        amount.setBorder(Rectangle.NO_BORDER);
        amount.setPadding(12);
        amount.setHorizontalAlignment(Element.ALIGN_RIGHT);
        amount.setVerticalAlignment(Element.ALIGN_MIDDLE);

        total.addCell(label);
        total.addCell(amount);

        document.add(total);
    }

    private void addClosingNote(
            Document document
    ) throws DocumentException {

        Paragraph note = new Paragraph(
                "This report was generated automatically by WorkCho. "
                        + "All monetary amounts are expressed in Ghana Cedis (GHS).",
                font(8, Font.ITALIC, MUTED)
        );

        note.setSpacingBefore(9);

        document.add(note);
    }

    // ==========================================
    // TABLE STYLING
    // ==========================================

    private void addSectionBar(
            Document document,
            String heading
    ) throws DocumentException {

        PdfPTable section = new PdfPTable(1);
        section.setWidthPercentage(100);
        section.setSpacingBefore(2);
        section.setSpacingAfter(0);

        PdfPCell cell = new PdfPCell(
                new Phrase(
                        heading,
                        font(10, Font.BOLD, WHITE)
                )
        );

        cell.setBackgroundColor(NAVY);
        cell.setBorderColor(NAVY);
        cell.setPadding(9);

        section.addCell(cell);

        document.add(section);
    }

    private void addHeaderCell(
            PdfPTable table,
            String value
    ) {

        PdfPCell cell = new PdfPCell(
                new Phrase(
                        value,
                        font(7, Font.BOLD, WHITE)
                )
        );

        cell.setBackgroundColor(BLUE);
        cell.setBorderColor(WHITE);
        cell.setPadding(8);
        cell.setVerticalAlignment(Element.ALIGN_MIDDLE);

        table.addCell(cell);
    }

    private void addBodyCell(
            PdfPTable table,
            String value,
            int alignment
    ) {

        PdfPCell cell = new PdfPCell(
                new Phrase(
                        safe(value),
                        font(8, Font.NORMAL, DARK)
                )
        );

        cell.setPadding(7);
        cell.setBorderColor(BORDER);
        cell.setHorizontalAlignment(alignment);
        cell.setVerticalAlignment(Element.ALIGN_MIDDLE);

        if (table.size() % 2 == 0) {
            cell.setBackgroundColor(LIGHT_GREY);
        }

        table.addCell(cell);
    }

    private void addEmptyRow(
            PdfPTable table,
            int columns,
            String message
    ) {

        PdfPCell cell = new PdfPCell(
                new Phrase(
                        message,
                        font(8, Font.ITALIC, MUTED)
                )
        );

        cell.setColspan(columns);
        cell.setPadding(10);
        cell.setHorizontalAlignment(Element.ALIGN_CENTER);
        cell.setBorderColor(BORDER);

        table.addCell(cell);
    }

    // ==========================================
    // HELPERS
    // ==========================================

    private Font font(
            float size,
            int style,
            Color color
    ) {
        return new Font(
                Font.HELVETICA,
                size,
                style,
                color
        );
    }

    private String formatDate(LocalDate date) {
        return date == null
                ? "N/A"
                : date.format(DATE_FORMAT);
    }

    private String money(BigDecimal amount) {
        return MONEY.format(
                amount == null ? BigDecimal.ZERO : amount
        );
    }

    private String safe(String value) {
        return value == null || value.isBlank()
                ? "N/A"
                : value;
    }

    private void addHorizontalRule(
            Document document
    ) throws DocumentException {

        PdfPTable rule = new PdfPTable(1);
        rule.setWidthPercentage(100);

        PdfPCell cell = new PdfPCell();
        cell.setFixedHeight(2);
        cell.setBackgroundColor(NAVY);
        cell.setBorder(Rectangle.NO_BORDER);

        rule.addCell(cell);
        document.add(rule);
    }

    // ==========================================
    // PAGE FOOTER AND PAGE NUMBERS
    // ==========================================

    private static class ReportPageEvent
            extends PdfPageEventHelper {

        private PdfTemplate totalPages;

        private final Font footerFont =
                new Font(
                        Font.HELVETICA,
                        7,
                        Font.NORMAL,
                        MUTED
                );

        @Override
        public void onOpenDocument(
                PdfWriter writer,
                Document document
        ) {
            totalPages = writer.getDirectContent()
                    .createTemplate(35, 12);
        }

        @Override
        public void onEndPage(
                PdfWriter writer,
                Document document
        ) {

            PdfContentByte canvas =
                    writer.getDirectContent();

            float left = document.left();
            float right = document.right();
            float footerY = document.bottom() - 23;

            canvas.saveState();

            canvas.setColorStroke(BORDER);
            canvas.setLineWidth(0.7f);

            canvas.moveTo(left, footerY + 12);
            canvas.lineTo(right, footerY + 12);
            canvas.stroke();

            ColumnText.showTextAligned(
                    canvas,
                    Element.ALIGN_LEFT,
                    new Phrase(
                            "WORKCHO  |  CONFIDENTIAL",
                            footerFont
                    ),
                    left,
                    footerY,
                    0
            );

            ColumnText.showTextAligned(
                    canvas,
                    Element.ALIGN_CENTER,
                    new Phrase(
                            "GOOD FOOD. GREATER PRODUCTIVITY.",
                            footerFont
                    ),
                    (left + right) / 2,
                    footerY,
                    0
            );

            ColumnText.showTextAligned(
                    canvas,
                    Element.ALIGN_RIGHT,
                    new Phrase(
                            "Page " + writer.getPageNumber() + " of",
                            footerFont
                    ),
                    right - 25,
                    footerY,
                    0
            );

            canvas.addTemplate(
                    totalPages,
                    right - 20,
                    footerY - 2
            );

            canvas.restoreState();
        }

        @Override
        public void onCloseDocument(
                PdfWriter writer,
                Document document
        ) {

            ColumnText.showTextAligned(
                    totalPages,
                    Element.ALIGN_LEFT,
                    new Phrase(
                            String.valueOf(writer.getPageNumber() - 1),
                            footerFont
                    ),
                    2,
                    2,
                    0
            );
        }
    }
}
