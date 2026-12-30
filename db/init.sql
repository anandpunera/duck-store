-- Local development databases and user. Tables are created by the backend at startup.
CREATE DATABASE IF NOT EXISTS duck_store;
CREATE DATABASE IF NOT EXISTS duck_store_test;
CREATE USER IF NOT EXISTS 'duck'@'%' IDENTIFIED BY 'duck';
GRANT ALL PRIVILEGES ON duck_store.* TO 'duck'@'%';
GRANT ALL PRIVILEGES ON duck_store_test.* TO 'duck'@'%';
