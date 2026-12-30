CREATE TABLE IF NOT EXISTS ducks (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  color    ENUM('Red', 'Green', 'Yellow', 'Black') NOT NULL,
  size     ENUM('XLarge', 'Large', 'Medium', 'Small', 'XSmall') NOT NULL,
  price    DECIMAL(10, 2) NOT NULL,
  quantity INT NOT NULL,
  deleted  BOOLEAN NOT NULL DEFAULT FALSE,
  -- Incremented on every change; lets an edit detect that the row moved underneath it.
  version  INT UNSIGNED NOT NULL DEFAULT 1,
  -- NULL for deleted rows. MySQL treats NULLs as distinct in a unique index, so
  -- only active ducks compete for uniqueness and deleted ones can pile up.
  active   TINYINT GENERATED ALWAYS AS (IF(deleted, NULL, 1)) VIRTUAL,
  UNIQUE KEY uq_active_duck (color, size, price, active),
  CONSTRAINT chk_price CHECK (price > 0),
  CONSTRAINT chk_quantity CHECK (quantity >= 0)
)
