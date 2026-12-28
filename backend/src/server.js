import app from "./app.js";
import { checkDatabaseConnection } from "./config/database.js";
import { env } from "./config/env.js";

app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port}`);
});

const testDatabase = async () => {
  const connected = await checkDatabaseConnection();
  if (connected) {
    console.log("Database connected successfully");
  } else {
    console.error("Database connection failed");
  }
};

testDatabase();
