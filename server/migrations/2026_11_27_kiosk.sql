-- Run ONCE against existing installations after taking a backup.
-- mysql -h 127.0.0.1 -u root -p < server/migrations/2026_11_27_kiosk.sql
USE vidasha_crm;
ALTER TABLE buyers ADD COLUMN address TEXT NULL;
ALTER TABLE orders
 ADD COLUMN buyer_name VARCHAR(120) NULL,
 ADD COLUMN buyer_mobile CHAR(10) NULL,
 ADD COLUMN buyer_company VARCHAR(200) NULL,
 ADD COLUMN buyer_city VARCHAR(100) NULL,
 ADD COLUMN buyer_address TEXT NULL,
 ADD COLUMN buyer_email VARCHAR(190) NULL,
 ADD COLUMN buyer_gstin VARCHAR(30) NULL;
CREATE TABLE IF NOT EXISTS kiosk_sessions (
 token CHAR(64) PRIMARY KEY, current_order_id CHAR(36) NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME NOT NULL,
 INDEX ix_kiosk_expiry(expires_at),
 FOREIGN KEY (current_order_id) REFERENCES orders(id) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS kiosk_cart_items (
 session_token CHAR(64) NOT NULL, product_id CHAR(36) NOT NULL, qty INT NOT NULL, note VARCHAR(500) NOT NULL DEFAULT '',
 PRIMARY KEY(session_token,product_id),
 FOREIGN KEY(session_token) REFERENCES kiosk_sessions(token) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS kiosk_wishlist (
 session_token CHAR(64) NOT NULL, product_id CHAR(36) NOT NULL,
 PRIMARY KEY(session_token,product_id),
 FOREIGN KEY(session_token) REFERENCES kiosk_sessions(token) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Retire old buyer-login sessions so previously issued PIN-based access cannot expose earlier orders.
DELETE FROM sessions WHERE role='buyer';
