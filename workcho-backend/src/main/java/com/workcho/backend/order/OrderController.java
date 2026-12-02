
package com.workcho.backend.order;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // ==========================================
    // EMPLOYEE: GET MY ORDER
    // ==========================================

    @GetMapping("/{menuId}/mine")
    public ResponseEntity<EmployeeOrderResponse> getMyOrder(
            @PathVariable Long menuId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                orderService.getMyOrder(
                        menuId,
                        authentication.getName()
                )
        );
    }

    // ==========================================
    // EMPLOYEE: SAVE SELECTIONS
    // ==========================================

    @PutMapping("/{menuId}/selections")
    public ResponseEntity<EmployeeOrderResponse> saveSelections(
            @PathVariable Long menuId,
            @Valid @RequestBody OrderRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                orderService.saveSelections(
                        menuId,
                        authentication.getName(),
                        request
                )
        );
    }

    // ==========================================
    // EMPLOYEE: SUBMIT FINAL ORDER
    // ==========================================

    @PostMapping("/{menuId}/submit")
    public ResponseEntity<EmployeeOrderResponse> submitOrder(
            @PathVariable Long menuId,
            @Valid @RequestBody OrderRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                orderService.submitOrder(
                        menuId,
                        authentication.getName(),
                        request
                )
        );
    }

    // ==========================================
    // ADMIN: GET ALL SUBMITTED AND LOCKED ORDERS
    // ==========================================

    @GetMapping("/admin")
    public ResponseEntity<List<AdminOrderResponse>> getAllOrdersForAdmin() {
        return ResponseEntity.ok(
                orderService.getAllOrdersForAdmin()
        );
    }
}
