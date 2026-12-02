package com.workcho.backend.order;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface OrderSelectionRepository extends JpaRepository<OrderSelection, Long> {

    List<OrderSelection> findByFoodOrderId(Long foodOrderId);

    void deleteByFoodOrderId(Long foodOrderId);
}