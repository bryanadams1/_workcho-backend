
package com.workcho.backend.menu;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "weekly_menus")
public class WeeklyMenu {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "week_start", nullable = false)
    private LocalDate weekStart;

    @Column(name = "week_end", nullable = false)
    private LocalDate weekEnd;

    @Column(name = "opening_time", nullable = false)
    private LocalDateTime openingTime;

    @Column(name = "closing_time", nullable = false)
    private LocalDateTime closingTime;

    @Column(name = "ordering_opens_at", nullable = false)
    private LocalDateTime orderingOpensAt;

    @Column(name = "ordering_closes_at", nullable = false)
    private LocalDateTime orderingClosesAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MenuStatus status = MenuStatus.DRAFT;

    public WeeklyMenu() {}

    public Long getId() {
        return id;
    }

    public LocalDate getWeekStart() {
        return weekStart;
    }

    public void setWeekStart(LocalDate weekStart) {
        this.weekStart = weekStart;
    }

    public LocalDate getWeekEnd() {
        return weekEnd;
    }

    public void setWeekEnd(LocalDate weekEnd) {
        this.weekEnd = weekEnd;
    }

    public LocalDateTime getOpeningTime() {
        return openingTime;
    }

    public void setOpeningTime(LocalDateTime openingTime) {
        this.openingTime = openingTime;
    }

    public LocalDateTime getClosingTime() {
        return closingTime;
    }

    public void setClosingTime(LocalDateTime closingTime) {
        this.closingTime = closingTime;
    }

    public LocalDateTime getOrderingOpensAt() {
        return orderingOpensAt;
    }

    public void setOrderingOpensAt(LocalDateTime value) {
        this.orderingOpensAt = value;
    }

    public LocalDateTime getOrderingClosesAt() {
        return orderingClosesAt;
    }

    public void setOrderingClosesAt(LocalDateTime value) {
        this.orderingClosesAt = value;
    }

    public MenuStatus getStatus() {
        return status;
    }

    public void setStatus(MenuStatus status) {
        this.status = status;
    }
}
