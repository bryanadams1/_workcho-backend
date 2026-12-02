
package com.workcho.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class WorkchoBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(
				WorkchoBackendApplication.class,
				args
		);
	}
}
