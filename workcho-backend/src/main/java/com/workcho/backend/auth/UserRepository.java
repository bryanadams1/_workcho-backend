package com.workcho.backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmployee_EmployeeId(String employeeId);

    Optional<User> findByEmployee_Email(String email);
}