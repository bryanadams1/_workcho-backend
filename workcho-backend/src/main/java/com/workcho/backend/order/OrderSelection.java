
package com.workcho.backend.order;

import com.workcho.backend.menu.FoodOption;
import com.workcho.backend.menu.MenuDay;
import jakarta.persistence.*;

@Entity
@Table(
        name = "order_selections",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_order_day",
                        columnNames = {"food_order_id", "menu_day_id"}
                )
        }
)
public class OrderSelection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_order_id", nullable = false)
    private FoodOrder foodOrder;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_option_id", nullable = false)
    private FoodOption foodOption;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "menu_day_id", nullable = false)
    private MenuDay menuDay;

    public OrderSelection() {
    }

    public Long getId() {
        return id;
    }

    public FoodOrder getFoodOrder() {
        return foodOrder;
    }

    public void setFoodOrder(FoodOrder foodOrder) {
        this.foodOrder = foodOrder;
    }

    public FoodOption getFoodOption() {
        return foodOption;
    }

    public void setFoodOption(FoodOption foodOption) {
        this.foodOption = foodOption;
    }

    public MenuDay getMenuDay() {
        return menuDay;
    }

    public void setMenuDay(MenuDay menuDay) {
        this.menuDay = menuDay;
    }
}
