import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests empty the table, so they must never point at the development database.
    env: { DB_NAME: 'duck_store_test' },
    // Test files share that one database.
    fileParallelism: false,
  },
});
