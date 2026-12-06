-- VIDASHA JAIPUR CRM — complete schema (v4). MySQL 8 / utf8mb4.
-- NEW installs: run this file once.  EXISTING installs: do NOT run it; use server/migrations instead.
-- It is idempotent (CREATE IF NOT EXISTS) and safe to re-run on an up-to-date database.
CREATE DATABASE IF NOT EXISTS vidasha_crm CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE vidasha_crm;
CREATE TABLE IF NOT EXISTS admins (
 id CHAR(36) PRIMARY KEY, email VARCHAR(190) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL,
 password_hash VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS sessions (
 token CHAR(64) PRIMARY KEY, role ENUM('admin','buyer','seller') NOT NULL, user_id CHAR(36) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME NOT NULL,
 INDEX ix_sessions_user (user_id), INDEX ix_sessions_expiry (expires_at)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS sellers (
 id CHAR(36) PRIMARY KEY, name VARCHAR(120) NOT NULL, email VARCHAR(190) NOT NULL UNIQUE, mobile VARCHAR(20) DEFAULT '',
 password_hash VARCHAR(255) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_login DATETIME NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS settings (
 id TINYINT PRIMARY KEY DEFAULT 1, exhibition_name VARCHAR(200) NOT NULL DEFAULT 'Jaipur Jewellery Show 2026',
 booth VARCHAR(60) NOT NULL DEFAULT 'A-21', access_pin VARCHAR(6) NOT NULL DEFAULT '1234',
 gst_rate DECIMAL(5,2) NOT NULL DEFAULT 3.00, show_prices BOOLEAN NOT NULL DEFAULT TRUE,
 company_name VARCHAR(200) NOT NULL DEFAULT 'Vidasha Jaipur', company_address TEXT,
 gstin VARCHAR(30), bank_details TEXT, upi_id VARCHAR(120),
 shopify_domain VARCHAR(255), shopify_token TEXT
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS buyers (
 id CHAR(36) PRIMARY KEY, mobile CHAR(10) NOT NULL UNIQUE, name VARCHAR(120),
 company VARCHAR(200), city VARCHAR(100), email VARCHAR(190), gstin VARCHAR(30), address TEXT,
 pin VARCHAR(6), blocked BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_login DATETIME NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS products (
 id CHAR(36) PRIMARY KEY, sku VARCHAR(40) NOT NULL UNIQUE, name VARCHAR(200) NOT NULL,
 description TEXT, category VARCHAR(100), style VARCHAR(80), collection VARCHAR(100),
 metal VARCHAR(60), purity VARCHAR(30), metal_color VARCHAR(40), stone VARCHAR(80),
 occasion VARCHAR(80), gender VARCHAR(40), gross_weight DECIMAL(10,2) NOT NULL DEFAULT 0,
 net_weight DECIMAL(10,2) NOT NULL DEFAULT 0, stone_carat DECIMAL(10,2) NOT NULL DEFAULT 0,
 making_charge DECIMAL(10,2) NOT NULL DEFAULT 0, price DECIMAL(14,2) NOT NULL DEFAULT 0,
 moq INT NOT NULL DEFAULT 1, stock INT NOT NULL DEFAULT 0, lead_time_days INT NOT NULL DEFAULT 14,
 is_new BOOLEAN NOT NULL DEFAULT FALSE, is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
 status ENUM('active','draft') NOT NULL DEFAULT 'active', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 INDEX ix_products_search (status,category,price), INDEX ix_products_new (status,created_at),
 FULLTEXT KEY ft_product_text (name,sku,collection,style)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS product_images (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, product_id CHAR(36) NOT NULL, url VARCHAR(500) NOT NULL,
 sort INT NOT NULL DEFAULT 0, FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS product_tags (
 product_id CHAR(36) NOT NULL, tag VARCHAR(60) NOT NULL,
 PRIMARY KEY(product_id,tag), FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS wishlist (
 buyer_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(buyer_id,product_id), FOREIGN KEY(buyer_id) REFERENCES buyers(id) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS cart_items (
 buyer_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, qty INT NOT NULL, note VARCHAR(500),
 PRIMARY KEY(buyer_id,product_id), FOREIGN KEY(buyer_id) REFERENCES buyers(id) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS orders (
 id CHAR(36) PRIMARY KEY, number VARCHAR(20) NOT NULL UNIQUE, buyer_id CHAR(36) NOT NULL,
 type ENUM('order','enquiry') NOT NULL, status ENUM('pending','confirmed','in_production','ready','dispatched','delivered','cancelled') NOT NULL DEFAULT 'pending',
 subtotal DECIMAL(14,2) NOT NULL, gst_rate DECIMAL(5,2) NOT NULL, gst DECIMAL(14,2) NOT NULL,
 total DECIMAL(14,2) NOT NULL, paid_verified DECIMAL(14,2) NOT NULL DEFAULT 0,
 paid_pending DECIMAL(14,2) NOT NULL DEFAULT 0, balance_due DECIMAL(14,2) NOT NULL,
 notes TEXT, admin_notes TEXT, buyer_name VARCHAR(120), buyer_mobile CHAR(10),
 buyer_company VARCHAR(200), buyer_city VARCHAR(100), buyer_address TEXT, buyer_email VARCHAR(190),
 buyer_gstin VARCHAR(30), seller_id CHAR(36) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(buyer_id) REFERENCES buyers(id), CONSTRAINT fk_orders_seller FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE SET NULL,
 INDEX ix_orders_buyer (buyer_id,created_at), INDEX ix_orders_status(status,created_at), INDEX ix_orders_seller (seller_id,created_at), INDEX ix_orders_type (type,status,created_at)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS order_items (
 id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, product_id CHAR(36) NULL,
 sku VARCHAR(40) NOT NULL, name VARCHAR(200) NOT NULL, image VARCHAR(500), purity VARCHAR(30),
 gross_weight DECIMAL(10,2), qty INT NOT NULL, unit_price DECIMAL(14,2) NOT NULL,
 line_total DECIMAL(14,2) NOT NULL, note VARCHAR(500),
 FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS order_history (
 id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, status VARCHAR(40) NOT NULL,
 note TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS payments (
 id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL, buyer_id CHAR(36) NOT NULL,
 amount DECIMAL(14,2) NOT NULL, mode ENUM('UPI','NEFT/RTGS','Cheque','Cash','Card') NOT NULL,
 reference VARCHAR(150), paid_on DATE NOT NULL, status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
 source ENUM('buyer','admin','seller') NOT NULL, note TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 verified_at DATETIME NULL,
 FOREIGN KEY(order_id) REFERENCES orders(id), FOREIGN KEY(buyer_id) REFERENCES buyers(id),
 INDEX ix_payments_status(status,created_at), INDEX ix_payments_buyer(buyer_id), INDEX ix_payments_order(order_id,status)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS order_counter (id TINYINT PRIMARY KEY, seq INT NOT NULL DEFAULT 0) ENGINE=InnoDB;
INSERT IGNORE INTO order_counter(id,seq) VALUES (1,0);
INSERT IGNORE INTO settings(id) VALUES(1);

-- Anonymous exhibition-tablet browsing. Never put buyer identity in an unauthenticated session.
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

-- Seller workspace (cart and favourites are per seller).
CREATE TABLE IF NOT EXISTS seller_cart_items (
 seller_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL, qty INT NOT NULL, note VARCHAR(500) NOT NULL DEFAULT '',
 PRIMARY KEY(seller_id,product_id),
 FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE CASCADE,
 FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS seller_wishlist (
 seller_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL,
 PRIMARY KEY(seller_id,product_id),
 FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE CASCADE,
 FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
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
