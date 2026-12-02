package com.workcho.backend.order;

import com.workcho.backend.audit.AuditService;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class OrderLockingService {

    private final FoodOrderRepository foodOrderRepository;
    private final AuditService auditService;

    public OrderLockingService(
            FoodOrderRepository foodOrderRepository,
            AuditService auditService) {

        this.foodOrderRepository = foodOrderRepository;
        this.auditService = auditService;
    }

    @Scheduled(cron = "0 * * * * *", zone = "UTC")
    @Transactional
    public void lockExpiredOrders() {

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        List<FoodOrder> expiredOrders =
                foodOrderRepository
                        .findAllByStatusAndWeeklyMenu_OrderingClosesAtLessThanEqual(
                                OrderStatus.SUBMITTED,
                                now
                        );

        for (FoodOrder order : expiredOrders) {

            order.setStatus(OrderStatus.LOCKED);

            auditService.record(
                    "SYSTEM",
                    "ORDER_AUTO_LOCKED",
                    "Order ID " + order.getId()
                            + " for employee "
                            + order.getEmployee().getEmployeeId()
                            + " was automatically locked."
            );
        }

        if (!expiredOrders.isEmpty()) {
            foodOrderRepository.saveAll(expiredOrders);
        }
    }
}