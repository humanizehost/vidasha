-- Additive, repeatable upgrade for v5. Run against the existing CRM database.
CREATE TABLE IF NOT EXISTS staff_buyers (
 seller_id CHAR(36) NOT NULL, buyer_id CHAR(36) NOT NULL,
 PRIMARY KEY(seller_id,buyer_id), FOREIGN KEY(seller_id) REFERENCES sellers(id) ON DELETE CASCADE,
 FOREIGN KEY(buyer_id) REFERENCES buyers(id) ON DELETE CASCADE
) ENGINE=InnoDB;
INSERT IGNORE INTO staff_buyers(seller_id,buyer_id) SELECT DISTINCT seller_id,buyer_id FROM orders WHERE seller_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS buyer_visits (
 id CHAR(36) PRIMARY KEY, session_token CHAR(64) NOT NULL UNIQUE, buyer_id CHAR(36) NOT NULL,
 FOREIGN KEY(session_token) REFERENCES sessions(token) ON DELETE CASCADE,
 FOREIGN KEY(buyer_id) REFERENCES buyers(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS visit_cart (
 visit_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, qty INT NOT NULL, note VARCHAR(500) NOT NULL DEFAULT '',
 PRIMARY KEY(visit_id,product_id), FOREIGN KEY(visit_id) REFERENCES buyer_visits(id) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS visit_wishlist (
 visit_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL,
 PRIMARY KEY(visit_id,product_id), FOREIGN KEY(visit_id) REFERENCES buyer_visits(id) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS buyer_order_links (
 order_id CHAR(36) PRIMARY KEY, token_hash CHAR(64) NOT NULL UNIQUE, expires_at DATETIME NOT NULL,
 FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS order_email_outbox (
 order_id CHAR(36) PRIMARY KEY, recipient VARCHAR(190) NOT NULL, payload JSON NOT NULL,
 attempts INT NOT NULL DEFAULT 0, next_attempt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sent_at DATETIME NULL, last_error VARCHAR(255) NULL,
 FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;
