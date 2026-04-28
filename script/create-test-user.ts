import { storage } from "../client/server/storage.ts";
import bcrypt from "bcryptjs";

async function run() {
  try {
    const hashedPassword = await bcrypt.hash("test123", 10);
    const existing = await storage.getUserByUsername("test123");
    if (existing) {
      console.log("User already exists!");
      process.exit(0);
    }
    
    await storage.createUser({
      username: "test123",
      email: "test123@example.com",
      password: hashedPassword,
      firstName: "Test",
      secondName: "User",
      isActive: true,
      role: "user",
      usdBalance: "100.00"
    });
    console.log("Test user created successfully!");
    process.exit(0);
  } catch (err) {
    console.error("Error creating user:", err);
    process.exit(1);
  }
}

run();
