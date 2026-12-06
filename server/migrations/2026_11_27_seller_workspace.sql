-- B2B seller workspace upgrade. Run ONCE on vidasha_crm after backing up the database.
-- Compatible with the existing kiosk upgrade; preserves buyers, orders and payments.
USE vidasha_crm;
CREATE TABLE IF NOT EXISTS sellers (
 id CHAR(36) PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL UNIQUE,
 mobile VARCHAR(20) DEFAULT '',
 password_hash VARCHAR(255) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 last_login DATETIME NULL
) ENGINE=InnoDB;
ALTER TABLE sessions MODIFY role ENUM('admin','buyer','seller') NOT NULL;
ALTER TABLE orders ADD COLUMN seller_id CHAR(36) NULL, ADD INDEX ix_orders_seller (seller_id,created_at), ADD CONSTRAINT fk_orders_seller FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE SET NULL;
ALTER TABLE payments MODIFY source ENUM('buyer','admin','seller') NOT NULL;
CREATE TABLE IF NOT EXISTS seller_cart_items (
 seller_id CHAR(36) NOT NULL, product_id CHAR(36) NOT NULL,
 qty INT NOT NULL, note VARCHAR(500) NOT NULL DEFAULT '',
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
-- Retire all legacy buyer/kiosk credentials. The seller role is the only sales-facing sign-in.
DELETE FROM sessions WHERE role='buyer';
