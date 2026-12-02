
package com.workcho.backend.auth;

import com.workcho.backend.employee.Employee;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String login)
            throws UsernameNotFoundException {

        String identifier = login.trim();

        User account = userRepository
                .findByEmployee_EmployeeId(identifier)
                .or(() -> userRepository.findByEmployee_Email(identifier))
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "Invalid login credentials"
                        )
                );

        Employee employee = account.getEmployee();

        if (!employee.isActive()) {
            throw new UsernameNotFoundException(
                    "Invalid login credentials"
            );
        }

        return org.springframework.security.core.userdetails.User
                .withUsername(employee.getEmployeeId())
                .password(account.getPassword())
                .roles(account.getRole().name())
                .build();
    }
}
