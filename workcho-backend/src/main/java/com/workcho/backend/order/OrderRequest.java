package com.workcho.backend.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record OrderRequest(
        @NotNull
        @Valid
        List<SelectionRequest> selections
) {
    public record SelectionRequest(
            @NotNull Long menuDayId,
            @NotNull Long foodOptionId
    ) {}
}