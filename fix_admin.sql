UPDATE users SET password = '$2b$10$x4eIXah4bEcRAogbUXVMFOk/BEdRZVLFnWr4dW26yVT9OAyH43Jj.' WHERE username = 'Mgs2026eg';
INSERT INTO users (username, password, first_name, second_name, role, is_active)
SELECT 'Mgs2026eg', '$2b$10$x4eIXah4bEcRAogbUXVMFOk/BEdRZVLFnWr4dW26yVT9OAyH43Jj.', 'Mgs', 'Admin', 'admin', true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'Mgs2026eg');
