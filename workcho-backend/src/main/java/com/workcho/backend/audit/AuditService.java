
package com.workcho.backend.audit;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuditService {

    private final AuditRepository auditRepository;

    public AuditService(AuditRepository auditRepository) {
        this.auditRepository = auditRepository;
    }

    @Transactional
    public void record(String username, String action, String details) {

        AuditLog log = new AuditLog();

        log.setUsername(username);
        log.setAction(action);
        log.setDetails(details);

        auditRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<AuditLog> getAllLogs() {
        return auditRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public List<AuditLog> getLogsByUsername(String username) {
        return auditRepository.findByUsernameOrderByCreatedAtDesc(username);
    }
}
