
package com.workcho.backend.menu;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "food_options")
public class FoodOption {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "menu_day_id", nullable = false)
    private MenuDay menuDay;

    @Column(name = "meal_name", nullable = false, length = 150)
    private String mealName;

    @Column(length = 500)
    private String description;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    public FoodOption() {}

    public Long getId() {
        return id;
    }

    public MenuDay getMenuDay() {
        return menuDay;
    }

    public void setMenuDay(MenuDay menuDay) {
        this.menuDay = menuDay;
    }

    public String getMealName() {
        return mealName;
    }

    public void setMealName(String mealName) {
        this.mealName = mealName;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }
}
