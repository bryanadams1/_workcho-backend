package com.workcho.backend.employee;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    Optional<Employee> findByEmployeeId(String employeeId);

    Optional<Employee> findByEmail(String email);

    boolean existsByEmployeeId(String employeeId);

    boolean existsByEmail(String email);

    boolean existsByEmployeeIdAndIdNot(String employeeId, Long id);

    boolean existsByEmailAndIdNot(String email, Long id);

    List<Employee> findByActiveTrue();
}