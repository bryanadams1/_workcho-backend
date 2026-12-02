
package com.workcho.backend.audit;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/audit")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {
        this.auditService = auditService;
    }

    // Get all audit records (ADMIN only).
    @GetMapping
    public List<AuditLog> getAllLogs() {
        return auditService.getAllLogs();
    }

    // Get audit records for a specific user (ADMIN only).
    @GetMapping("/user/{username}")
    public List<AuditLog> getLogsByUsername(
            @PathVariable String username) {

        return auditService.getLogsByUsername(username);
    }
}
